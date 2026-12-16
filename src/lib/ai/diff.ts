import { prisma } from "@/lib/prisma";
import { getTargets } from "@/lib/game";
import { istDay, ymd } from "@/lib/date";
import { SUBJECT_BY_KEY, TOPIC_BY_KEY } from "@/lib/gate/syllabus";
import { Action, type AiAction } from "./schema";

export interface DiffLine { label: string; before?: string; after: string }

export const MODE_NOTE = {
  NORMAL: "standard load and XP",
  HARDCORE: "+25% XP, gym +15 min",
  RECOVERY: "light gym (30 min), -10% XP on physical quests",
} as const;

/** Validates Gemini's tool calls against the DB and builds the before -> after diff. Writes nothing. */
export async function validateAndDiff(uid: string, raw: unknown[]) {
  const actions: AiAction[] = [], diff: DiffLine[] = [], dropped: string[] = [];
  const user = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
  const targets = await getTargets(uid);
  const today = ymd(istDay());

  for (const r of raw) {
    const p = Action.safeParse(r);
    if (!p.success) { dropped.push(`Ignored an invalid action (${(r as { name?: string })?.name ?? "?"})`); continue; }
    const a = p.data;

    if (a.name === "add_quest") {
      if (a.args.date < today) { dropped.push(`Can't add a quest in the past (${a.args.date})`); continue; }
      diff.push({ label: `+1 Quest · ${a.args.date}`, after: `${a.args.title} (+${a.args.xpReward} XP · ${a.args.linkedStat})` });
    } else if (a.name === "update_target") {
      const before = targets[a.args.key];
      if (before === a.args.value) { dropped.push(`${a.args.key} is already ${a.args.value}`); continue; }
      diff.push({ label: `Target · ${a.args.key}`, before: before === undefined ? "not set" : String(before), after: String(a.args.value) });
    } else if (a.name === "set_difficulty_mode") {
      if (user.difficulty === a.args.mode) { dropped.push(`Already in ${a.args.mode} mode`); continue; }
      diff.push({ label: "Difficulty mode", before: user.difficulty, after: `${a.args.mode} (${MODE_NOTE[a.args.mode]})` });
    } else if (a.name === "mark_topic_status") {
      const topic = TOPIC_BY_KEY.get(a.args.topicKey);
      if (!topic) { dropped.push(`Unknown topic (${a.args.topicKey})`); continue; }
      const cur = await prisma.topicProgress.findUnique({ where: { userId_topicKey: { userId: uid, topicKey: a.args.topicKey } } });
      const before = cur?.status ?? "NEW";
      if (before === a.args.status) { dropped.push(`${topic.name} is already ${a.args.status}`); continue; }
      diff.push({ label: `GATE Topic · ${topic.subject.short}: ${topic.name}`, before, after: `${a.args.status} (+spaced rev)` });
    } else if (a.name === "log_mock_result") {
      const max = a.args.maxScore ?? 100;
      if (a.args.score > max) { dropped.push(`Mock score ${a.args.score} exceeds max ${max}`); continue; }
      const mList = (a.args.mistakes ?? [])
        .filter((m) => SUBJECT_BY_KEY.has(m.subjectKey) || (m.topicKey && TOPIC_BY_KEY.has(m.topicKey)))
        .map((m) => `${(TOPIC_BY_KEY.get(m.topicKey ?? "")?.subject.short ?? SUBJECT_BY_KEY.get(m.subjectKey)?.short ?? m.subjectKey)} x${m.count} ${m.type}`);
      diff.push({
        label: `Mock Result · ${a.args.date ?? today}`,
        after: `${a.args.name}: ${a.args.score}/${max}${mList.length ? ` · ${mList.join(", ")}` : ""}`,
      });
    } else {
      const q = await prisma.questItem.findFirst({ where: { id: a.args.questId, dailyLog: { userId: uid } }, include: { dailyLog: true } });
      if (!q || q.isCompleted || q.category === "PENALTY") { dropped.push("Quest not found, already completed, or a penalty quest"); continue; }
      if (a.args.action === "reschedule" && !a.args.newDate) { dropped.push("Reschedule needs a new date"); continue; }
      diff.push(a.args.action === "remove"
        ? { label: "Remove quest", before: q.title, after: "removed" }
        : { label: "Reschedule quest", before: `${q.title} · ${ymd(q.dailyLog.date)}`, after: a.args.newDate! });
    }
    actions.push(a);
  }
  return { actions, diff, dropped };
}
