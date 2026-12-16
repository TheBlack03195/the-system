import { prisma } from "../prisma";
import { applyXp } from "../xp";
import { istDay, ymd } from "../date";
import { SUBJECT_BY_KEY, TOPIC_BY_KEY, STATUSES, rankOf, type Status } from "./syllabus";

/** One-time XP the first time a topic reaches a status. NOTES gives nothing: your notes already exist. */
const REWARD_XP: Partial<Record<Status, number>> = { REV1: 8, REV2: 12, MASTERED: 15 };
/** Spaced revision gaps in days: short, because the exam is close. */
export const REVISION_GAPS = [1, 3, 7, 14];
const LAST_REVISION_DAY = "2027-02-05";

export interface TopicChange { changed: boolean; xp: number; levelsGained: number }

/** Creates the D+1 / D+3 / D+7 / D+14 revision quests for a topic. Idempotent (unique key per day). */
export async function scheduleRevisions(userId: string, topicKey: string) {
  const topic = TOPIC_BY_KEY.get(topicKey);
  if (!topic) return;
  for (const [i, gap] of REVISION_GAPS.entries()) {
    const date = istDay(gap);
    if (ymd(date) > LAST_REVISION_DAY) break;
    const log = await prisma.dailyLog.upsert({ where: { userId_date: { userId, date } }, create: { userId, date }, update: {} });
    await prisma.questItem.createMany({
      data: [{ dailyLogId: log.id, key: `rev:${topicKey}:${i + 1}`, sort: 150 + i, title: `Revise (D+${gap}): ${topic.subject.short} · ${topic.name}`,
        category: "GATE", linkedStat: "INT", xpReward: 15, targetValue: "", isMandatory: false }],
      skipDuplicates: true,
    });
  }
}

/**
 * Sets a topic's status. First time reaching REV1/REV2/MASTERED pays one-time XP (MASTERED also +1 INT),
 * so toggling back and forth cannot farm XP. Moving off NEW to NOTES-REV2 schedules spaced revision.
 */
export async function setTopicStatus(userId: string, topicKey: string, status: string, opts: { bulk?: boolean } = {}): Promise<TopicChange> {
  if (!TOPIC_BY_KEY.has(topicKey)) throw new Error(`Unknown topic: ${topicKey}`);
  if (!STATUSES.includes(status as Status)) throw new Error(`Unknown status: ${status}`);
  const rank = rankOf(status);
  const cur = await prisma.topicProgress.findUnique({ where: { userId_topicKey: { userId, topicKey } } });
  const prev = cur?.status ?? "NEW";
  if (prev === status) return { changed: false, xp: 0, levelsGained: 0 };

  const reward = !opts.bulk && rank > (cur?.maxRank ?? 0) ? REWARD_XP[status as Status] ?? 0 : 0;
  await prisma.topicProgress.upsert({
    where: { userId_topicKey: { userId, topicKey } },
    create: { userId, topicKey, status, maxRank: rank, lastTouched: new Date() },
    update: { status, maxRank: Math.max(cur?.maxRank ?? 0, rank), lastTouched: new Date() },
  });

  let levelsGained = 0;
  if (reward) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const r = applyXp(user, reward);
    levelsGained = r.levelsGained;
    await prisma.user.update({ where: { id: userId }, data: {
      level: r.level, currentXp: r.currentXp, totalXp: r.totalXp, rank: r.rank, ...(status === "MASTERED" ? { intStat: { increment: 1 } } : {}),
    } });
  }
  if (!opts.bulk && prev === "NEW" && rank >= 1 && rank <= 3) await scheduleRevisions(userId, topicKey);
  return { changed: true, xp: reward, levelsGained };
}

/** Marks every topic of a subject as at least NOTES. No XP, no revision quests (your notes already exist). */
export async function markSubjectNotes(userId: string, subjectKey: string) {
  const subject = SUBJECT_BY_KEY.get(subjectKey);
  if (!subject) throw new Error(`Unknown subject: ${subjectKey}`);
  let n = 0;
  for (const t of subject.topics) {
    const cur = await prisma.topicProgress.findUnique({ where: { userId_topicKey: { userId, topicKey: t.key } } });
    if (cur && cur.status !== "NEW") continue;
    await setTopicStatus(userId, t.key, "NOTES", { bulk: true });
    n++;
  }
  return { updated: n };
}

/** Raises a topic to at least `min` (used when revision quests are completed). Never lowers it. */
export async function bumpTopic(userId: string, topicKey: string, min: Status) {
  if (!TOPIC_BY_KEY.has(topicKey)) return;
  const cur = await prisma.topicProgress.findUnique({ where: { userId_topicKey: { userId, topicKey } } });
  if (rankOf(cur?.status ?? "NEW") < rankOf(min)) await setTopicStatus(userId, topicKey, min, { bulk: false });
  else if (cur) await prisma.topicProgress.update({ where: { id: cur.id }, data: { lastTouched: new Date() } });
}
