"use client";
import { useEffect, useState } from "react";
import { Check, Pause, Play, Timer } from "lucide-react";
import type { QuestSubTask } from "@/lib/workouts";

export interface QuestData {
  id: string;
  key: string | null;
  title: string;
  description: string | null;
  category: string;
  linkedStat: string;
  xpReward: number;
  targetValue: string | null;
  subTasks: QuestSubTask[] | null;
  timed: boolean;
  isMandatory: boolean;
  isCompleted: boolean;
  createdByAi: boolean;
}

const FIELDS: Record<string, { k: string; label: string; type?: string }[]> = {
  run: [
    { k: "km", label: "Distance (km)", type: "number" },
    { k: "steps", label: "Steps (optional)", type: "number" },
    { k: "mins", label: "Duration (min)", type: "number" },
    { k: "fatigue", label: "Fatigue 1-5", type: "number" },
  ],
  gym: [
    { k: "split", label: "Split" },
    { k: "mins", label: "Duration (min)", type: "number" },
    { k: "topLift", label: "Top lift (kg x reps)" },
  ],
  pushups: [{ k: "reps", label: "Push-ups reps", type: "number" }],
  gate: [
    { k: "subject", label: "Subject" },
    { k: "hours", label: "Hours", type: "number" },
    { k: "pyqs", label: "PYQs solved", type: "number" },
    { k: "focus", label: "Focus 1-5", type: "number" },
  ],
  diet: [
    { k: "water", label: "Water (L)", type: "number" },
    { k: "junk", label: "Junk food? yes/no" },
  ],
};

function fmtTime(secs: number) {
  const m = String(Math.floor(secs / 60)).padStart(2, "0");
  const s = String(secs % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function minTargetSecs(q: QuestData): number {
  if (q.key === "gym") return Math.max(15, Number(q.targetValue) || 45) * 60;
  if (q.key === "run") return Math.max(10, Math.round((Number(q.targetValue) || 5) * 4)) * 60;
  if (q.key === "diet") return 180; // 3-min mindful meal check
  return 0;
}

export default function QuestRow({
  q,
  date,
  locked,
  syncedSteps,
  stepTarget,
  prefill,
  onDone,
  onSaveSubTasks,
  onReflect,
}: {
  q: QuestData;
  date: string;
  locked: boolean;
  syncedSteps?: number | null;
  stepTarget?: number;
  prefill?: Record<string, string>;
  onDone: (q: QuestData, input: Record<string, unknown>) => void;
  onSaveSubTasks: (q: QuestData, subs: QuestSubTask[]) => Promise<void>;
  onReflect: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, string>>(prefill ?? {});
  const [subs, setSubs] = useState<QuestSubTask[]>(Array.isArray(q.subTasks) ? q.subTasks : []);

  // Whole-quest timer (used by run, gym, diet)
  const timerKey = `sys_qt_${date}_${q.id}`;
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);

  // Per-subtask active timer id & elapsed map (used by gate divided blocks)
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [subElapsed, setSubElapsed] = useState<Record<string, number>>({});

  useEffect(() => {
    if (prefill) setV((prev) => ({ ...prev, ...prefill }));
  }, [prefill]);

  useEffect(() => {
    if (Array.isArray(q.subTasks)) setSubs(q.subTasks);
  }, [q.subTasks]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(timerKey);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.elapsed === "number") setElapsed(p.elapsed);
        if (p.subElapsed && typeof p.subElapsed === "object") setSubElapsed(p.subElapsed);
      }
    } catch {}
  }, [timerKey]);

  useEffect(() => {
    try {
      localStorage.setItem(timerKey, JSON.stringify({ elapsed, subElapsed }));
    } catch {}
  }, [timerKey, elapsed, subElapsed]);

  // Whole-quest timer tick
  useEffect(() => {
    if (!running || q.isCompleted) return;
    const id = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (q.key === "run" || q.key === "gym") {
          setV((cur) => ({ ...cur, mins: String(Math.max(1, Math.round(next / 60))) }));
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, q.isCompleted, q.key]);

  // Sub-task timer tick (GATE divided blocks -> auto-marks subtask done & auto-ticks quest when all done)
  useEffect(() => {
    if (!activeSubId || q.isCompleted || q.key !== "gate") return;
    const id = setInterval(() => {
      setSubElapsed((prev) => {
        const curSecs = (prev[activeSubId] ?? 0) + 1;
        const target = subs.find((st) => st.id === activeSubId);
        const goalSecs = Math.max(60, (Number(target?.targetMins) || 60) * 60);
        if (target && !target.done && curSecs >= goalSecs) {
          const updated = subs.map((st) => (st.id === activeSubId ? { ...st, done: true, timed: true } : st));
          setSubs(updated);
          setActiveSubId(null);
          void onSaveSubTasks(q, updated);
        }
        return { ...prev, [activeSubId]: curSecs };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeSubId, q, subs, onSaveSubTasks]);

  const targetSecs = minTargetSecs(q);
  const timerDone = targetSecs > 0 && elapsed >= targetSecs;
  const fields = q.key ? FIELDS[q.key] : undefined;
  const hasExpandable = Boolean(fields || subs.length > 0);
  const fullXp = q.xpReward;
  const manualXp = Math.max(1, Math.round(fullXp * 0.4));

  const clickRow = () => {
    if (q.isCompleted || locked) return;
    if (q.key === "log") return onReflect();
    hasExpandable ? setOpen(!open) : onDone(q, {});
  };

  async function toggleSubTask(id: string) {
    if (q.isCompleted || locked) return;
    const updated = subs.map((st) => (st.id === id ? { ...st, done: !st.done, timed: st.timed ?? false } : st));
    setSubs(updated);
    if (activeSubId === id) setActiveSubId(null);
    await onSaveSubTasks(q, updated);
  }

  function editGateMins(id: string, minsStr: string) {
    const mins = Math.max(1, Math.min(600, Math.round(Number(minsStr) || 1)));
    setSubs(subs.map((st) => (st.id === id ? { ...st, targetMins: mins } : st)));
  }

  function submitQuest(usedTimer: boolean) {
    setRunning(false);
    setActiveSubId(null);
    const payload: Record<string, unknown> = { ...v, usedTimer };
    if (q.key === "diet") {
      payload.meals = subs.filter((st) => st.done).length;
    }
    if (q.key === "gate" && !v.hours && subs.length > 0) {
      const mins = subs.reduce((a, st) => a + (Number(st.targetMins) || 0), 0);
      payload.hours = +(mins / 60).toFixed(2);
      if (!v.subject) payload.subject = subs.map((st) => st.title).join(" + ");
    }
    onDone(q, payload);
  }

  return (
    <li>
      <button
        onClick={clickRow}
        disabled={locked && !q.isCompleted}
        className={`w-full flex items-start justify-between gap-2 rounded border p-2.5 text-left text-sm transition ${q.isCompleted ? "border-sys-cyan/60 bg-sys-cyan/10" : "border-slate-700 hover:border-sys-cyan"} ${locked ? "opacity-40" : ""}`}
      >
        <span className="flex items-start gap-2">
          <span className={`mt-0.5 w-5 h-5 shrink-0 rounded border grid place-items-center ${q.isCompleted ? "bg-sys-cyan text-black" : "border-slate-600"}`}>
            {q.isCompleted && <Check size={12} />}
          </span>
          <span>
            <span className={q.isCompleted ? "line-through opacity-60" : ""}>
              {q.title}
              {q.createdByAi && <em className="ml-1 text-[10px] text-sys-blue">AI</em>}
            </span>
            {q.description && <span className="block text-[11px] opacity-65 mt-0.5 leading-snug">{q.description}</span>}
          </span>
        </span>
        <span className="shrink-0 text-right font-mono text-xs text-sys-cyan whitespace-nowrap">
          {q.category !== "PENALTY" && <>+{q.xpReward} {q.linkedStat}</>}
          {q.isCompleted && q.isMandatory && q.category !== "PENALTY" && (
            <span className={`block text-[9px] ${q.timed ? "text-emerald-400" : "text-amber-300"}`}>
              {q.timed ? "100% TIMED" : "40% TICK"}
            </span>
          )}
        </span>
      </button>

      {open && !q.isCompleted && (
        <div className="mt-1.5 p-2.5 rounded border border-sys-blue/40 space-y-2.5 bg-slate-950/60">
          {/* Quest-level timer for run / gym / diet */}
          {q.isMandatory && targetSecs > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-sys-cyan">
                <Timer size={13} />
                {fmtTime(elapsed)} / {fmtTime(targetSecs)}
                {timerDone && <span className="text-emerald-400 text-[10px]">READY (100%)</span>}
              </span>
              <button
                type="button"
                onClick={() => setRunning(!running)}
                className={`px-2.5 py-1 rounded border flex items-center gap-1 text-[11px] ${running ? "border-amber-400 text-amber-300" : "border-sys-cyan text-sys-cyan"}`}
              >
                {running ? <><Pause size={11} />Pause Timer</> : <><Play size={11} />Start Timer</>}
              </button>
            </div>
          )}

          {/* Synced phone step count readout for Run / Walk */}
          {q.key === "run" && (
            <div className="text-[11px] font-mono text-sys-cyan/90 flex justify-between">
              <span>Phone synced steps today: <b>{syncedSteps ?? 0}</b></span>
              <span>Goal: {stepTarget ?? 7000}</span>
            </div>
          )}

          {/* Divided subtasks: GATE plan blocks (with custom mins + timer), Gym exercises, or Diet 3 meals */}
          {subs.length > 0 && (
            <ul className="space-y-1.5">
              {subs.map((st) => {
                const subSecs = subElapsed[st.id] ?? 0;
                const isSubRunning = activeSubId === st.id;
                return (
                  <li key={st.id} className={`rounded border p-1.5 text-xs flex flex-wrap items-center justify-between gap-2 ${st.done ? "border-emerald-500/40 bg-emerald-500/5" : "border-slate-800"}`}>
                    <button type="button" onClick={() => toggleSubTask(st.id)} className="flex items-center gap-2 text-left flex-1 min-w-[140px]">
                      <span className={`w-4 h-4 shrink-0 rounded border grid place-items-center ${st.done ? "bg-emerald-400 text-black border-emerald-400" : "border-slate-600"}`}>
                        {st.done && <Check size={10} />}
                      </span>
                      <span>
                        <span className={st.done ? "line-through opacity-60" : "font-medium"}>{st.title}</span>
                        {st.detail && <span className="block text-[10px] opacity-65">{st.detail}</span>}
                      </span>
                    </button>

                    {q.key === "gate" && !st.done && (
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <input
                          type="number"
                          min={5}
                          max={600}
                          value={st.targetMins ?? 60}
                          onChange={(e) => editGateMins(st.id, e.target.value)}
                          onBlur={() => void onSaveSubTasks(q, subs)}
                          className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 text-center"
                          title="Minutes for this task"
                        />
                        <span className="opacity-60">m</span>
                        <span className="text-sys-cyan">{fmtTime(subSecs)}</span>
                        <button
                          type="button"
                          onClick={() => setActiveSubId(isSubRunning ? null : st.id)}
                          className={`px-2 py-0.5 rounded border ${isSubRunning ? "border-amber-400 text-amber-300" : "border-sys-cyan text-sys-cyan"}`}
                        >
                          {isSubRunning ? "Pause" : "Start"}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Extra fields */}
          {fields && (
            <div className="grid grid-cols-2 gap-2">
              {fields.map((f) => (
                <input
                  key={f.k}
                  type={f.type ?? "text"}
                  placeholder={f.label}
                  value={v[f.k] ?? ""}
                  onChange={(e) => setV({ ...v, [f.k]: e.target.value })}
                  className="bg-slate-900 border border-slate-700 rounded p-1.5 text-xs"
                />
              ))}
            </div>
          )}

          {/* Completion buttons: 100% timed vs 40% untimed */}
          {q.isMandatory ? (
            q.key === "gate" ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => submitQuest(subs.length > 0 && subs.every((st) => st.timed))}
                  disabled={!subs.every((st) => st.timed)}
                  className="bg-sys-cyan text-black rounded p-1.5 text-xs disabled:opacity-35"
                >
                  Timed Complete (+{fullXp} XP)
                </button>
                <button
                  type="button"
                  onClick={() => submitQuest(false)}
                  className="border border-amber-400/60 text-amber-300 rounded p-1.5 text-xs"
                >
                  Manual Tick (40% · +{manualXp} XP)
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => submitQuest(true)}
                  disabled={!timerDone}
                  className="bg-sys-cyan text-black rounded p-1.5 text-xs disabled:opacity-35"
                >
                  Timed Complete (+{fullXp} XP)
                </button>
                <button
                  type="button"
                  onClick={() => submitQuest(false)}
                  className="border border-amber-400/60 text-amber-300 rounded p-1.5 text-xs"
                >
                  Tick Only (40% · +{manualXp} XP)
                </button>
              </div>
            )
          ) : (
            <button type="button" onClick={() => submitQuest(true)} className="w-full bg-sys-cyan text-black rounded p-1.5 text-xs">
              Complete (+{q.xpReward} XP)
            </button>
          )}
        </div>
      )}
    </li>
  );
}
