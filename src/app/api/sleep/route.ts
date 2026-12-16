import { withUser } from "@/lib/api";
import { ensureDay, getState } from "@/lib/game";
import { istDay } from "@/lib/date";
import { prisma } from "@/lib/prisma";

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const sleepHours = b.sleepHours === "" || b.sleepHours == null ? null : Math.min(24, Math.max(0, Number(b.sleepHours)));
    if (sleepHours != null && isNaN(sleepHours)) throw new Error("Invalid sleep hours");
    const wakeTime = String(b.wakeTime ?? "").trim().slice(0, 10) || null;
    const { log } = await ensureDay(uid, istDay());
    await prisma.dailyLog.update({
      where: { id: log.id },
      data: {
        ...(sleepHours !== null ? { sleepHours } : {}),
        ...(wakeTime !== null ? { wakeTime } : {}),
      },
    });
    return { state: await getState(uid) };
  });
};
