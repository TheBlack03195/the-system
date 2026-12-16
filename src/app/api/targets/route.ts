import { z } from "zod";
import { withUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ensureDay, getState } from "@/lib/game";
import { istDay } from "@/lib/date";

const Schema = z.object({
  difficulty: z.enum(["NORMAL", "HARDCORE", "RECOVERY"]).optional(),
  targets: z.record(z.string().regex(/^[a-z_]{3,40}$/), z.number().min(0).max(1000)).optional(),
});

export const POST = async (req: Request) => {
  const body = await req.json();
  return withUser(async (uid) => {
    const parsed = Schema.parse(body);
    if (parsed.difficulty) {
      await prisma.user.update({ where: { id: uid }, data: { difficulty: parsed.difficulty } });
    }
    if (parsed.targets) {
      for (const [key, value] of Object.entries(parsed.targets)) {
        await prisma.customTarget.upsert({
          where: { userId_key: { userId: uid, key } },
          create: { userId: uid, key, value },
          update: { value },
        });
      }
    }
    await ensureDay(uid, istDay());
    return { state: await getState(uid) };
  });
};
