import { withUser } from "@/lib/api";
import { ensureDay, getState } from "@/lib/game";
import { istDay } from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const POST = async (req: Request) => {
  const b = await req.json().catch(() => ({}));
  return withUser(async (uid) => {
    const { log } = await ensureDay(uid, istDay());
    const next = typeof b.isRestDay === "boolean" ? b.isRestDay : !log.isRestDay;
    await prisma.dailyLog.update({ where: { id: log.id }, data: { isRestDay: next } });
    return { isRestDay: next, state: await getState(uid) };
  });
};
