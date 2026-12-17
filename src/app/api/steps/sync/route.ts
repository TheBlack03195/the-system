import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDay } from "@/lib/game";
import { istDay, ymd } from "@/lib/date";
import { getUserId } from "@/lib/session";

interface StepRecord {
  count?: number;
  start_time?: string;
  end_time?: string;
}

function toIstDate(iso?: string): Date {
  const ms = iso ? Date.parse(iso) : NaN;
  const base = Number.isFinite(ms) ? ms : Date.now();
  const n = new Date(base + 19_800_000);
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
}

async function resolveUser(token: string | null) {
  if (token) {
    const u = await prisma.user.findUnique({ where: { syncToken: token }, select: { id: true } });
    if (u) return u.id;
  }
  return await getUserId();
}

async function handleScalar(userId: string, rawSteps: unknown) {
  const cleaned = typeof rawSteps === "string" ? rawSteps.replace(/,/g, "").trim() : rawSteps;
  const steps = Math.round(Number(cleaned));
  if (!Number.isFinite(steps) || steps < 0 || steps > 200_000) {
    return NextResponse.json({ error: "Invalid steps count" }, { status: 400 });
  }
  const today = istDay();
  const { log } = await ensureDay(userId, today);
  await prisma.dailyLog.update({ where: { id: log.id }, data: { stepCount: steps } });
  return NextResponse.json({ ok: true, date: ymd(today), stepCount: steps });
}

async function handleHcRecords(userId: string, records: StepRecord[]) {
  const byDay = new Map<string, { date: Date; count: number }>();
  for (const r of records) {
    const count = Math.round(Number(r.count));
    if (!Number.isFinite(count) || count <= 0) continue;
    const d = toIstDate(r.end_time ?? r.start_time);
    const k = ymd(d);
    const cur = byDay.get(k);
    byDay.set(k, { date: d, count: (cur?.count ?? 0) + count });
  }
  let latestSteps = 0;
  for (const { date, count } of byDay.values()) {
    const { log } = await ensureDay(userId, date);
    const updated = await prisma.dailyLog.update({
      where: { id: log.id },
      data: { stepCount: (log.stepCount ?? 0) + count },
    });
    latestSteps = updated.stepCount ?? count;
  }
  return NextResponse.json({ ok: true, daysUpdated: byDay.size, stepCount: latestSteps });
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const q = new URL(req.url).searchParams;
  const userId = await resolveUser(String(b.token ?? q.get("token") ?? "") || null);
  if (!userId) return NextResponse.json({ error: "Invalid sync token or unauthorized" }, { status: 401 });

  // HC Webhook (Health Connect) sends incremental array: { steps: [{ count, start_time, end_time }] }
  if (Array.isArray(b.steps)) {
    return handleHcRecords(userId, b.steps as StepRecord[]);
  }
  // Empty HC Webhook heartbeat (no new records in window) -> return 200 so it doesn't retry
  if (b.steps === undefined && q.get("steps") === null && b.timestamp) {
    return NextResponse.json({ ok: true, skipped: "no new step records" });
  }
  return handleScalar(userId, b.steps ?? q.get("steps"));
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const userId = await resolveUser(q.get("token"));
  if (!userId) return NextResponse.json({ error: "Invalid sync token or unauthorized" }, { status: 401 });
  return handleScalar(userId, q.get("steps"));
}
