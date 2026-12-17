"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Dumbbell, Plus, RotateCcw, Settings, ShieldAlert, Trash2, Utensils } from "lucide-react";
import { api } from "@/lib/client";
import type { DayWorkout } from "@/lib/workouts";

interface QuestRowItem {
  id: string;
  key: string | null;
  title: string;
  description: string | null;
  category: string;
  linkedStat: string;
  xpReward: number;
  isMandatory: boolean;
  isCompleted: boolean;
}

interface AdminState {
  today: string;
  tomorrow: string;
  difficulty: string;
  isRestDay: boolean;
  targets: Record<string, number>;
  workouts: DayWorkout[];
  hasCustomWorkouts: boolean;
  diet: { id: string; title: string; detail: string }[];
  hasCustomDiet: boolean;
  customPlan: Record<string, string>;
  schedule: { date: string; task: string }[];
  todayQuests: QuestRowItem[];
  tomorrowQuests: QuestRowItem[];
}

export default function AdminPage() {
  const [data, setData] = useState<AdminState | null>(null);
  const [tab, setTab] = useState<"config" | "quests" | "gym" | "diet">("config");
  const [toast, setToast] = useState<{ m: string; bad?: boolean } | null>(null);

  // Config state
  const [diff, setDiff] = useState("NORMAL");
  const [isRest, setIsRest] = useState(false);
  const [targets, setTargets] = useState<Record<string, string>>({});

  // Add quest state
  const [qDate, setQDate] = useState("");
  const [qTitle, setQTitle] = useState("");
  const [qDesc, setQDesc] = useState("");
  const [qCat, setQCat] = useState("GATE");
  const [qStat, setQStat] = useState("INT");
  const [qXp, setQXp] = useState("20");

  // Schedule override
  const [planEdits, setPlanEdits] = useState<Record<string, string>>({});

  // Workouts & Diet editor
  const [workouts, setWorkouts] = useState<DayWorkout[]>([]);
  const [selDay, setSelDay] = useState(1);
  const [diet, setDiet] = useState<{ id: string; title: string; detail: string }[]>([]);

  const flash = (m: string, bad = false) => { setToast({ m, bad }); setTimeout(() => setToast(null), 2600); };

  const sync = useCallback((d: AdminState) => {
    setData(d);
    setDiff(d.difficulty);
    setIsRest(d.isRestDay);
    setTargets(Object.fromEntries(Object.entries(d.targets).map(([k, v]) => [k, String(v)])));
    setQDate((prev) => prev || d.today);
    setPlanEdits(Object.fromEntries(d.schedule.map((s) => [s.date, s.task])));
    setWorkouts(d.workouts);
    setDiet(d.diet);
  }, []);

  useEffect(() => {
    api<AdminState>("/api/admin").then(sync).catch(() => {});
  }, [sync]);

  async function post(body: Record<string, unknown>, okMsg: string) {
    try {
      const next = await api<AdminState>("/api/admin", body);
      sync(next);
      flash(okMsg);
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  if (!data) return <main className="p-8 font-mono text-sys-cyan animate-pulse">[LOADING ADMIN CONTROLLER…]</main>;
  const dayWorkout = workouts[selDay] ?? workouts[1];

  const updateExercise = (exIdx: number, col: 0 | 1, val: string) => {
    const next = workouts.map((w, i) =>
      i !== selDay
        ? w
        : { ...w, exercises: w.exercises.map((pair, j) => (j === exIdx ? ([col === 0 ? val : pair[0], col === 1 ? val : pair[1]] as [string, string]) : pair)) }
    );
    setWorkouts(next);
  };

  const addExercise = () => {
    setWorkouts(workouts.map((w, i) => (i === selDay ? { ...w, exercises: [...w.exercises, ["New Exercise", "3 × 10"]] } : w)));
  };

  const removeExercise = (exIdx: number) => {
    setWorkouts(workouts.map((w, i) => (i === selDay ? { ...w, exercises: w.exercises.filter((_, j) => j !== exIdx) } : w)));
  };

  return (
    <main className="min-h-screen p-4 max-w-5xl mx-auto space-y-4 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-sys-cyan">
        <Link href="/dashboard">← HUD</Link>
        <div className="flex gap-4">
          <Link href="/gate">GATE</Link>
          <Link href="/physical">PHYSICAL</Link>
        </div>
      </div>

      <section className="sys-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] text-sys-cyan tracking-widest">MANUAL ADMIN CONTROLLER (ZERO AI NEEDED)</p>
            <h1 className="text-lg font-semibold">Full Override: Quests, GATE Plan, Gym & Diet</h1>
          </div>
          <span className="font-mono text-xs text-emerald-400 flex items-center gap-1">
            <ShieldAlert size={13} /> Works offline from Gemini limits
          </span>
        </div>
        <div className="flex flex-wrap gap-2 font-mono text-xs">
          <button onClick={() => setTab("config")} className={`px-3 py-1.5 rounded border ${tab === "config" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Settings size={12} className="inline mr-1" />TARGETS & MODE
          </button>
          <button onClick={() => setTab("quests")} className={`px-3 py-1.5 rounded border ${tab === "quests" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Calendar size={12} className="inline mr-1" />QUESTS & GATE PLAN
          </button>
          <button onClick={() => setTab("gym")} className={`px-3 py-1.5 rounded border ${tab === "gym" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Dumbbell size={12} className="inline mr-1" />GYM 7-DAY EDITOR
          </button>
          <button onClick={() => setTab("diet")} className={`px-3 py-1.5 rounded border ${tab === "diet" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Utensils size={12} className="inline mr-1" />DIET EDITOR
          </button>
        </div>
      </section>

      {tab === "config" && (
        <section className="sys-panel p-4 space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-mono text-xs text-sys-cyan block">DIFFICULTY MODE</label>
              <select value={diff} onChange={(e) => setDiff(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-xs">
                <option value="NORMAL">NORMAL (standard XP & volume)</option>
                <option value="HARDCORE">HARDCORE (+25% XP, +15 min gym)</option>
                <option value="RECOVERY">RECOVERY (30m light gym, -10% physical XP)</option>
              </select>
              <label className="flex items-center gap-2 text-xs pt-2">
                <input type="checkbox" checked={isRest} onChange={(e) => setIsRest(e.target.checked)} />
                <span>Mark today ({data.today}) as Rest / Exam Day</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ["run_km_target", "Run (km)"],
                ["step_target", "Steps / day"],
                ["gym_min_target", "Gym (min)"],
                ["gate_hours_target", "GATE (hrs)"],
                ["pushups_target", "Push-ups (0=off)"],
              ].map(([k, lbl]) => (
                <label key={k} className="space-y-1">
                  <span className="text-[10px] opacity-70">{lbl}</span>
                  <input type="number" value={targets[k] ?? ""} onChange={(e) => setTargets({ ...targets, [k]: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs" />
                </label>
              ))}
            </div>
          </div>
          <button
            onClick={() =>
              post(
                {
                  type: "save_config",
                  difficulty: diff,
                  isRestDay: isRest,
                  targets: Object.fromEntries(Object.entries(targets).map(([k, v]) => [k, Number(v) || 0])),
                },
                "TARGETS & MODE SAVED"
              )
            }
            className="bg-sys-cyan text-black rounded px-5 py-2 text-sm font-medium"
          >
            Save Configuration
          </button>
        </section>
      )}

      {tab === "quests" && (
        <div className="space-y-4">
          <section className="sys-panel p-4 space-y-3">
            <h2 className="font-mono text-xs text-sys-cyan">ADD MANUAL QUEST</h2>
            <div className="grid md:grid-cols-3 gap-2 text-xs">
              <input type="date" value={qDate} onChange={(e) => setQDate(e.target.value)} className="bg-slate-900 border border-slate-700 rounded p-2" />
              <input value={qTitle} onChange={(e) => setQTitle(e.target.value)} placeholder="Quest title (e.g. OS Deadlock PYQs)" className="md:col-span-2 bg-slate-900 border border-slate-700 rounded p-2" />
              <input value={qDesc} onChange={(e) => setQDesc(e.target.value)} placeholder="Description (what to do)" className="md:col-span-2 bg-slate-900 border border-slate-700 rounded p-2" />
              <div className="flex gap-1.5">
                <select value={qCat} onChange={(e) => setQCat(e.target.value)} className="flex-1 bg-slate-900 border border-slate-700 rounded p-2">
                  {["GATE", "GYM", "RUN", "DIET", "MINDSET", "CUSTOM"].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={qStat} onChange={(e) => setQStat(e.target.value)} className="w-20 bg-slate-900 border border-slate-700 rounded p-2">
                  {["INT", "STR", "END", "DIS", "AUR"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input type="number" min={10} max={30} value={qXp} onChange={(e) => setQXp(e.target.value)} className="w-16 bg-slate-900 border border-slate-700 rounded p-2" />
              </div>
            </div>
            <button
              onClick={() => {
                if (!qTitle.trim()) return flash("Enter quest title", true);
                void post({ type: "add_quest", date: qDate, title: qTitle, description: qDesc, category: qCat, linkedStat: qStat, xpReward: Number(qXp) || 20 }, "QUEST ADDED");
                setQTitle(""); setQDesc("");
              }}
              className="bg-sys-cyan text-black rounded px-4 py-1.5 text-xs font-medium"
            >
              <Plus size={12} className="inline mr-1" />Add Quest
            </button>
          </section>

          <div className="grid md:grid-cols-2 gap-4">
            {[
              { label: `TODAY (${data.today})`, list: data.todayQuests, moveTo: data.tomorrow },
              { label: `TOMORROW (${data.tomorrow})`, list: data.tomorrowQuests, moveTo: data.today },
            ].map((col) => (
              <section key={col.label} className="sys-panel p-4 space-y-2">
                <h3 className="font-mono text-xs text-sys-cyan">{col.label}</h3>
                <ul className="space-y-1.5 text-xs">
                  {col.list.map((q) => (
                    <li key={q.id} className="flex items-center justify-between gap-2 border border-slate-800 rounded p-2">
                      <span className={q.isCompleted ? "line-through opacity-55" : ""}>
                        {q.title} <span className="font-mono text-[10px] text-sys-cyan">+{q.xpReward}</span>
                      </span>
                      {q.category !== "PENALTY" && (
                        <div className="flex gap-1.5 shrink-0 font-mono text-[10px]">
                          {!q.isCompleted && (
                            <button
                              onClick={() => void post({ type: "reschedule_quest", questId: q.id, newDate: col.moveTo }, "QUEST MOVED")}
                              className="px-2 py-0.5 rounded border border-slate-700 hover:border-sys-cyan"
                            >
                              Move
                            </button>
                          )}
                          <button
                            onClick={() => void post({ type: "delete_quest", questId: q.id }, "QUEST DELETED")}
                            className="text-sys-red p-1"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <section className="sys-panel p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs text-sys-cyan">EDIT GATE SCHEDULE OVERRIDES (NEXT 14 DAYS)</h3>
              <button onClick={() => void post({ type: "save_plan", reset: true }, "GATE PLAN RESET TO DEFAULT")} className="font-mono text-[10px] border border-slate-700 rounded px-2 py-1 flex items-center gap-1">
                <RotateCcw size={11} />Reset All
              </button>
            </div>
            <p className="text-[11px] opacity-65">Use <code>+</code> to split subjects into separate timers inside GATE Deep Work (e.g. <code>OS PYQs + Engineering Math</code>).</p>
            <div className="space-y-1.5">
              {data.schedule.map((row) => (
                <div key={row.date} className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-sys-cyan w-24 shrink-0">{row.date}</span>
                  <input
                    value={planEdits[row.date] ?? ""}
                    onChange={(e) => setPlanEdits({ ...planEdits, [row.date]: e.target.value })}
                    className="flex-1 min-w-[200px] bg-slate-900 border border-slate-700 rounded p-1.5 text-xs"
                  />
                  <button
                    onClick={() => void post({ type: "save_plan", date: row.date, task: planEdits[row.date] ?? "" }, `SAVED ${row.date}`)}
                    className="bg-sys-blue/80 rounded px-3 py-1.5 font-mono text-[11px]"
                  >
                    Save
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "gym" && dayWorkout && (
        <section className="sys-panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {[1, 2, 3, 4, 5, 6, 0].map((idx) => (
                <button key={idx} onClick={() => setSelDay(idx)} className={`px-2.5 py-1 rounded border ${selDay === idx ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
                  {idx === 0 ? "Sun (Day 7)" : `Day ${idx}`}
                </button>
              ))}
            </div>
            {data.hasCustomWorkouts && (
              <button onClick={() => void post({ type: "save_workouts", reset: true }, "WORKOUTS RESET")} className="font-mono text-[10px] border border-slate-700 rounded px-2 py-1 flex items-center gap-1">
                <RotateCcw size={11} />Reset Defaults
              </button>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-2 text-xs">
            <input
              value={dayWorkout.dayName}
              onChange={(e) => setWorkouts(workouts.map((w, i) => (i === selDay ? { ...w, dayName: e.target.value } : w)))}
              placeholder="Day title"
              className="bg-slate-900 border border-slate-700 rounded p-2"
            />
            <input
              value={dayWorkout.split}
              onChange={(e) => setWorkouts(workouts.map((w, i) => (i === selDay ? { ...w, split: e.target.value } : w)))}
              placeholder="Split name"
              className="bg-slate-900 border border-slate-700 rounded p-2"
            />
          </div>

          <div className="space-y-1.5">
            {dayWorkout.exercises.map(([ex, sets], idx) => (
              <div key={idx} className="flex gap-2 text-xs">
                <input value={ex} onChange={(e) => updateExercise(idx, 0, e.target.value)} placeholder="Exercise" className="flex-1 bg-slate-900 border border-slate-700 rounded p-1.5" />
                <input value={sets} onChange={(e) => updateExercise(idx, 1, e.target.value)} placeholder="Sets × Reps" className="w-32 bg-slate-900 border border-slate-700 rounded p-1.5" />
                <button onClick={() => removeExercise(idx)} className="text-sys-red px-2"><Trash2 size={13} /></button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button onClick={addExercise} className="border border-sys-blue text-sys-cyan rounded px-3 py-1.5 text-xs font-mono">
              <Plus size={12} className="inline mr-1" />Add Exercise
            </button>
            <button onClick={() => void post({ type: "save_workouts", workouts }, "7-DAY GYM SCHEDULE SAVED")} className="bg-sys-cyan text-black rounded px-4 py-1.5 text-xs font-medium">
              Save 7-Day Workout
            </button>
          </div>
        </section>
      )}

      {tab === "diet" && (
        <section className="sys-panel p-4 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-mono text-xs text-sys-cyan">EDIT CLEAN DIET MEALS</h2>
            {data.hasCustomDiet && (
              <button onClick={() => void post({ type: "save_diet", reset: true }, "DIET RESET")} className="font-mono text-[10px] border border-slate-700 rounded px-2 py-1 flex items-center gap-1">
                <RotateCcw size={11} />Reset Defaults
              </button>
            )}
          </div>
          <div className="space-y-2">
            {diet.map((m, idx) => (
              <div key={m.id} className="flex flex-wrap gap-2 text-xs">
                <input
                  value={m.title}
                  onChange={(e) => setDiet(diet.map((x, j) => (j === idx ? { ...x, title: e.target.value } : x)))}
                  placeholder="Meal name"
                  className="w-40 bg-slate-900 border border-slate-700 rounded p-2"
                />
                <input
                  value={m.detail}
                  onChange={(e) => setDiet(diet.map((x, j) => (j === idx ? { ...x, detail: e.target.value } : x)))}
                  placeholder="Items (e.g. Roti + Rice + Dal + Egg)"
                  className="flex-1 min-w-[200px] bg-slate-900 border border-slate-700 rounded p-2"
                />
                {diet.length > 1 && (
                  <button onClick={() => setDiet(diet.filter((_, j) => j !== idx))} className="text-sys-red px-2"><Trash2 size={13} /></button>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setDiet([...diet, { id: `meal_${Date.now()}`, title: "Extra Meal", detail: "Clean protein + carbs" }])} className="border border-sys-blue text-sys-cyan rounded px-3 py-1.5 text-xs font-mono">
              <Plus size={12} className="inline mr-1" />Add Meal
            </button>
            <button onClick={() => void post({ type: "save_diet", diet }, "DIET PLAN SAVED")} className="bg-sys-cyan text-black rounded px-4 py-1.5 text-xs font-medium">
              Save Diet Plan
            </button>
          </div>
        </section>
      )}

      {toast && (
        <div className={`fixed top-4 left-1/2 -translate-x-1/2 sys-panel px-4 py-2 font-mono text-xs z-[60] ${toast.bad ? "text-sys-red penalty" : "text-sys-cyan"}`}>
          [{toast.m}]
        </div>
      )}
    </main>
  );
}
