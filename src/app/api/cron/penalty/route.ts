import { NextResponse } from "next/server";
import { runPenaltyCheck } from "@/lib/game";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json(await runPenaltyCheck());
}
