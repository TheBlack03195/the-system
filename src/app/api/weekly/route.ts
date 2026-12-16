import { withUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { istDay } from "@/lib/date";
import { applyXp } from "@/lib/xp";

const FIELDS = ["bodyWeightKg","waistInches","neckIn","chestIn","armIn","bodyFatCheck","benchMaxKg","squatMaxKg","deadliftMaxKg","pullupsMax","weeklyGateHours","totalPyqs","mockScorePct","mockAccuracyPct","calmnessScore","confidenceScore","communicationScore","postureScore","groomingScore"];
const INTS = new Set(["bodyFatCheck","pullupsMax","totalPyqs","calmnessScore","confidenceScore","communicationScore","postureScore","groomingScore"]);

const PR_LIFTS: { key: "benchMaxKg" | "squatMaxKg" | "deadliftMaxKg" | "pullupsMax"; label: string; unit: string }[] = [
  { key: "benchMaxKg", label: "Bench", unit: "kg" },
  { key: "squatMaxKg", label: "Squat", unit: "kg" },
  { key: "deadliftMaxKg", label: "Deadlift", unit: "kg" },
  { key: "pullupsMax", label: "Pull-ups", unit: "" },
];

export const GET = () => withUser((uid) => prisma.weeklyStat.findMany({ where: { userId: uid }, orderBy: { weekStartDate: "asc" }, take: 52 }));

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const data: Record<string, number> = {};
    for (const f of FIELDS) {
      const raw = b[f];
      if (raw !== "" && raw != null && !isNaN(Number(raw))) {
        data[f] = INTS.has(f) ? Math.round(Number(raw)) : Number(raw);
      }
    }
    const m = /^(\d+):([0-5]?\d)$/.exec(String(b.best5k ?? "").trim()); // mm:ss -> minutes
    if (m) data.best5kTimeMins = +m[1] + +m[2] / 60;
    const weekStartDate = istDay(); weekStartDate.setUTCDate(weekStartDate.getUTCDate() - weekStartDate.getUTCDay()); // Sunday

    const [priorRows, currentRow] = await Promise.all([
      prisma.weeklyStat.findMany({ where: { userId: uid, weekStartDate: { lt: weekStartDate } } }),
      prisma.weeklyStat.findUnique({ where: { userId_weekStartDate: { userId: uid, weekStartDate } } }),
    ]);

    const prs: string[] = [];
    let strGain = 0, endGain = 0;

    for (const { key, label, unit } of PR_LIFTS) {
      const val = data[key];
      const priorBest = Math.max(0, ...priorRows.map((r) => r[key] ?? 0));
      const curSaved = currentRow?.[key] ?? 0;
      if (val != null && priorBest > 0 && val > priorBest && val > curSaved) {
        prs.push(`${label} ${val}${unit ? ` ${unit}` : ""}`);
        strGain = 1;
      }
    }

    const best5k = data.best5kTimeMins;
    const prior5kList = priorRows.map((r) => r.best5kTimeMins).filter((v): v is number => v != null && v > 0);
    if (best5k != null && best5k > 0 && prior5kList.length > 0) {
      const priorBest5k = Math.min(...prior5kList);
      const cur5k = currentRow?.best5kTimeMins ?? Infinity;
      if (best5k < priorBest5k && best5k < cur5k) {
        prs.push(`5K ${String(b.best5k).trim()}`);
        endGain = 1;
      }
    }

    const stat = await prisma.weeklyStat.upsert({
      where: { userId_weekStartDate: { userId: uid, weekStartDate } },
      create: { userId: uid, weekStartDate, ...data },
      update: data,
    });

    const xp = Math.min(45, prs.length * 15);
    let level = 0, levelsGained = 0;
    if (xp > 0) {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
      const r = applyXp(user, xp);
      level = r.level;
      levelsGained = r.levelsGained;
      await prisma.user.update({
        where: { id: uid },
        data: {
          level: r.level, currentXp: r.currentXp, totalXp: r.totalXp, rank: r.rank,
          ...(strGain ? { strStat: { increment: strGain } } : {}),
          ...(endGain ? { endStat: { increment: endGain } } : {}),
        },
      });
    }

    return { stat, prs, xp, level, levelsGained };
  });
};
