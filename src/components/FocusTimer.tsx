"use client";
import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Send, Timer } from "lucide-react";
import { SUBJECTS } from "@/lib/gate/syllabus";

interface Props {
  onSendToQuest: (subject: string, hours: string) => void;
}

const KEY = "sys_focus_timer_v1";
const PRESETS = [25, 50, 90] as const;

export default function FocusTimer({ onSendToQuest }: Props) {
  const [mins, setMins] = useState<number>(50);
  const [remSecs, setRemSecs] = useState<number>(50 * 60);
  const [loggedSecs, setLoggedSecs] = useState<number>(0);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState<string>(SUBJECTS[0].short);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (typeof s.mins === "number") setMins(s.mins);
        if (typeof s.remSecs === "number") setRemSecs(s.remSecs);
        if (typeof s.loggedSecs === "number") setLoggedSecs(s.loggedSecs);
        if (typeof s.subject === "string") setSubject(s.subject);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ mins, remSecs, loggedSecs, subject }));
    } catch {}
  }, [mins, remSecs, loggedSecs, subject]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLoggedSecs((x) => x + 1);
      setRemSecs((r) => {
        if (r <= 1) {
          setRunning(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  function selectPreset(m: number) {
    setRunning(false);
    setMins(m);
    setRemSecs(m * 60);
  }

  function resetAll() {
    setRunning(false);
    setRemSecs(mins * 60);
    setLoggedSecs(0);
  }

  const mm = String(Math.floor(remSecs / 60)).padStart(2, "0");
  const ss = String(remSecs % 60).padStart(2, "0");
  const totalHrs = (loggedSecs / 3600).toFixed(2);

  return (
    <section className="sys-panel p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5">
        <Timer size={16} className="text-sys-cyan" />
        <div>
          <p className="font-mono text-[10px] text-sys-cyan">DEEP WORK TIMER</p>
          <p className="font-mono text-lg leading-none mt-0.5">
            {mm}:{ss}
            <span className="ml-2 text-[11px] opacity-65">({totalHrs}h logged)</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 font-mono">
        <select value={subject} onChange={(e) => setSubject(e.target.value)} className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs">
          {SUBJECTS.map((s) => <option key={s.key} value={s.short}>{s.short}</option>)}
        </select>
        {PRESETS.map((p) => (
          <button key={p} onClick={() => selectPreset(p)} className={`px-2 py-1 rounded border text-[10px] ${mins === p ? "border-sys-cyan text-sys-cyan bg-sys-cyan/10" : "border-slate-700 opacity-70"}`}>
            {p}m
          </button>
        ))}
        <button onClick={() => setRunning(!running)} className="px-2.5 py-1 rounded bg-sys-cyan text-black flex items-center gap-1">
          {running ? <><Pause size={12} />Pause</> : <><Play size={12} />Start</>}
        </button>
        <button onClick={resetAll} title="Reset session" className="p-1.5 rounded border border-slate-700 opacity-75 hover:opacity-100">
          <RotateCcw size={12} />
        </button>
        <button onClick={() => onSendToQuest(subject, totalHrs)} disabled={loggedSecs < 60}
          className="px-2.5 py-1 rounded border border-sys-blue text-sys-cyan flex items-center gap-1 disabled:opacity-35">
          <Send size={11} />To Quest
        </button>
      </div>
    </section>
  );
}
