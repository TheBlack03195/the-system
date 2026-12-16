"use client";
import { useEffect, useState } from "react";
import { Pause, Play, Timer } from "lucide-react";
import { api } from "@/lib/client";

const TARGET_SECS = 180; // 3-min reflection timer for 100% XP (40% if submitted early)

export default function Reflection({ onClose, onDone }: { onClose: () => void; onDone: (r: any) => void }) {
  const [f, setF] = useState({ reactionNote: "", selfControlScore: "5", decisionNote: "", tomorrowTarget: "" });
  const [err, setErr] = useState("");
  const [secs, setSecs] = useState(0);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const timedReady = secs >= TARGET_SECS;
  const submit = async () => {
    try { onDone(await api("/api/reflection", { ...f, usedTimer: timedReady })); }
    catch (e) { setErr((e as Error).message); }
  };

  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  const ta = "w-full bg-slate-900 border border-slate-700 rounded p-2 text-sm";

  return (
    <div className="fixed inset-0 bg-black/70 grid place-items-center z-50 p-4">
      <div className="sys-panel p-5 w-full max-w-lg space-y-3 max-h-[90vh] overflow-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-sys-cyan text-sm">NIGHT SYSTEM LOG</h3>
          <div className="flex items-center gap-2 font-mono text-xs">
            <Timer size={13} className="text-sys-cyan" />
            <span className={timedReady ? "text-emerald-400" : "text-sys-cyan"}>{mm}:{ss} / 03:00</span>
            <button type="button" onClick={() => setRunning(!running)} className="p-1 rounded border border-slate-700">
              {running ? <Pause size={11} /> : <Play size={11} />}
            </button>
          </div>
        </div>
        <label className="text-xs opacity-70">Where did I react emotionally, laugh nervously, or care too much about what others think?</label>
        <textarea className={ta} rows={2} value={f.reactionNote} onChange={set("reactionNote")} />
        <label className="text-xs opacity-70">Self-Control Score (1-10)</label>
        <input className={ta} type="number" min={1} max={10} value={f.selfControlScore} onChange={set("selfControlScore")} />
        <label className="text-xs opacity-70">One decision today, and how could I have thought deeper (first principles / long-term)?</label>
        <textarea className={ta} rows={2} value={f.decisionNote} onChange={set("decisionNote")} />
        <label className="text-xs opacity-70">Tomorrow's #1 non-negotiable goal</label>
        <textarea className={ta} rows={1} value={f.tomorrowTarget} onChange={set("tomorrowTarget")} />
        {err && <p className="text-sys-red text-xs font-mono">{err}</p>}
        <div className="flex gap-2">
          <button onClick={submit} className={`flex-1 rounded p-2 text-sm ${timedReady ? "bg-sys-cyan text-black" : "bg-amber-400/90 text-black"}`}>
            {timedReady ? "Submit (100% · +20 XP)" : "Quick Submit (40% · +8 XP)"}
          </button>
          <button onClick={onClose} className="flex-1 border border-slate-600 rounded p-2 text-sm">Close</button>
        </div>
      </div>
    </div>
  );
}
