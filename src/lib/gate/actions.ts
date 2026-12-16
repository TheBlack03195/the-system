import { prisma } from "../prisma";
import { istDay, ymd } from "../date";
import { applyXp } from "../xp";
import { EXAM_DATE } from "./plan";
import { SUBJECT_BY_KEY, TOPIC_BY_KEY, STATUSES, rankOf, type MistakeType, type Status } from "./syllabus";

// Spaced-revision offsets (in days) compressed for the ~52-day GATE sprint.
const NEXT_REV_DAYS: Partial<Record<Status, { days: number; label: string }>> = {
  NOTES: { days: 1, label: "Rev 1" },
  REV1: { days: 3, label: "Rev 2" },
  REV2: { days: 7, label: "Final Rev" },
  MASTERED: { days: 14, label: "Retention Check" },
};

/** Schedule a non-mandatory spaced-revision quest if the target date is on or before EXAM_DATE. */
async function scheduleRevisionQuest(userId: string, topicKey: string, title: string, daysAhead: number) {
  const target = istDay(daysAhead);
  if (ymd(target) > EXAM_DATE) return null;
  const log = await prisma.dailyLog.upsert({
    where: { userId_date: { userId, date: target } },
    create: { userId, date: target },
    update: {},
  });
  await prisma.questItem.createMany({
    data: [{
      dailyLogId: log.id,
      key: `rev_${topicKey}`,
      sort: 60,
      title,
      description: "Spaced revision: recall key concepts & formulas, then re-solve 3–5 past mistakes.",
      category: "GATE",
      linkedStat: "INT",
      xpReward: 15,
      targetValue: "",
      isMandatory: false,
      createdByAi: false,
    }],
    skipDuplicates: true,
  });
  return ymd(target);
}

/** Update a GATE syllabus topic's status with one-time XP rewards and spaced-revision scheduling. */
export async function markTopicStatus(userId: string, topicKey: string, status: Status) {
  const topic = TOPIC_BY_KEY.get(topicKey);
  if (!topic) throw new Error(`Unknown topic: ${topicKey}`);
  if (!STATUSES.includes(status)) throw new Error(`Invalid status: ${status}`);

  const newRank = rankOf(status);
  const existing = await prisma.topicProgress.findUnique({ where: { userId_topicKey: { userId, topicKey } } });
  const prevMax = existing?.maxRank ?? 0;
  const gainedRanks = Math.max(0, newRank - prevMax);
  const xp = gainedRanks * 10;
  const intGain = newRank === 4 && prevMax < 4 ? 1 : 0;

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const r = applyXp(user, xp);

  await prisma.$transaction([
    prisma.topicProgress.upsert({
      where: { userId_topicKey: { userId, topicKey } },
      create: { userId, topicKey, status, maxRank: newRank, lastTouched: new Date() },
      update: { status, maxRank: Math.max(prevMax, newRank), lastTouched: new Date() },
    }),
    ...(xp > 0 || intGain > 0
      ? [prisma.user.update({
          where: { id: userId },
          data: { level: r.level, currentXp: r.currentXp, totalXp: r.totalXp, rank: r.rank, ...(intGain ? { intStat: { increment: intGain } } : {}) },
        })]
      : []),
  ]);

  const rev = NEXT_REV_DAYS[status];
  const scheduledFor = rev
    ? await scheduleRevisionQuest(userId, topicKey, `${rev.label}: ${topic.subject.short} — ${topic.name}`, rev.days)
    : null;

  return { topicKey, status, xp, intGain, levelsGained: r.levelsGained, level: r.level, scheduledFor };
}

export interface MistakeInput {
  subjectKey: string;
  topicKey?: string;
  type: MistakeType;
  count?: number;
  note?: string;
}

export interface LogMockInput {
  date?: string;
  name: string;
  score: number;
  maxScore?: number;
  timeMins?: number;
  subjectMarks?: Record<string, number>;
  mistakes?: MistakeInput[];
}

/** Record a mock test + categorized mistakes, award INT/XP, and inject tomorrow's weak-topic fix quest. */
export async function logMockResult(userId: string, input: LogMockInput) {
  const maxScore = Math.max(1, Number(input.maxScore) || 100);
  const score = Math.min(maxScore, Math.max(0, Number(input.score) || 0));
  const name = String(input.name ?? "").trim() || "GATE Mock";
  const date = input.date ? new Date(input.date) : istDay();

  const validMistakes = (input.mistakes ?? [])
    .filter((m) => SUBJECT_BY_KEY.has(m.subjectKey) || (m.topicKey && TOPIC_BY_KEY.has(m.topicKey)))
    .map((m) => {
      const topic = m.topicKey ? TOPIC_BY_KEY.get(m.topicKey) : undefined;
      const note = String(m.note ?? "").trim().slice(0, 240) || null;
      return {
        subjectKey: topic ? topic.subject.key : m.subjectKey,
        topicKey: topic ? topic.key : null,
        type: m.type,
        count: Math.max(1, Math.round(Number(m.count) || 1)),
        note,
      };
    });

  const xp = validMistakes.length > 0 ? 30 : 20;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const r = applyXp(user, xp);

  const mock = await prisma.mockResult.create({
    data: {
      userId,
      date,
      name,
      score,
      maxScore,
      timeMins: input.timeMins ? Math.round(Number(input.timeMins)) : null,
      subjectMarks: input.subjectMarks && Object.keys(input.subjectMarks).length ? input.subjectMarks : undefined,
      mistakes: validMistakes.length ? { create: validMistakes } : undefined,
    },
    include: { mistakes: true },
  });

  await prisma.user.update({
    where: { id: userId },
    data: { level: r.level, currentXp: r.currentXp, totalXp: r.totalXp, rank: r.rank, intStat: { increment: 1 } },
  });

  // Inject tomorrow's targeted weak-topic quest from the top mistake in this mock.
  let weakQuest: string | null = null;
  if (validMistakes.length > 0) {
    const weights: Record<string, number> = { CONCEPT: 3, GUESS: 2, TIME: 1, SILLY: 1 };
    const top = [...validMistakes].sort((a, b) => (weights[b.type] ?? 1) * b.count - (weights[a.type] ?? 1) * a.count)[0];
    const topic = top.topicKey ? TOPIC_BY_KEY.get(top.topicKey) : undefined;
    const subj = SUBJECT_BY_KEY.get(top.subjectKey);
    const label = topic ? `${subj?.short ?? top.subjectKey}: ${topic.name}` : (subj?.name ?? top.subjectKey);
    const tomorrow = istDay(1);
    if (ymd(tomorrow) <= EXAM_DATE) {
      const log = await prisma.dailyLog.upsert({
        where: { userId_date: { userId, date: tomorrow } },
        create: { userId, date: tomorrow },
        update: {},
      });
      weakQuest = `Fix Mock Gap: ${label} (${top.type.toLowerCase()})`;
      await prisma.questItem.createMany({
        data: [{
          dailyLogId: log.id,
          key: `weak_${mock.id}`,
          sort: 55,
          title: weakQuest,
          description: `Review your ${name} ${top.type.toLowerCase()} mistakes in ${label} and re-solve them without notes.`,
          category: "GATE",
          linkedStat: "INT",
          xpReward: 20,
          targetValue: "",
          isMandatory: false,
          createdByAi: false,
        }],
        skipDuplicates: true,
      });
    }
  }

  return { mock, xp, levelsGained: r.levelsGained, level: r.level, weakQuest };
}
