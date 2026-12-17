"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import type { DailyReward } from "@/lib/rewards";
import RewardCard from "@/components/RewardCard";

interface L {
  date: string; xpEarned: number; penalized: boolean; isRestDay: boolean;
  dailyClearClaimed: boolean; rewardData: DailyReward | null;
  runDistanceKm: number | null; runDurationMins: number | null; runFatigue: number | null; stepCount: number | null;
  sleepHours: number | null; wakeTime: string | null;
  gymSplit: string | null; gymDurationMins: number | null; topLiftSummary: string | null;
  gateSubject: string | null; gateHours: number | null; pyqsSolved: number | null; focusRating: number | null;
  mealsChecked: number; waterLiters: number | null;
  reactionNote: string | null; decisionNote: string | null; tomorrowTarget: string | null; selfControlScore: number | null;
}

export default function Logs() {
  const [logs, setLogs] = useState<L[]>([]);
  const [q, setQ] = useState("");
  const [onlyReflect, setOnlyReflect] = useState(false);
  useEffect(() => { api("/api/logs").then(setLogs).catch(() => {}); }, []);

  const cells = useMemo(() => {
    const map = new Map(logs.map((l) => [l.date.slice(0, 10), l]));
    const now = new Date(Date.now() + 19_800_000);
    const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const days = Array.from({ length: 182 }, (_, i) => new Date(end - (181 - i) * 86_400_000));
    return [...Array(days[0].getUTCDay()).fill(null), ...days].map((d) => {
      if (!d) return { c: "bg-transparent", t: "" };
      const k = d.toISOString().slice(0, 10), l = map.get(k);
      const c = l?.penalized ? "bg-sys-red" : l?.isRestDay ? "bg-sky-500/70" : !l || l.xpEarned === 0 ? "bg-slate-800" : l.xpEarned >= 100 ? "bg-emerald-500" : "bg-yellow-400";
      return { c, t: `${k}: ${l?.xpEarned ?? 0} XP${l?.penalized ? " (penalty)" : l?.isRestDay ? " (rest day)" : ""}` };
    });
  }, [logs]);

  const rewards = logs.map((l) => l.rewardData).filter((r): r is DailyReward => Boolean(r));

  const entries = logs.filter((l) => {
    const hasReflect = !!(l.reactionNote || l.decisionNote || l.tomorrowTarget);
    const hasMetrics = !!(l.runDistanceKm || l.stepCount || l.gymDurationMins || l.gateHours || l.sleepHours || l.xpEarned > 0);
    if (onlyReflect && !hasReflect) return false;
    if (!hasReflect && !hasMetrics) return false;
    const text = `${l.reactionNote ?? ""} ${l.decisionNote ?? ""} ${l.tomorrowTarget ?? ""} ${l.gateSubject ?? ""} ${l.gymSplit ?? ""} ${l.topLiftSummary ?? ""}`;
    return text.toLowerCase().includes(q.toLowerCase());
  });

  return (
    <main className="p-4 max-w-4xl mx-auto space-y-4">
      <Link href="/dashboard" className="font-mono text-xs text-sys-cyan">← HUD</Link>
      <section className="sys-panel p-4 overflow-x-auto">
        <h2 className="font-mono text-sys-cyan text-sm mb-3">QUEST HISTORY</h2>
        <div className="grid grid-rows-7 grid-flow-col gap-1 w-max">{cells.map((c, i) => <div key={i} title={c.t} className={`w-3 h-3 rounded-sm ${c.c}`} />)}</div>
        <p className="text-[10px] mt-2 opacity-60"><span className="text-emerald-500">■</span> 100+ XP · <span className="text-yellow-400">■</span> partial · <span className="text-sky-400">■</span> rest · <span className="text-sys-red">■</span> penalty</p>
      </section>
      {rewards.length > 0 && (
        <section className="sys-panel p-4 space-y-3">
          <h2 className="font-mono text-sys-cyan text-sm">UNLOCKED DAILY REWARD CARDS ({rewards.length})</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {rewards.slice(0, 6).map((r, i) => <RewardCard key={`${r.date}-${i}`} reward={r} />)}
          </div>
        </section>
      )}
      <section className="sys-panel p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reflections, subjects, lifts…" className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm" />
          <button onClick={() => setOnlyReflect(!onlyReflect)} className={`font-mono text-xs px-3 rounded border ${onlyReflect ? "border-sys-cyan text-sys-cyan bg-sys-cyan/10" : "border-slate-700 opacity-75"}`}>
            {onlyReflect ? "Reflections Only" : "All Logs"}
          </button>
        </div>
        {entries.map((l) => (
          <article key={l.date} className="border border-slate-700 rounded p-3 text-sm space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-sys-cyan">
              <span>{l.date.slice(0, 10)} · +{l.xpEarned} XP{l.isRestDay ? " · REST" : ""}{l.penalized ? " · PENALTY" : ""}</span>
              {l.selfControlScore != null && <span>self-control {l.selfControlScore}/10</span>}
            </div>
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {(l.runDistanceKm != null || l.stepCount != null) && <span className="px-2 py-0.5 rounded border border-slate-700">Run {l.runDistanceKm ?? 0}km{l.stepCount ? ` · ${l.stepCount} steps` : ""}{l.runDurationMins ? `/${l.runDurationMins}m` : ""}{l.runFatigue ? ` · fat ${l.runFatigue}/5` : ""}</span>}
              {l.gymDurationMins != null && <span className="px-2 py-0.5 rounded border border-slate-700">Gym {l.gymDurationMins}m{l.gymSplit ? ` (${l.gymSplit})` : ""}{l.topLiftSummary ? ` · ${l.topLiftSummary}` : ""}</span>}
              {l.gateHours != null && <span className="px-2 py-0.5 rounded border border-sys-blue/50 text-sys-cyan">GATE {l.gateHours}h{l.gateSubject ? ` (${l.gateSubject})` : ""}{l.pyqsSolved ? ` · ${l.pyqsSolved} PYQs` : ""}{l.focusRating ? ` · focus ${l.focusRating}/5` : ""}</span>}
              {l.sleepHours != null && <span className="px-2 py-0.5 rounded border border-slate-700">Sleep {l.sleepHours}h{l.wakeTime ? ` (wake ${l.wakeTime})` : ""}</span>}
              {l.waterLiters != null && <span className="px-2 py-0.5 rounded border border-slate-700">Water {l.waterLiters}L</span>}
            </div>
            {l.reactionNote && <p><b>Reaction:</b> {l.reactionNote}</p>}
            {l.decisionNote && <p><b>Decision:</b> {l.decisionNote}</p>}
            {l.tomorrowTarget && <p><b>Next target:</b> {l.tomorrowTarget}</p>}
          </article>
        ))}
        {!entries.length && <p className="text-xs opacity-50">No entries.</p>}
      </section>
    </main>
  );
}
