import { withUser } from "@/lib/api";
import { logMockResult } from "@/lib/gate/actions";
import { gateDetail, gateSummary } from "@/lib/gate/summary";
import { prisma } from "@/lib/prisma";

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const res = await logMockResult(uid, b);
    return { ...res, ...(await gateDetail(uid)), summary: await gateSummary(uid) };
  });
};

export const DELETE = async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id");
  return withUser(async (uid) => {
    if (!id) throw new Error("Missing mock id");
    await prisma.mockResult.deleteMany({ where: { id, userId: uid } });
    return { ok: true, ...(await gateDetail(uid)), summary: await gateSummary(uid) };
  });
};
