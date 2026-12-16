import { withUser } from "@/lib/api";
import { completeQuest, getState } from "@/lib/game";
export const POST = async (req: Request) => {
  const { questId, input } = await req.json();
  return withUser(async (uid) => ({ ...(await completeQuest(uid, questId, input)), state: await getState(uid) }));
};
