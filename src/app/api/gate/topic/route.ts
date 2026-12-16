import { withUser } from "@/lib/api";
import { markTopicStatus } from "@/lib/gate/actions";
import { gateDetail, gateSummary } from "@/lib/gate/summary";
import type { Status } from "@/lib/gate/syllabus";

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const res = await markTopicStatus(uid, String(b.topicKey ?? ""), b.status as Status);
    return { ...res, ...(await gateDetail(uid)), summary: await gateSummary(uid) };
  });
};
