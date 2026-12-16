import { withUser } from "@/lib/api";
import { completeQuest, ensureDay, getState } from "@/lib/game";
import { istDay } from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const { reactionNote, decisionNote, tomorrowTarget } = b;
    const score = Math.round(Number(b.selfControlScore));
    if (![reactionNote, decisionNote, tomorrowTarget].every((t) => String(t ?? "").trim()) || !(score >= 1 && score <= 10))
      throw new Error("Fill all 3 prompts and a self-control score (1-10)");
    const { log } = await ensureDay(uid, istDay());
    await prisma.dailyLog.update({ where: { id: log.id }, data: { reactionNote, decisionNote, tomorrowTarget, selfControlScore: score } });
    const q = log.quests.find((x: { key: string | null; id: string }) => x.key === "log");
    const res = q ? await completeQuest(uid, q.id, { __reflection: true, usedTimer: Boolean(b.usedTimer) }) : { xp: 0, levelsGained: 0, level: 0, timed: true };
    return { ...res, state: await getState(uid) };
  });
};
