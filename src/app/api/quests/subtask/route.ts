import { z } from "zod";
import { withUser } from "@/lib/api";
import { getState, updateQuestSubTasks } from "@/lib/game";

const SubTaskSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().min(1).max(160),
  detail: z.string().max(200).optional(),
  targetMins: z.number().min(1).max(600).optional(),
  done: z.boolean(),
  timed: z.boolean().optional(),
});

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const questId = String(b.questId ?? "");
    const subTasks = z.array(SubTaskSchema).max(30).parse(b.subTasks);
    const res = await updateQuestSubTasks(uid, questId, subTasks);
    return { ...res, state: await getState(uid) };
  });
};
