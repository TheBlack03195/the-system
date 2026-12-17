import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { applyXp, xpMultiplier, shouldPenalize, PENALTY, type Difficulty } from "./xp";
import { istDay, ymd } from "./date";
import { planFor } from "./gate/plan";
import { gateSummary } from "./gate/summary";
import { getExamAdvice } from "./gate/coach";
import {
  buildDietSubTasks,
  buildGateSubTasks,
  buildGymSubTasks,
  resolveDiet,
  resolveWorkouts,
  type QuestSubTask,
} from "./workouts";
import { rollDailyReward, type DailyReward } from "./rewards";

export const DEFAULT_TARGETS: Record<string, number> = {
  run_km_target: 5,
  step_target: 7000,
  gate_hours_target: 4,
  gym_min_target: 45,
  pushups_target: 0,
};
const STAT_FIELD = { STR: "strStat", END: "endStat", INT: "intStat", DIS: "disStat", AUR: "aurStat" } as const;

export function resolvePlanFor(customPlan: unknown, dateStr: string): string | null {
  if (customPlan && typeof customPlan === "object" && !Array.isArray(customPlan)) {
    const v = (customPlan as Record<string, unknown>)[dateStr];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return planFor(dateStr);
}

export async function getTargets(userId: string) {
  const rows = await prisma.customTarget.findMany({ where: { userId } });
  return { ...DEFAULT_TARGETS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Record<string, number>;
}

/** Quest templates for a day, derived from targets + difficulty mode + weekday gym workout + GATE schedule. */
export function questSpecs(
  t: Record<string, number>,
  mode: Difficulty,
  planTask: string | null = null,
  dayOfWeek = 1,
  customWorkouts?: unknown,
  customDiet?: unknown
) {
  const rec = mode === "RECOVERY", hard = mode === "HARDCORE", isRecoveryDay = dayOfWeek === 0;
  const workouts = resolveWorkouts(customWorkouts);
  const meals = resolveDiet(customDiet);
  const workout = workouts[dayOfWeek] ?? workouts[1];
  const hrs = t.gate_hours_target; // exact: user/AI-set targets are never silently altered
  const gm = isRecoveryDay ? Math.min(25, t.gym_min_target) : rec ? Math.min(30, t.gym_min_target) : hard ? t.gym_min_target + 15 : t.gym_min_target;
  const gymTitle = isRecoveryDay
    ? `Evening Gym · ${workout.dayName} (${gm}+ min)`
    : rec ? `Light Gym · ${workout.dayName} (${gm}+ min)`
    : hard ? `Hardcore Gym · ${workout.dayName} (${gm}+ min)`
    : `Evening Gym · ${workout.dayName} (${gm}+ min)`;

  const s = (
    key: string,
    title: string,
    category: string,
    linkedStat: string,
    xpReward: number,
    targetValue: string,
    isMandatory: boolean,
    description: string,
    subTasks?: QuestSubTask[]
  ) => ({ key, title, category, linkedStat, xpReward, targetValue, isMandatory, description, subTasks });

  const list = [
    s(
      "run",
      `Morning Run / Walk (${t.run_km_target} km or ${t.step_target} steps)`,
      "RUN",
      "END",
      20,
      `${t.run_km_target}`,
      true,
      `Run ${t.run_km_target} km or sync ${t.step_target} walking steps from phone. Use timer for 100% XP (40% if ticked manually).`
    ),
    s(
      "gym",
      gymTitle,
      "GYM",
      "STR",
      20,
      `${gm}`,
      true,
      `${workout.split}: check off exercises below & run workout timer for 100% XP (40% without timer).`,
      buildGymSubTasks(dayOfWeek, workouts)
    ),
    s(
      "gate",
      `GATE Deep Work (${hrs} hrs)`,
      "GATE",
      "INT",
      20,
      `${hrs}`,
      true,
      planTask ? `Today's schedule: ${planTask}. Set minutes per block & run timers to auto-complete.` : "Split your focus blocks, set minutes, and run timers for 100% XP.",
      buildGateSubTasks(planTask, hrs)
    ),
    s(
      "diet",
      `Clean Diet Protocol (${meals.length} Meals)`,
      "DIET",
      "STR+DIS",
      20,
      `${meals.length}`,
      true,
      "Complete your clean meals with zero junk food. Run meal timer for 100% XP.",
      buildDietSubTasks(meals)
    ),
    s(
      "log",
      "Night System Log",
      "MINDSET",
      "AUR+DIS",
      20,
      "3",
      true,
      "Reflect on emotional control, one key decision & tomorrow's goal (3-min timer = 100% XP, quick submit = 40% XP)."
    ),
    s(
      "posture",
      "Posture & Walk Check",
      "MINDSET",
      "AUR",
      10,
      "5x",
      false,
      "Do 5 posture resets today: shoulders back, chin tucked, slow controlled walk."
    ),
    s(
      "calm",
      "Emotional Control",
      "MINDSET",
      "AUR",
      10,
      "",
      false,
      "Pause 3 seconds before reacting; avoid nervous laughs or seeking validation."
    ),
    s(
      "skin",
      "Skincare & Grooming",
      "MINDSET",
      "AUR",
      10,
      "",
      false,
      "Complete face wash, moisturizer/sunscreen, and clean grooming check."
    ),
    s(
      "nodist",
      "No Distraction Block",
      "GATE",
      "INT",
      10,
      "",
      false,
      "Finish 1 zero-phone study block with social apps closed and notifications silenced."
    ),
  ];
  if (t.pushups_target > 0) {
    list.push(
      s(
        "pushups",
        `Push-ups Target (${t.pushups_target})`,
        "GYM",
        "STR",
        15,
        `${t.pushups_target}`,
        false,
        `Complete ${t.pushups_target} clean push-ups with full chest-to-floor range of motion.`
      )
    );
  }
  return list;
}

const PENALTY_OPTIONS = [
  { key: "pen_a", title: "Penalty A: extra 2 km brisk walk/run", description: "Complete an extra 2 km brisk walk/run immediately to unlock today's quests." },
  { key: "pen_b", title: "Penalty B: 1 hr extra GATE PYQ revision, zero phone", description: "Finish 60 mins of strict zero-phone PYQ revision to clear penalty mode." },
  { key: "pen_c", title: "Penalty C: 100 push-ups + 100 squats", description: "Complete 100 push-ups and 100 squats (split sets allowed) to unlock quests." },
];

/** Idempotent: creates/syncs the day's quests. Safe to call on every request. */
export async function ensureDay(userId: string, date: Date) {
  let user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.syncToken) {
    user = await prisma.user.update({
      where: { id: userId },
      data: { syncToken: crypto.randomBytes(16).toString("hex") },
    });
  }
  const specs = questSpecs(
    await getTargets(userId),
    user.difficulty as Difficulty,
    resolvePlanFor(user.customPlan, ymd(date)),
    date.getUTCDay(),
    user.customWorkouts,
    user.customDiet
  );
  const log = await prisma.dailyLog.upsert({ where: { userId_date: { userId, date } }, create: { userId, date }, update: {}, include: { quests: true } });

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  // Clean up legacy gate_plan side quest since GATE plan now lives inside the daily gate quest
  if (log.quests.some((q) => q.key === "gate_plan" && !q.isCompleted)) {
    ops.push(prisma.questItem.deleteMany({ where: { dailyLogId: log.id, key: "gate_plan", isCompleted: false } }));
  }

  const missing: Prisma.QuestItemCreateManyInput[] = specs
    .map((s, i) => ({
      ...s,
      subTasks: s.subTasks ? (s.subTasks as unknown as Prisma.InputJsonValue) : undefined,
      sort: i,
      dailyLogId: log.id,
    }))
    .filter((s) => !log.quests.some((q) => q.key === s.key));

  if (user.inPenaltyMode && !log.quests.some((q) => q.category === "PENALTY")) {
    PENALTY_OPTIONS.forEach((p, i) =>
      missing.push({
        ...p,
        category: "PENALTY",
        linkedStat: "DIS",
        xpReward: 0,
        targetValue: "",
        isMandatory: false,
        subTasks: undefined,
        sort: 200 + i,
        dailyLogId: log.id,
      })
    );
  }
  if (missing.length) ops.push(prisma.questItem.createMany({ data: missing, skipDuplicates: true }));

  for (const s of specs) {
    const ex = log.quests.find((q) => q.key === s.key);
    if (!ex || ex.isCompleted) continue;
    const patch: Prisma.QuestItemUpdateInput = {};
    if (ex.title !== s.title) patch.title = s.title;
    if (ex.targetValue !== s.targetValue) patch.targetValue = s.targetValue;
    if (ex.description !== s.description) patch.description = s.description;
    if (s.subTasks) {
      const existingSubs = Array.isArray(ex.subTasks) ? (ex.subTasks as unknown as QuestSubTask[]) : [];
      const anyDone = existingSubs.some((st) => st.done);
      // Populate subtasks if missing, or refresh template if nothing has been checked yet and length/titles differ
      const sameShape =
        existingSubs.length === s.subTasks.length &&
        existingSubs.every((st, idx) => st.title === s.subTasks![idx].title && st.detail === s.subTasks![idx].detail);
      if (!existingSubs.length || (!anyDone && !sameShape)) {
        patch.subTasks = s.subTasks as unknown as Prisma.InputJsonValue;
      }
    }
    if (Object.keys(patch).length) {
      ops.push(prisma.questItem.update({ where: { id: ex.id }, data: patch }));
    }
  }
  if (ops.length) await prisma.$transaction(ops);
  const full = await prisma.dailyLog.findUniqueOrThrow({ where: { id: log.id }, include: { quests: { orderBy: { sort: "asc" } } } });
  return { user, log: full };
}

export async function getState(userId: string) {
  const today = istDay();
  const weekStart = istDay(-today.getUTCDay());
  const targets = await getTargets(userId);
  const [{ user, log }, gate, advisories, restDaysThisWeek, recentLogs] = await Promise.all([
    ensureDay(userId, today),
    gateSummary(userId),
    getExamAdvice(userId, targets),
    prisma.dailyLog.count({ where: { userId, date: { gte: weekStart, lte: today }, isRestDay: true } }),
    prisma.dailyLog.findMany({
      where: { userId, date: { gte: istDay(-6), lte: today } },
      orderBy: { date: "asc" },
      select: { date: true, xpEarned: true, isRestDay: true, penalized: true },
    }),
  ]);
  const workouts = resolveWorkouts(user.customWorkouts);
  const workout = workouts[today.getUTCDay()] ?? workouts[1];
  const customPlanToday = resolvePlanFor(user.customPlan, ymd(today));
  const weekMap = new Map(recentLogs.map((l) => [ymd(l.date), l]));
  const weekHistory = Array.from({ length: 7 }, (_, i) => {
    const d = ymd(istDay(i - 6));
    const entry = weekMap.get(d);
    return {
      day: d.slice(5),
      xp: entry?.xpEarned ?? 0,
      rest: entry?.isRestDay ?? false,
      penalized: entry?.penalized ?? false,
    };
  });

  return {
    date: ymd(today),
    isRestDay: log.isRestDay,
    restDaysThisWeek,
    dailyClearClaimed: log.dailyClearClaimed,
    rewardData: log.rewardData as DailyReward | null,
    stepCount: log.stepCount,
    sleepHours: log.sleepHours,
    wakeTime: log.wakeTime,
    todaySplit: workout.split,
    syncToken: user.syncToken,
    targets,
    weekHistory,
    user: {
      name: user.name, level: user.level, currentXp: user.currentXp, totalXp: user.totalXp, rank: user.rank,
      streak: user.streak, shields: user.shields, inPenaltyMode: user.inPenaltyMode, difficulty: user.difficulty,
      stats: { STR: user.strStat, END: user.endStat, INT: user.intStat, DIS: user.disStat, AUR: user.aurStat },
    },
    quests: log.quests,
    gate: { ...gate, planToday: customPlanToday },
    advisories,
  };
}

export async function completeQuest(userId: string, questId: string, input: Record<string, any> = {}) {
  const q = await prisma.questItem.findFirst({ where: { id: questId, dailyLog: { userId } }, include: { dailyLog: true } });
  if (!q) throw new Error("Quest not found");
  if (q.isCompleted) return { xp: 0, levelsGained: 0, level: 0, timed: q.timed };
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const pen = q.category === "PENALTY";
  if (user.inPenaltyMode && !pen) throw new Error("PENALTY ACTIVE: complete a penalty quest first");

  const need = parseFloat(q.targetValue ?? "0") || 0;
  const n = (v: unknown) => Number(v) || 0;
  let data: Record<string, any> = {};
  switch (q.key) {
    case "run": {
      const targets = await getTargets(userId);
      const stepNeed = targets.step_target || 7000;
      const steps = Math.round(n(input.steps)) || q.dailyLog.stepCount || 0;
      const km = n(input.km);
      if (km < need && steps < stepNeed) {
        throw new Error(`Need at least ${need} km or ${stepNeed} steps`);
      }
      const fat = Math.round(n(input.fatigue));
      data = {
        runDistanceKm: km > 0 ? km : +(steps * 0.00075).toFixed(2),
        runDurationMins: Math.round(n(input.mins)) || null,
        runFatigue: fat >= 1 && fat <= 5 ? fat : null,
        ...(Math.round(n(input.steps)) > 0 ? { stepCount: Math.round(n(input.steps)) } : {}),
      };
      break;
    }
    case "gym":
      if (n(input.mins) < need) throw new Error(`Need at least ${need} min`);
      data = { gymSplit: String(input.split ?? "") || null, gymDurationMins: Math.round(n(input.mins)), topLiftSummary: String(input.topLift ?? "") || null }; break;
    case "pushups":
      if (n(input.reps) < need) throw new Error(`Need at least ${need} push-ups`);
      break;
    case "gate":
      if (n(input.hours) < need) throw new Error(`Need at least ${need} hrs`);
      data = { gateSubject: String(input.subject ?? "") || null, gateHours: n(input.hours), pyqsSolved: Math.round(n(input.pyqs)) || null, focusRating: Math.round(n(input.focus)) || null }; break;
    case "diet": {
      const subs = Array.isArray(q.subTasks) ? (q.subTasks as unknown as QuestSubTask[]) : [];
      const allMealsSubDone = subs.length > 0 && subs.every((st) => st.done);
      const meals = allMealsSubDone ? Math.max(3, Math.round(n(input.meals))) : Math.round(n(input.meals));
      if (meals < 3 || /^(y|true)/i.test(String(input.junk ?? "no"))) {
        throw new Error("Need all 3 clean meals (Morning, Evening, Night) and no junk food");
      }
      data = { mealsChecked: meals, waterLiters: n(input.water) || null, ateJunk: false };
      break;
    }
    case "log":
      if (!input.__reflection) throw new Error("Use Night Reflection to complete this quest"); break;
  }

  const done = await prisma.questItem.findMany({ where: { dailyLogId: q.dailyLogId, isCompleted: true, isMandatory: q.isMandatory, category: { not: "PENALTY" } } });
  const cap = q.isMandatory ? 100 : 50; // daily XP caps
  const base = done.reduce((a, d) => a + d.xpReward, 0);
  const rawXp = pen ? 0 : Math.round(Math.min(q.xpReward, Math.max(0, cap - base)) * xpMultiplier(user.difficulty as Difficulty, q.category));
  // Daily mandatory quests award 100% XP when completed with timer, 40% XP when ticked manually without timer.
  const timed = q.isMandatory && !pen ? Boolean(input.usedTimer) : true;
  const xp = q.isMandatory && !pen && !timed && rawXp > 0 ? Math.max(1, Math.round(rawXp * 0.4)) : rawXp;
  const r = applyXp(user, xp);
  const stats = (pen ? [] : q.linkedStat.split("+")) as (keyof typeof STAT_FIELD)[];

  await prisma.$transaction([
    prisma.questItem.update({ where: { id: q.id }, data: { isCompleted: true, timed } }),
    prisma.user.update({ where: { id: userId }, data: {
      level: r.level, currentXp: r.currentXp, totalXp: r.totalXp, rank: r.rank,
      ...(pen ? { inPenaltyMode: false } : {}),
      ...Object.fromEntries(stats.map((s) => [STAT_FIELD[s], { increment: 1 }])),
    } }),
    prisma.dailyLog.update({ where: { id: q.dailyLogId }, data: {
      ...data, xpEarned: { increment: xp },
      ...(!q.isMandatory && q.key && !pen ? { sideQuestsDone: { push: q.key } } : {}),
    } }),
    ...(pen ? [prisma.questItem.deleteMany({ where: { dailyLogId: q.dailyLogId, category: "PENALTY", isCompleted: false, id: { not: q.id } } })] : []),
  ]);

  let totalAwardedXp = xp;
  let finalLevel = r.level;
  let totalLevelsGained = r.levelsGained;
  let dailyReward: DailyReward | null = null;

  if (q.isMandatory && !pen && !q.dailyLog.dailyClearClaimed) {
    const remaining = await prisma.questItem.count({
      where: { dailyLogId: q.dailyLogId, isMandatory: true, isCompleted: false, category: { not: "PENALTY" } },
    });
    if (remaining === 0) {
      const { reward, shieldBonus } = rollDailyReward(ymd(q.dailyLog.date), user.shields);
      const r2 = applyXp({ level: r.level, currentXp: r.currentXp, totalXp: r.totalXp }, 25);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: {
            level: r2.level,
            currentXp: r2.currentXp,
            totalXp: r2.totalXp,
            rank: r2.rank,
            ...(shieldBonus ? { shields: Math.min(2, user.shields + shieldBonus) } : {}),
          },
        }),
        prisma.dailyLog.update({
          where: { id: q.dailyLogId },
          data: {
            dailyClearClaimed: true,
            rewardData: reward as unknown as Prisma.InputJsonValue,
            xpEarned: { increment: 25 },
          },
        }),
      ]);
      totalAwardedXp += 25;
      finalLevel = r2.level;
      totalLevelsGained += r2.levelsGained;
      dailyReward = reward;
    }
  }

  return { xp: totalAwardedXp, levelsGained: totalLevelsGained, level: finalLevel, timed, dailyReward };
}

/** Persist QuestItem.subTasks (GATE plan blocks, 3 diet meals, gym exercises) & auto-complete GATE when all blocks finish. */
export async function updateQuestSubTasks(userId: string, questId: string, subTasks: QuestSubTask[]) {
  const q = await prisma.questItem.findFirst({ where: { id: questId, dailyLog: { userId } } });
  if (!q) throw new Error("Quest not found");
  await prisma.questItem.update({
    where: { id: q.id },
    data: { subTasks: subTasks as unknown as Prisma.InputJsonValue },
  });

  if (!q.isCompleted && q.key === "gate" && subTasks.length > 0 && subTasks.every((st) => st.done)) {
    const totalMins = subTasks.reduce((a, st) => a + (Number(st.targetMins) || 0), 0);
    const needHrs = parseFloat(q.targetValue ?? "0") || 0;
    const hours = Math.max(needHrs, +(totalMins / 60).toFixed(2));
    const allTimed = subTasks.every((st) => st.timed);
    const res = await completeQuest(userId, q.id, {
      hours,
      subject: subTasks.map((st) => st.title).join(" + "),
      usedTimer: allTimed,
    });
    return { autoCompleted: true, ...res };
  }

  return { autoCompleted: false, xp: 0, levelsGained: 0, level: 0, timed: false };
}

/** Run at 23:59 IST: shield absorbs 1 missed day; else penalty (-50 XP, -2 DIS, lockout) if <3/5 mandatory done; else streak +1 (+1 shield per 7-day streak, max 2). */
export async function runPenaltyCheck() {
  const today = istDay();
  let penalized = 0, shielded = 0;
  for (const u of await prisma.user.findMany()) {
    const log = await prisma.dailyLog.findUnique({ where: { userId_date: { userId: u.id, date: today } }, include: { quests: true } });
    if (log?.isRestDay) continue;
    const done = log?.quests.filter((q) => q.isMandatory && q.isCompleted && q.category !== "PENALTY").length ?? 0;
    if (shouldPenalize(done, false)) {
      if (u.shields > 0) {
        await prisma.user.update({ where: { id: u.id }, data: { shields: u.shields - 1 } });
        shielded++;
      } else {
        const r = applyXp(u, PENALTY.xp);
        await prisma.$transaction([
          prisma.user.update({ where: { id: u.id }, data: { level: r.level, currentXp: r.currentXp, totalXp: r.totalXp, rank: r.rank, disStat: Math.max(0, u.disStat + PENALTY.dis), streak: 0, inPenaltyMode: true } }),
          prisma.dailyLog.upsert({ where: { userId_date: { userId: u.id, date: today } }, create: { userId: u.id, date: today, penalized: true }, update: { penalized: true } }),
        ]);
        penalized++;
      }
    } else {
      const nextStreak = u.streak + 1;
      const nextShields = nextStreak % 7 === 0 ? Math.min(2, u.shields + 1) : u.shields;
      await prisma.user.update({ where: { id: u.id }, data: { streak: nextStreak, shields: nextShields } });
    }
  }
  return { penalized, shielded };
}
