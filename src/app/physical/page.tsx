"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, Dumbbell, Footprints, Moon, Utensils } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/client";
import type { DayWorkout } from "@/lib/workouts";

interface HistoryPoint {
  date: string;
  day: string;
  km: number;
  steps: number;
  gymMins: number;
  sleep: number | null;
  fatigue: number | null;
  xp: number;
}

interface PhysicalData {
  date: string;
  dayOfWeek: number;
  difficulty: string;
  targets: Record<string, number>;
  today: {
    stepCount: number;
    sleepHours: number | null;
    wakeTime: string | null;
    runDistanceKm: number | null;
    gymDurationMins: number | null;
    gymSplit: string | null;
  };
  workouts: DayWorkout[];
  diet: { id: string; title: string; detail: string }[];
  history: HistoryPoint[];
  latestWeekly: {
    benchMaxKg: number | null;
    squatMaxKg: number | null;
    deadliftMaxKg: number | null;
    pullupsMax: number | null;
    best5kTimeMins: number | null;
  } | null;
}

export default function PhysicalPage() {
  const [data, setData] = useState<PhysicalData | null>(null);
  const [tab, setTab] = useState<"graphs" | "workouts" | "diet">("graphs");

  useEffect(() => {
    api<PhysicalData>("/api/physical").then(setData).catch(() => {});
  }, []);

  if (!data) return <main className="p-8 font-mono text-sys-cyan animate-pulse">[LOADING PHYSICAL COMMAND CENTER…]</main>;
  const todayWorkout = data.workouts[data.dayOfWeek] ?? data.workouts[1];
  const stepPct = Math.min(100, Math.round((data.today.stepCount / Math.max(1, data.targets.step_target || 7000)) * 100));
  const avgSleep = (() => {
    const vals = data.history.map((h) => h.sleep).filter((v): v is number => v != null);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : "-";
  })();
  const totalSteps30 = data.history.reduce((a, h) => a + h.steps, 0);
  const totalKm30 = data.history.reduce((a, h) => a + h.km, 0).toFixed(1);

  return (
    <main className="min-h-screen p-4 max-w-5xl mx-auto space-y-4 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-sys-cyan">
        <Link href="/dashboard">← HUD</Link>
        <div className="flex gap-4">
          <Link href="/stats">BOSS FIGHT PRs</Link>
          <Link href="/admin">ADMIN EDIT</Link>
        </div>
      </div>

      <section className="sys-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] text-sys-cyan tracking-widest">PHYSICAL ACTIVITY COMMAND CENTER · {data.difficulty}</p>
            <h1 className="text-lg font-semibold">{todayWorkout.dayName}</h1>
          </div>
          <div className="flex gap-4 font-mono text-xs">
            <div><span className="opacity-60 block text-[10px]">30D DISTANCE</span><span className="text-sys-cyan">{totalKm30} km</span></div>
            <div><span className="opacity-60 block text-[10px]">30D STEPS</span><span className="text-emerald-400">{totalSteps30.toLocaleString()}</span></div>
            <div><span className="opacity-60 block text-[10px]">AVG SLEEP</span><span>{avgSleep}h</span></div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs font-mono">
          <div className="border border-slate-800 rounded p-2">
            <span className="opacity-60 block text-[10px]"><Footprints size={10} className="inline mr-1" />STEPS TODAY</span>
            {data.today.stepCount} / {data.targets.step_target ?? 7000} ({stepPct}%)
          </div>
          <div className="border border-slate-800 rounded p-2">
            <span className="opacity-60 block text-[10px]"><Activity size={10} className="inline mr-1" />RUN TODAY</span>
            {data.today.runDistanceKm ?? 0} / {data.targets.run_km_target ?? 5} km
          </div>
          <div className="border border-slate-800 rounded p-2">
            <span className="opacity-60 block text-[10px]"><Dumbbell size={10} className="inline mr-1" />GYM TODAY</span>
            {data.today.gymDurationMins ?? 0} / {data.targets.gym_min_target ?? 45} min
          </div>
          <div className="border border-slate-800 rounded p-2">
            <span className="opacity-60 block text-[10px]"><Moon size={10} className="inline mr-1" />SLEEP</span>
            {data.today.sleepHours != null ? `${data.today.sleepHours}h` : "Not logged"}{data.today.wakeTime ? ` · ${data.today.wakeTime}` : ""}
          </div>
        </div>

        {data.latestWeekly && (
          <div className="flex flex-wrap gap-2 text-[11px] font-mono pt-1">
            {data.latestWeekly.benchMaxKg != null && <span className="px-2 py-0.5 rounded border border-slate-700">Bench: {data.latestWeekly.benchMaxKg}kg</span>}
            {data.latestWeekly.squatMaxKg != null && <span className="px-2 py-0.5 rounded border border-slate-700">Squat: {data.latestWeekly.squatMaxKg}kg</span>}
            {data.latestWeekly.deadliftMaxKg != null && <span className="px-2 py-0.5 rounded border border-slate-700">Deadlift: {data.latestWeekly.deadliftMaxKg}kg</span>}
            {data.latestWeekly.pullupsMax != null && <span className="px-2 py-0.5 rounded border border-slate-700">Pull-ups: {data.latestWeekly.pullupsMax}</span>}
          </div>
        )}

        <div className="flex gap-2 pt-1 font-mono text-xs">
          <button onClick={() => setTab("graphs")} className={`px-3 py-1.5 rounded border ${tab === "graphs" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Activity size={12} className="inline mr-1" />30D ANALYTICS
          </button>
          <button onClick={() => setTab("workouts")} className={`px-3 py-1.5 rounded border ${tab === "workouts" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Dumbbell size={12} className="inline mr-1" />6-DAY GYM SPLIT
          </button>
          <button onClick={() => setTab("diet")} className={`px-3 py-1.5 rounded border ${tab === "diet" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Utensils size={12} className="inline mr-1" />CLEAN DIET
          </button>
        </div>
      </section>

      {tab === "graphs" && (
        <div className="grid md:grid-cols-2 gap-4">
          <section className="sys-panel p-4">
            <h3 className="font-mono text-xs text-sys-cyan mb-2">DAILY STEPS (30D)</h3>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={data.history}>
                  <CartesianGrid stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55" }} />
                  <Bar dataKey="steps" name="Steps" fill="#00F0FF" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="sys-panel p-4">
            <h3 className="font-mono text-xs text-sys-cyan mb-2">RUN KM & GYM MINS (30D)</h3>
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={data.history}>
                  <CartesianGrid stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55" }} />
                  <Legend />
                  <Line dataKey="km" name="Run km" stroke="#00F0FF" dot={false} />
                  <Line dataKey="gymMins" name="Gym min" stroke="#10b981" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="sys-panel p-4">
            <h3 className="font-mono text-xs text-sys-cyan mb-2">SLEEP HRS & FATIGUE (30D)</h3>
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={data.history}>
                  <CartesianGrid stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55" }} />
                  <Legend />
                  <Line dataKey="sleep" name="Sleep hrs" stroke="#3B82F6" connectNulls />
                  <Line dataKey="fatigue" name="Fatigue 1-5" stroke="#EF4444" connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="sys-panel p-4">
            <h3 className="font-mono text-xs text-sys-cyan mb-2">DAILY XP OUTPUT (30D)</h3>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={data.history}>
                  <CartesianGrid stroke="#1e293b" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55" }} />
                  <Bar dataKey="xp" name="XP Earned" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {tab === "workouts" && (
        <section className="space-y-3">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="opacity-70">Today is highlighted. Customize any day in Admin Controller.</span>
            <Link href="/admin" className="text-sys-cyan hover:underline">Edit Schedule →</Link>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {[1, 2, 3, 4, 5, 6, 0].map((idx) => {
              const w = data.workouts[idx];
              const isToday = idx === data.dayOfWeek;
              return (
                <div key={idx} className={`sys-panel p-4 space-y-2 ${isToday ? "border-sys-cyan" : ""}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="font-mono text-xs text-sys-cyan">{w.dayName}</h3>
                    {isToday && <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-sys-cyan text-black">TODAY</span>}
                  </div>
                  <ul className="space-y-1 text-xs">
                    {w.exercises.map(([ex, sets], i) => (
                      <li key={i} className="flex justify-between border-b border-slate-800/80 py-1">
                        <span>{ex}</span>
                        <span className="font-mono text-sys-cyan/90">{sets}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === "diet" && (
        <section className="sys-panel p-4 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-mono text-xs text-sys-cyan">CLEAN DIET PROTOCOL</h2>
            <Link href="/admin" className="font-mono text-xs text-sys-cyan hover:underline">Edit Meals →</Link>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            {data.diet.map((m) => (
              <div key={m.id} className="border border-slate-800 rounded p-3 space-y-1">
                <p className="font-mono text-xs text-sys-cyan">{m.title}</p>
                <p className="text-xs opacity-85">{m.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
