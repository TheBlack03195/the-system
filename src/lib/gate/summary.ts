import { prisma } from "../prisma";
import { istDay, ymd } from "../date";
import { ALL_TOPICS, MISTAKE_WEIGHT, READINESS, SUBJECTS, SUBJECT_BY_KEY, TOPIC_BY_KEY, rankOf, type MistakeType, type Status } from "./syllabus";
import { EXAM_DATE, daysToExam, phaseFor, planFor, upcomingPlan } from "./plan";

export interface WeakTopic { key: string; label: string; subjectKey: string; score: number; byType: Record<string, number> }

/** Weak-topic heatmap data: mistakes in the last `days` days, weighted by type (concept 3, guess 2, time/silly 1). */
export async function weakTopics(userId: string, limit = 5, days = 30): Promise<WeakTopic[]> {
  const rows = await prisma.mockMistake.findMany({
    where: { mock: { userId, date: { gte: istDay(-days) } } },
    select: { subjectKey: true, topicKey: true, type: true, count: true },
  });
  const acc = new Map<string, WeakTopic>();
  for (const r of rows) {
    const topic = r.topicKey ? TOPIC_BY_KEY.get(r.topicKey) : undefined;
    const subject = topic?.subject ?? SUBJECT_BY_KEY.get(r.subjectKey);
    if (!subject) continue;
    const key = topic ? topic.key : subject.key; // no topic given -> whole subject
    const w = acc.get(key) ?? { key, subjectKey: subject.key, label: topic ? `${subject.short}: ${topic.name}` : `${subject.name} (general)`, score: 0, byType: {} };
    w.score += (MISTAKE_WEIGHT[r.type as MistakeType] ?? 1) * r.count;
    w.byType[r.type] = (w.byType[r.type] ?? 0) + r.count;
    acc.set(key, w);
  }
  return [...acc.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

async function progressMap(userId: string) {
  const rows = await prisma.topicProgress.findMany({ where: { userId }, select: { topicKey: true, status: true } });
  return new Map(rows.map((r) => [r.topicKey, r.status as Status]));
}

/** Small summary embedded in /api/state for the dashboard GATE panel. */
export async function gateSummary(userId: string) {
  const [prog, lastMock, mockCount, weak] = await Promise.all([
    progressMap(userId),
    prisma.mockResult.findFirst({ where: { userId }, orderBy: { date: "desc" }, select: { name: true, score: true, maxScore: true, date: true } }),
    prisma.mockResult.count({ where: { userId } }),
    weakTopics(userId, 3),
  ]);
  const total = ALL_TOPICS.length;
  let covered = 0, mastered = 0, readiness = 0;
  for (const t of ALL_TOPICS) {
    const s = prog.get(t.key) ?? "NEW";
    if (s !== "NEW") covered++;
    if (s === "MASTERED") mastered++;
    readiness += READINESS[s];
  }
  const today = istDay(), t0 = ymd(today);
  return {
    today: t0,
    examDate: EXAM_DATE, daysLeft: daysToExam(today), phase: phaseFor(t0),
    planToday: planFor(t0), planTomorrow: planFor(ymd(istDay(1))),
    topics: { total, covered, mastered },
    coveragePct: Math.round((covered / total) * 100),
    readinessPct: Math.round((readiness / total) * 100),
    mockCount, lastMock, weak,
  };
}

/** Everything the /gate page needs. */
export async function gateDetail(userId: string) {
  const [prog, mocks, weak] = await Promise.all([
    progressMap(userId),
    prisma.mockResult.findMany({ where: { userId }, orderBy: { date: "desc" }, take: 40, include: { mistakes: true } }),
    weakTopics(userId, 8),
  ]);
  const subjects = SUBJECTS.map((s) => {
    const covered = s.topics.filter((t) => (prog.get(t.key) ?? "NEW") !== "NEW").length;
    const ready = s.topics.reduce((a, t) => a + READINESS[prog.get(t.key) ?? "NEW"], 0);
    return { key: s.key, covered, total: s.topics.length, readinessPct: Math.round((ready / s.topics.length) * 100) };
  });
  const errorNotebook = mocks.flatMap((m) =>
    m.mistakes
      .filter((x) => x.note)
      .map((x) => {
        const topic = x.topicKey ? TOPIC_BY_KEY.get(x.topicKey) : undefined;
        const subj = topic?.subject ?? SUBJECT_BY_KEY.get(x.subjectKey);
        return {
          id: x.id,
          mockName: m.name,
          date: m.date,
          subjectKey: x.subjectKey,
          label: topic ? `${subj?.short ?? x.subjectKey}: ${topic.name}` : (subj?.name ?? x.subjectKey),
          type: x.type,
          count: x.count,
          note: x.note!,
        };
      })
  );

  return {
    progress: Object.fromEntries(prog),
    subjects,
    weak,
    errorNotebook,
    mocks: mocks.map((m) => ({
      id: m.id, date: m.date, name: m.name, score: m.score, maxScore: m.maxScore, timeMins: m.timeMins, subjectMarks: m.subjectMarks,
      mistakeCount: m.mistakes.reduce((a, x) => a + x.count, 0),
      byType: m.mistakes.reduce<Record<string, number>>((a, x) => ({ ...a, [x.type]: (a[x.type] ?? 0) + x.count }), {}),
    })),
    plan: upcomingPlan(ymd(istDay()), 10),
  };
}

export const statusRank = rankOf;
