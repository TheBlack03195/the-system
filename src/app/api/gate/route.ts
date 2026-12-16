import { withUser } from "@/lib/api";
import { gateDetail, gateSummary } from "@/lib/gate/summary";

export const dynamic = "force-dynamic";

export const GET = () =>
  withUser(async (uid) => ({
    ...(await gateDetail(uid)),
    summary: await gateSummary(uid),
  }));
