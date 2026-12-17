import { withUser } from "@/lib/api";
import { ensureDay, getTargets } from "@/lib/game";
import { istDay, ymd } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { resolveDiet, resolveWorkouts } from "@/lib/workouts";

export const dynamic = "force-dynamic";

export const GET = () =>
  withUser(async (uid) => {
    const today = istDay();
    const [{ user, log }, targets, rows, latestWeekly] = await Promise.all([
      ensureDay(uid, today),
      getTargets(uid),
      prisma.dailyLog.findMany({
        where: { userId: uid, date: { gte: istDay(-29), lte: today } },
        orderBy: { date: "asc" },
        select: {
          date: true,
          runDistanceKm: true,
          runDurationMins: true,
          runFatigue: true,
          stepCount: true,
          gymDurationMins: true,
          gymSplit: true,
          topLiftSummary: true,
          sleepHours: true,
          wakeTime: true,
          mealsChecked: true,
          waterLiters: true,
          xpEarned: true,
          isRestDay: true,
        },
      }),
      prisma.weeklyStat.findFirst({
        where: { userId: uid },
        orderBy: { weekStartDate: "desc" },
      }),
    ]);

    const workouts = resolveWorkouts(user.customWorkouts);
    const diet = resolveDiet(user.customDiet);
    const byDate = new Map(rows.map((r) => [ymd(r.date), r]));
    const history = Array.from({ length: 30 }, (_, i) => {
      const d = ymd(istDay(i - 29));
      const r = byDate.get(d);
      return {
        date: d,
        day: d.slice(5),
        km: r?.runDistanceKm ?? 0,
        steps: r?.stepCount ?? 0,
        gymMins: r?.gymDurationMins ?? 0,
        sleep: r?.sleepHours ?? null,
        fatigue: r?.runFatigue ?? null,
        xp: r?.xpEarned ?? 0,
        split: r?.gymSplit ?? null,
        topLift: r?.topLiftSummary ?? null,
      };
    });

    return {
      date: ymd(today),
      dayOfWeek: today.getUTCDay(),
      difficulty: user.difficulty,
      targets,
      today: {
        stepCount: log.stepCount ?? 0,
        sleepHours: log.sleepHours,
        wakeTime: log.wakeTime,
        runDistanceKm: log.runDistanceKm,
        gymDurationMins: log.gymDurationMins,
        gymSplit: log.gymSplit,
        waterLiters: log.waterLiters,
        mealsChecked: log.mealsChecked,
      },
      workouts,
      diet,
      history,
      latestWeekly,
    };
  });
