"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/client";

const FORM: [string, string][] = [
  ["bodyWeightKg", "Body weight (kg)"], ["waistInches", "Waist (in)"], ["neckIn", "Neck (in)"], ["chestIn", "Chest (in)"], ["armIn", "Arm (in)"], ["bodyFatCheck", "Face/Body-fat check 1-10"],
  ["benchMaxKg", "Max bench (kg)"], ["squatMaxKg", "Max squat (kg)"], ["deadliftMaxKg", "Max deadlift (kg)"], ["pullupsMax", "Max pull-ups"], ["best5k", "Best 5 km (mm:ss)"],
  ["weeklyGateHours", "Weekly study hrs"], ["totalPyqs", "Total PYQs"], ["mockScorePct", "Mock score %"], ["mockAccuracyPct", "Accuracy %"],
  ["calmnessScore", "Calmness 1-10"], ["confidenceScore", "Confidence 1-10"], ["communicationScore", "Communication 1-10"], ["postureScore", "Posture 1-10"], ["groomingScore", "Grooming 1-10"],
];
const CHARTS: { title: string; lines: [string, string, string][] }[] = [
  { title: "Body: weight & waist", lines: [["bodyWeightKg", "Weight kg", "#00F0FF"], ["waistInches", "Waist in", "#3B82F6"]] },
  { title: "5 km pace (min/km)", lines: [["pace", "Pace", "#00F0FF"]] },
  { title: "Strength PRs (kg / reps)", lines: [["benchMaxKg", "Bench kg", "#00F0FF"], ["squatMaxKg", "Squat kg", "#3B82F6"], ["deadliftMaxKg", "Deadlift kg", "#f59e0b"], ["pullupsMax", "Pull-ups", "#10b981"]] },
  { title: "GATE: hours & mock accuracy", lines: [["weeklyGateHours", "Hours", "#00F0FF"], ["mockAccuracyPct", "Accuracy %", "#EF4444"]] },
  { title: "Aura scores", lines: [["calmnessScore", "Calm", "#00F0FF"], ["confidenceScore", "Confidence", "#3B82F6"], ["postureScore", "Posture", "#a78bfa"]] },
];

function fmt5k(mins: number | null | undefined) {
  if (!mins || mins <= 0) return "";
  const m = Math.floor(mins), s = Math.round((mins - m) * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function Stats() {
  const [rows, setRows] = useState<any[]>([]);
  const [f, setF] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const load = () =>
    api<any[]>("/api/weekly")
      .then((r) => {
        setRows(r.map((x) => ({ ...x, week: x.weekStartDate.slice(5, 10), pace: x.best5kTimeMins ? +(x.best5kTimeMins / 5).toFixed(2) : null })));
        const n = new Date(Date.now() + 19_800_000);
        const ws = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() - n.getUTCDay())).toISOString().slice(0, 10);
        const cur = r.find((x) => x.weekStartDate.slice(0, 10) === ws);
        if (cur) {
          const pre: Record<string, string> = {};
          for (const [k] of FORM) {
            if (k === "best5k") pre[k] = fmt5k(cur.best5kTimeMins);
            else if (cur[k] != null) pre[k] = String(cur[k]);
          }
          setF((prev) => (Object.keys(prev).length ? prev : pre));
        }
      })
      .catch(() => {});
  useEffect(() => { load(); }, []);
  const save = async () => {
    try {
      const r = await api<{ prs?: string[]; xp?: number; levelsGained?: number; level?: number }>("/api/weekly", f);
      setMsg(r.prs?.length ? `NEW PR! ${r.prs.join(", ")} (+${r.xp} XP${r.levelsGained ? ` · LV.${r.level}` : ""})` : "BOSS FIGHT LOGGED");
      load();
    } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <main className="p-4 max-w-5xl mx-auto space-y-4">
      <Link href="/dashboard" className="font-mono text-xs text-sys-cyan">← HUD</Link>
      <section className="sys-panel p-4">
        <h2 className="font-mono text-sys-cyan text-sm mb-3">WEEKLY BOSS FIGHT (this week, partial updates preserve saved fields)</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {FORM.map(([k, l]) => <input key={k} placeholder={l} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="bg-slate-900 border border-slate-700 rounded p-1.5 text-xs" />)}
        </div>
        <button onClick={save} className="mt-3 bg-sys-cyan text-black rounded px-4 py-2 text-sm">Submit</button>
        {msg && <span className="ml-3 font-mono text-xs text-sys-cyan">{msg}</span>}
      </section>
      <div className="grid md:grid-cols-2 gap-4">
        {CHARTS.map((c) => (
          <section key={c.title} className="sys-panel p-4">
            <h3 className="font-mono text-xs text-sys-cyan mb-2">{c.title}</h3>
            <div className="h-56"><ResponsiveContainer><LineChart data={rows}><CartesianGrid stroke="#1e293b" /><XAxis dataKey="week" stroke="#64748b" fontSize={11} /><YAxis stroke="#64748b" fontSize={11} /><Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55" }} /><Legend />
              {c.lines.map(([k, n, col]) => <Line key={k} dataKey={k} name={n} stroke={col} dot connectNulls />)}</LineChart></ResponsiveContainer></div>
          </section>
        ))}
      </div>
    </main>
  );
}
