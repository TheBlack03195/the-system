import { prisma } from "../prisma";
import { istDay, ymd } from "../date";
import type { AiAction } from "../ai/schema";
import type { DiffLine } from "../ai/diff";
import { EXAM_DATE, daysToExam, phaseFor, upcomingPlan } from "./plan";
import { gateSummary, weakTopics } from "./summary";

export interface Advisory {
  id: string;
  title: string;
  reason: string;
  action: AiAction;
  diff: DiffLine;
}

/**
 * Schedule-safe Exam Mode & adaptive target suggestions.
 * Respects the fixed Dec 17 – Feb 6 schedule: never alters mock dates or subjects,
 * freezes physical overload after Jan 15, and suggests RECOVERY during Feb 1–5.
 */
export async function getExamAdvice(userId: string, targets: Record<string, number>): Promise<Advisory[]> {
  const today = istDay();
  const t0 = ymd(today);
  if (t0 > EXAM_DATE) return [];

  const [user, recent] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.dailyLog.findMany({
      where: { userId, date: { gte: istDay(-14), lte: today } },
      orderBy: { date: "desc" },
      include: { quests: true },
    }),
  ]);

  const advisories: Advisory[] = [];

  // 1. Final prep week (Feb 1–5): suggest RECOVERY gym so energy goes to light revision & sleep.
  if (t0 >= "2027-02-01" && user.difficulty !== "RECOVERY") {
    advisories.push({
      id: "final_taper",
      title: "Final Week Taper (Feb 1–5)",
      reason: `Only ${daysToExam(today)} days left. Switch to RECOVERY (30 min light gym) to prioritize rest & formula recall.`,
      action: { name: "set_difficulty_mode", args: { mode: "RECOVERY" } },
      diff: { label: "Difficulty mode", before: user.difficulty, after: "RECOVERY (light gym 30 min)" },
    });
  } else {
    // 2. Low-focus / fatigue guard: 3 recent days with focusRating <= 2
    const focusDays = recent.filter((d) => d.focusRating != null).slice(0, 3);
    if (focusDays.length === 3 && focusDays.every((d) => (d.focusRating ?? 5) <= 2) && user.difficulty !== "RECOVERY") {
      advisories.push({
        id: "low_focus_recovery",
        title: "Low Focus Detected (3 days ≤ 2/5)",
        reason: "Switch to RECOVERY temporarily to protect GATE focus and avoid burnout.",
        action: { name: "set_difficulty_mode", args: { mode: "RECOVERY" } },
        diff: { label: "Difficulty mode", before: user.difficulty, after: "RECOVERY (light gym 30 min)" },
      });
    }
  }

  // 3. Jan 1–31 (Phase 2/3): suggest +1 GATE hr if hitting target with high focus (5+ of last 7 days)
  const last7 = recent.filter((d) => d.date >= istDay(-7));
  const gateHits = last7.filter((d) => (d.gateHours ?? 0) >= targets.gate_hours_target && (d.focusRating ?? 3) >= 4).length;
  if (t0 >= "2027-01-01" && t0 < "2027-02-01" && targets.gate_hours_target < 6 && gateHits >= 5) {
    const next = targets.gate_hours_target + 1;
    advisories.push({
      id: "gate_step_up",
      title: `Exam Mode: Raise GATE Target (${targets.gate_hours_target} → ${next} hrs)`,
      reason: `You hit ${targets.gate_hours_target}+ hrs with high focus on ${gateHits}/7 days.`,
      action: { name: "update_target", args: { key: "gate_hours_target", value: next } },
      diff: { label: "Target · gate_hours_target", before: String(targets.gate_hours_target), after: String(next) },
    });
  }

  // 4. Physical progressive overload ONLY before Jan 16 (frozen once final revision phase starts)
  if (t0 < "2027-01-16" && targets.run_km_target < 8) {
    const runHits = recent.filter((d) => (d.runDistanceKm ?? 0) >= targets.run_km_target).length;
    if (runHits >= 10) {
      const nextKm = targets.run_km_target + 1;
      advisories.push({
        id: "run_step_up",
        title: `Progressive Overload: Run (${targets.run_km_target} → ${nextKm} km)`,
        reason: `Completed ${targets.run_km_target} km on ${runHits}/14 days cleanly.`,
        action: { name: "update_target", args: { key: "run_km_target", value: nextKm } },
        diff: { label: "Target · run_km_target", before: String(targets.run_km_target), after: String(nextKm) },
      });
    }
  }

  return advisories;
}

/** Build a compact weekly summary for the Sunday/on-demand Weekly AI Coach. */
export async function buildWeeklyCoachContext(userId: string, targets: Record<string, number>) {
  const today = istDay();
  const t0 = ymd(today);
  const [user, logs, mocks, weak, summary] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.dailyLog.findMany({
      where: { userId, date: { gte: istDay(-6), lte: today } },
      orderBy: { date: "asc" },
      include: { quests: true },
    }),
    prisma.mockResult.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 5,
      include: { mistakes: true },
    }),
    weakTopics(userId, 5),
    gateSummary(userId),
  ]);

  const stats = { STR: user.strStat, END: user.endStat, INT: user.intStat, DIS: user.disStat, AUR: user.aurStat };
  const days = logs.map((l) => ({
    date: ymd(l.date),
    xp: l.xpEarned,
    rest: l.isRestDay,
    penalized: l.penalized,
    sleepHours: l.sleepHours,
    wakeTime: l.wakeTime,
    gateHours: l.gateHours,
    focus: l.focusRating,
    runKm: l.runDistanceKm,
    runFatigue: l.runFatigue,
    gymMins: l.gymDurationMins,
    skippedMandatory: l.quests.filter((q) => q.isMandatory && !q.isCompleted).map((q) => q.key),
  }));

  return {
    today: t0,
    daysLeft: daysToExam(today),
    phase: phaseFor(t0),
    difficulty: user.difficulty,
    streak: user.streak,
    shields: user.shields,
    stats,
    targets,
    last7Days: days,
    recentMocks: mocks.map((m) => ({ name: m.name, date: ymd(m.date), score: m.score, maxScore: m.maxScore })),
    weakTopics: weak,
    gateCoveragePct: summary.coveragePct,
    gateReadinessPct: summary.readinessPct,
    fixedNext7DaysSchedule: upcomingPlan(t0, 7),
  };
}
