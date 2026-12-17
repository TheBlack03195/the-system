import { withUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { istDay } from "@/lib/date";
export const GET = () => withUser((uid) => prisma.dailyLog.findMany({
  where: { userId: uid, date: { gte: istDay(-200) } }, orderBy: { date: "desc" },
  select: {
    date: true, xpEarned: true, penalized: true, isRestDay: true,
    dailyClearClaimed: true, rewardData: true,
    runDistanceKm: true, runDurationMins: true, runFatigue: true, stepCount: true,
    sleepHours: true, wakeTime: true,
    gymSplit: true, gymDurationMins: true, topLiftSummary: true,
    gateSubject: true, gateHours: true, pyqsSolved: true, focusRating: true,
    mealsChecked: true, waterLiters: true,
    reactionNote: true, decisionNote: true, tomorrowTarget: true, selfControlScore: true,
  },
}));
