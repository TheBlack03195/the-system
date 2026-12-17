"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, BookOpen, Copy, Flame, Footprints, Moon, Settings, Shield, Skull, Sun, Trophy, X } from "lucide-react";
import { Bar, BarChart, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { rankForLevel, xpNeeded, type Stat } from "@/lib/xp";
import { api } from "@/lib/client";
import type { QuestSubTask } from "@/lib/workouts";
import type { DailyReward } from "@/lib/rewards";
import SystemAI from "@/components/SystemAI";
import Reflection from "@/components/Reflection";
import FocusTimer from "@/components/FocusTimer";
import QuestRow, { type QuestData } from "@/components/QuestRow";
import RewardCard from "@/components/RewardCard";

interface GateSummary {
  examDate: string; daysLeft: number; phase: string; planToday: string | null;
  topics: { total: number; covered: number; mastered: number }; coveragePct: number; readinessPct: number;
  mockCount: number; lastMock: { name: string; score: number; maxScore: number } | null;
  weak: { key: string; label: string; score: number }[];
}
interface Advisory { id: string; title: string; reason: string; action: unknown }
interface State {
  date: string;
  isRestDay: boolean;
  restDaysThisWeek?: number;
  dailyClearClaimed?: boolean;
  rewardData?: DailyReward | null;
  stepCount?: number | null;
  sleepHours?: number | null;
  wakeTime?: string | null;
  todaySplit?: string;
  syncToken?: string | null;
  targets?: Record<string, number>;
  weekHistory?: { day: string; xp: number; rest: boolean; penalized: boolean }[];
  user: { name: string; level: number; currentXp: number; rank: string; streak: number; shields: number; inPenaltyMode: boolean; difficulty: string; stats: Record<Stat, number> };
  quests: QuestData[];
  gate: GateSummary;
  advisories?: Advisory[];
}

export default function Dashboard() {
  const [s, setS] = useState<State | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [toast, setToast] = useState<{ m: string; bad?: boolean } | null>(null);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [rewardModal, setRewardModal] = useState<DailyReward | null>(null);
  const [reflect, setReflect] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cfgDiff, setCfgDiff] = useState("NORMAL");
  const [cfgTargets, setCfgTargets] = useState<Record<string, string>>({});
  const [sleepHrs, setSleepHrs] = useState("");
  const [wakeTime, setWakeTime] = useState("");
  const [stepsInput, setStepsInput] = useState("");
  const [gatePrefill, setGatePrefill] = useState<{ subject: string; hours: string } | null>(null);

  const syncFromState = useCallback((st: State) => {
    setS(st);
    setLoadErr("");
    setCfgDiff(st.user.difficulty);
    if (st.targets) setCfgTargets(Object.fromEntries(Object.entries(st.targets).map(([k, v]) => [k, String(v)])));
    if (st.sleepHours != null) setSleepHrs(String(st.sleepHours));
    if (st.wakeTime) setWakeTime(st.wakeTime);
    if (st.stepCount != null) setStepsInput(String(st.stepCount));
  }, []);

  const load = useCallback(() => {
    setLoadErr("");
    return api<State>("/api/state").then(syncFromState).catch((e) => setLoadErr(e instanceof Error ? e.message : "Failed to load state"));
  }, [syncFromState]);
  useEffect(() => { load(); }, [load]);
  const flash = (m: string, bad = false) => { setToast({ m, bad }); setTimeout(() => setToast(null), 2600); };

  async function complete(q: QuestData, input: Record<string, unknown> = {}) {
    try {
      const r = await api<{ xp: number; levelsGained: number; level: number; timed?: boolean; dailyReward?: DailyReward | null; state: State }>("/api/quests/complete", { questId: q.id, input });
      syncFromState(r.state);
      const modeTag = q.isMandatory && q.category !== "PENALTY" ? (r.timed ? " · 100% TIMED" : " · 40% TICK") : "";
      flash(q.category === "PENALTY" ? "PENALTY CLEARED. SYSTEM UNLOCKED" : `SYSTEM NOTIFICATION: ${q.isMandatory ? "DAILY" : "SIDE"} QUEST COMPLETED +${r.xp} XP${modeTag}`);
      if (r.dailyReward) setRewardModal(r.dailyReward);
      if (r.levelsGained) setLevelUp(r.level);
    } catch (e) { flash((e as Error).message, true); }
  }

  async function saveSubTasks(q: QuestData, subTasks: QuestSubTask[]) {
    try {
      const r = await api<{ autoCompleted: boolean; xp: number; levelsGained: number; level: number; timed: boolean; dailyReward?: DailyReward | null; state: State }>("/api/quests/subtask", {
        questId: q.id,
        subTasks,
      });
      syncFromState(r.state);
      if (r.autoCompleted) {
        flash(`GATE DEEP WORK AUTO-COMPLETED +${r.xp} XP (${r.timed ? "100% TIMED" : "40% TICK"})`);
        if (r.dailyReward) setRewardModal(r.dailyReward);
        if (r.levelsGained) setLevelUp(r.level);
      }
    } catch (e) { flash((e as Error).message, true); }
  }

  async function toggleRest() {
    try {
      const r = await api<{ isRestDay: boolean; state: State }>("/api/rest", {});
      syncFromState(r.state);
      flash(r.isRestDay ? "REST DAY ACTIVATED: STREAK PROTECTED" : "REST DAY CLEARED");
    } catch (e) { flash((e as Error).message, true); }
  }
  async function saveSleep() {
    try {
      const r = await api<{ state: State }>("/api/sleep", { sleepHours: sleepHrs, wakeTime });
      syncFromState(r.state);
      flash("SLEEP & WAKE LOGGED");
    } catch (e) { flash((e as Error).message, true); }
  }
  async function saveSteps() {
    try {
      await api("/api/steps/sync", { steps: Number(stepsInput) || 0 });
      await load();
      flash(`STEPS SYNCED: ${Number(stepsInput) || 0}`);
    } catch (e) { flash((e as Error).message, true); }
  }
  async function saveSettings() {
    try {
      const numTargets = Object.fromEntries(
        Object.entries(cfgTargets).filter(([, v]) => v !== "" && !isNaN(Number(v))).map(([k, v]) => [k, Number(v)])
      );
      const r = await api<{ state: State }>("/api/targets", { difficulty: cfgDiff, targets: numTargets });
      syncFromState(r.state);
      setSettingsOpen(false);
      flash("SYSTEM PARAMETERS UPDATED");
    } catch (e) { flash((e as Error).message, true); }
  }
  async function applyAdvisory(adv: Advisory) {
    try {
      await api("/api/ai/apply", { actions: [adv.action] });
      await load();
      flash(`APPLIED: ${adv.title}`);
    } catch (e) { flash((e as Error).message, true); }
  }
  async function logout() { await api("/api/auth/logout", {}); location.href = "/login"; }

  if (!s) {
    return (
      <main className="p-8 max-w-lg mx-auto font-mono space-y-3">
        {loadErr ? (
          <div className="sys-panel penalty p-4 space-y-2 text-xs">
            <p className="text-sys-red">[SYSTEM ERROR]: {loadErr}</p>
            <div className="flex gap-2">
              <button onClick={() => void load()} className="bg-sys-cyan text-black rounded px-3 py-1">Retry</button>
              <button onClick={logout} className="border border-slate-700 rounded px-3 py-1">Back to Login</button>
            </div>
          </div>
        ) : (
          <p className="text-sys-cyan animate-pulse">[SYSTEM LOADING…]</p>
        )}
      </main>
    );
  }
  const { user, gate } = s, rank = rankForLevel(user.level), need = xpNeeded(user.level), pen = user.inPenaltyMode;
  const radar = (Object.keys(user.stats) as Stat[]).map((k) => ({ stat: k, value: user.stats[k] }));
  const daily = s.quests.filter((q) => q.isMandatory), bonus = s.quests.filter((q) => !q.isMandatory && q.category !== "PENALTY"), penalty = s.quests.filter((q) => q.category === "PENALTY");
  const visibleAdvisories = (s.advisories ?? []).filter((a) => !dismissed.includes(a.id));
  const mandatoryDone = daily.filter((q) => q.isCompleted).length;
  const istNow = new Date(Date.now() + 19_800_000);
  const istHour = istNow.getUTCHours(), istMin = istNow.getUTCMinutes();
  const minsToMidnight = (23 - istHour) * 60 + (59 - istMin);
  const showPenaltyWarn = !pen && !s.isRestDay && istHour >= 20 && mandatoryDone < 3;
  const panel = `sys-panel p-4 ${pen ? "penalty" : ""}`;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const hcWebhookUrl = s.syncToken ? `${origin}/api/steps/sync?token=${s.syncToken}` : "";
  const webhookUrl = s.syncToken ? `${origin}/api/steps/sync?token=${s.syncToken}&steps=8000` : "";

  return (
    <main className="min-h-screen p-4 max-w-5xl mx-auto space-y-4 pb-24">
      <header className={panel}>
        <div className="flex items-center justify-between">
          <div><p className="text-xs text-sys-cyan font-mono tracking-widest">PLAYER · {user.difficulty}</p><h1 className="text-xl font-semibold">{user.name}</h1></div>
          <div className="text-center"><span className="px-3 py-1 rounded border border-sys-cyan text-sys-cyan font-mono text-sm">{rank.rank}</span><p className="text-[10px] mt-1 opacity-60">{rank.title}</p></div>
          <div className="text-right font-mono">
            <p className="text-lg">LV. {String(user.level).padStart(2, "0")}</p>
            <p className="flex items-center gap-2 justify-end text-sm">
              <span className="flex items-center gap-0.5 text-orange-400" title="Streak"><Flame size={14} />{user.streak}</span>
              <span className="flex items-center gap-0.5 text-sys-cyan" title="Streak Shields (max 2)"><Shield size={13} />{user.shields}</span>
            </p>
          </div>
        </div>
        <div className="mt-3">
          <div className="h-3 rounded bg-slate-800 overflow-hidden"><motion.div className="h-full bg-gradient-to-r from-sys-blue to-sys-cyan" animate={{ width: `${Math.min(100, (user.currentXp / need) * 100)}%` }} /></div>
          <p className="text-right text-xs font-mono mt-1">{user.currentXp} / {need} XP</p>
        </div>
        <nav className="flex flex-wrap items-center gap-3 mt-2 text-xs font-mono text-sys-cyan">
          <Link href="/gate">GATE</Link>
          <Link href="/physical">PHYSICAL</Link>
          <Link href="/stats">BOSS FIGHT</Link>
          <Link href="/logs">ARCHIVE</Link>
          <Link href="/admin">ADMIN</Link>
          <button onClick={toggleRest} title={`Rest days used this week: ${s.restDaysThisWeek ?? 0}`}
            className={`flex items-center gap-1 px-2 py-0.5 rounded border ${s.isRestDay ? "border-amber-400 text-amber-300 bg-amber-400/10" : "border-slate-700 opacity-75 hover:opacity-100"}`}>
            <Sun size={11} />{s.isRestDay ? "REST: ON" : `REST (${s.restDaysThisWeek ?? 0}/wk)`}
          </button>
          <button onClick={() => setSettingsOpen(true)} className="flex items-center gap-1 px-2 py-0.5 rounded border border-slate-700 opacity-75 hover:opacity-100">
            <Settings size={11} />TARGETS & SYNC
          </button>
          <button onClick={logout} className="ml-auto opacity-60">LOGOUT</button>
        </nav>
      </header>

      {s.rewardData && (
        <section className="sys-panel border-emerald-400/60 p-3 flex items-center justify-between gap-2 text-xs font-mono">
          <span className="text-emerald-400 flex items-center gap-1.5">
            <Trophy size={14} /> 5/5 DAILY CLEAR UNLOCKED: {s.rewardData.title} ({s.rewardData.rarity})
          </span>
          <button onClick={() => setRewardModal(s.rewardData!)} className="bg-emerald-400 text-black rounded px-3 py-1">
            View Reward Card
          </button>
        </section>
      )}

      {s.isRestDay && (
        <section className="sys-panel border-amber-400/60 p-3 text-xs font-mono text-amber-300">
          [REST / EXAM DAY ACTIVE]: 23:59 penalty check is paused for today. Streak is safe.
        </section>
      )}

      {showPenaltyWarn && (
        <section className="sys-panel penalty p-3 flex items-center gap-2 text-xs font-mono text-sys-red">
          <AlertTriangle size={15} className="shrink-0" />
          PENALTY RISK: complete {3 - mandatoryDone} more mandatory quest(s) in {Math.floor(minsToMidnight / 60)}h {minsToMidnight % 60}m before 23:59 IST.
        </section>
      )}

      {pen && (
        <section className="sys-panel penalty p-4 space-y-2">
          <p className="flex items-center gap-2 font-mono text-sys-red text-sm animate-pulse"><Skull size={16} />PENALTY ALERT: complete ONE penalty quest to unlock today's quests.</p>
          {penalty.map((q) => (
            <QuestRow key={q.id} q={q} date={s.date} locked={false} onDone={complete} onSaveSubTasks={saveSubTasks} onReflect={() => {}} />
          ))}
        </section>
      )}

      <FocusTimer onSendToQuest={(subject, hours) => { setGatePrefill({ subject, hours }); flash(`TIMER READY: ${hours}h ${subject} → tap GATE Deep Work`); }} />

      <div className="grid md:grid-cols-2 gap-3">
        <section className="sys-panel p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-mono text-sys-cyan">
            <Footprints size={14} />
            <span>STEPS ({s.stepCount ?? 0}/{s.targets?.step_target ?? 7000})</span>
          </div>
          <div className="flex items-center gap-2">
            <input type="number" min={0} placeholder="Steps" value={stepsInput} onChange={(e) => setStepsInput(e.target.value)}
              className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs" />
            <button onClick={saveSteps} className="bg-sys-blue/80 rounded px-2.5 py-1 font-mono text-xs">Sync</button>
          </div>
        </section>

        <section className="sys-panel p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-mono text-sys-cyan">
            <Moon size={14} />
            <span>SLEEP & WAKE</span>
          </div>
          <div className="flex items-center gap-2">
            <input type="number" step="0.5" min={0} max={24} placeholder="Hrs (7.5)" value={sleepHrs} onChange={(e) => setSleepHrs(e.target.value)}
              className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs" />
            <input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs" />
            <button onClick={saveSleep} className="bg-sys-blue/80 rounded px-2.5 py-1 font-mono text-xs">Save</button>
          </div>
        </section>
      </div>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen size={15} className="text-sys-cyan" />
            <span className="font-mono text-xs text-sys-cyan">GATE 2027 · D-{gate.daysLeft}</span>
            {gate.phase && <span className="text-xs opacity-70">· {gate.phase}</span>}
          </div>
          <Link href="/gate" className="font-mono text-xs text-sys-cyan hover:underline">COMMAND CENTER →</Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2 text-xs font-mono">
          <div className="border border-slate-800 rounded p-2"><span className="opacity-60 block text-[10px]">COVERAGE</span>{gate.coveragePct}% ({gate.topics.covered}/{gate.topics.total})</div>
          <div className="border border-slate-800 rounded p-2"><span className="opacity-60 block text-[10px]">READINESS</span>{gate.readinessPct}%</div>
          <div className="border border-slate-800 rounded p-2"><span className="opacity-60 block text-[10px]">LAST MOCK</span>{gate.lastMock ? `${gate.lastMock.name}: ${gate.lastMock.score}/${gate.lastMock.maxScore}` : "None yet"}</div>
          <div className="border border-slate-800 rounded p-2"><span className="opacity-60 block text-[10px]">WEAKEST</span>{gate.weak[0] ? gate.weak[0].label : "No gaps logged"}</div>
        </div>
        {gate.planToday && <p className="mt-2 text-xs font-mono text-sys-cyan/90">TODAY'S PLAN: <span className="text-slate-100">{gate.planToday}</span></p>}
      </section>

      {visibleAdvisories.length > 0 && (
        <section className="space-y-2">
          {visibleAdvisories.map((adv) => (
            <div key={adv.id} className="sys-panel border-sys-blue/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-mono text-sys-cyan">{adv.title}</p>
                <p className="opacity-75">{adv.reason}</p>
              </div>
              <div className="flex gap-2 font-mono">
                <button onClick={() => applyAdvisory(adv)} className="bg-sys-cyan text-black rounded px-3 py-1">Apply</button>
                <button onClick={() => setDismissed([...dismissed, adv.id])} className="border border-slate-700 rounded px-2.5 py-1 opacity-70">Dismiss</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        <section className={panel}>
          <h2 className="font-mono text-xs text-sys-cyan mb-2">STATUS & 7D MOMENTUM</h2>
          <div className="h-44"><ResponsiveContainer><RadarChart data={radar}><PolarGrid stroke="#3B82F655" /><PolarAngleAxis dataKey="stat" tick={{ fill: "#00F0FF", fontSize: 11 }} /><Radar dataKey="value" stroke="#00F0FF" fill="#00F0FF" fillOpacity={0.3} /></RadarChart></ResponsiveContainer></div>
          <div className="grid grid-cols-5 text-center font-mono text-sm">{radar.map((r) => <div key={r.stat}><p className="text-[10px] opacity-60">{r.stat}</p>{r.value}</div>)}</div>
          {s.weekHistory && (
            <div className="mt-3 pt-2 border-t border-slate-800">
              <p className="font-mono text-[10px] opacity-60 mb-1">7-DAY XP OUTPUT</p>
              <div className="h-20">
                <ResponsiveContainer>
                  <BarChart data={s.weekHistory}>
                    <XAxis dataKey="day" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55", fontSize: "11px" }} />
                    <Bar dataKey="xp" fill="#00F0FF" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
        <section className={panel}>
          <h2 className="font-mono text-xs text-sys-cyan mb-2">DAILY QUESTS ({mandatoryDone}/5)</h2>
          <ul className="space-y-2">
            {daily.map((q) => (
              <QuestRow
                key={q.id}
                q={q}
                date={s.date}
                locked={pen}
                syncedSteps={s.stepCount}
                stepTarget={s.targets?.step_target}
                onDone={complete}
                onSaveSubTasks={saveSubTasks}
                onReflect={() => setReflect(true)}
                prefill={q.key === "gym" && s.todaySplit ? { split: s.todaySplit } : q.key === "gate" && gatePrefill ? gatePrefill : undefined}
              />
            ))}
          </ul>
        </section>
        <section className={panel}>
          <h2 className="font-mono text-xs text-sys-cyan mb-2">SIDE QUESTS (BONUS)</h2>
          <ul className="space-y-2">
            {bonus.map((q) => (
              <QuestRow key={q.id} q={q} date={s.date} locked={pen} onDone={complete} onSaveSubTasks={saveSubTasks} onReflect={() => {}} />
            ))}
          </ul>
          <button onClick={() => setReflect(true)} className="mt-4 w-full border border-sys-blue/60 rounded p-2 text-sm hover:bg-sys-blue/10">Open Night Reflection</button>
        </section>
      </div>

      <SystemAI onApplied={load} />
      {reflect && (
        <Reflection
          onClose={() => setReflect(false)}
          onDone={(r) => {
            syncFromState(r.state);
            setReflect(false);
            flash(`NIGHT LOG COMPLETE +${r.xp} XP${r.timed ? " · 100% TIMED" : " · 40% QUICK"}`);
            if (r.dailyReward) setRewardModal(r.dailyReward);
            if (r.levelsGained) setLevelUp(r.level);
          }}
        />
      )}

      {settingsOpen && (
        <div className="fixed inset-0 bg-black/70 grid place-items-center z-50 p-4">
          <div className="sys-panel p-5 w-full max-w-md space-y-3 max-h-[90vh] overflow-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-mono text-xs text-sys-cyan">TARGETS & PHONE STEP SYNC</h3>
              <button onClick={() => setSettingsOpen(false)}><X size={16} /></button>
            </div>
            <label className="block text-xs opacity-70">Difficulty Mode</label>
            <select value={cfgDiff} onChange={(e) => setCfgDiff(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-xs">
              <option value="NORMAL">NORMAL (standard)</option>
              <option value="HARDCORE">HARDCORE (+25% XP, +15m gym)</option>
              <option value="RECOVERY">RECOVERY (light gym 30m, -10% physical XP)</option>
            </select>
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
                  <input type="number" value={cfgTargets[k] ?? ""} onChange={(e) => setCfgTargets({ ...cfgTargets, [k]: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-xs" />
                </label>
              ))}
            </div>
            <button onClick={saveSettings} className="w-full bg-sys-cyan text-black rounded p-2 text-sm">Save Parameters</button>

            {hcWebhookUrl && (
              <div className="border-t border-slate-800 pt-3 space-y-2 text-[11px]">
                <p className="font-mono text-sys-cyan text-xs">AUTOMATIC PHONE STEP SYNC (FREE)</p>
                <p className="opacity-70">
                  <b>Android (Auto Health Connect):</b> Install free <b>HC Webhook</b>, enable <i>Steps</i>, and paste this POST URL:
                </p>
                <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded p-1.5 font-mono text-[10px] break-all">
                  <span className="flex-1">{hcWebhookUrl}</span>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText(hcWebhookUrl); flash("HC WEBHOOK URL COPIED"); }}
                    className="shrink-0 p-1 rounded border border-slate-700 text-sys-cyan"
                  >
                    <Copy size={12} />
                  </button>
                </div>
                <p className="opacity-65 text-[10px]">
                  <b>iPhone Shortcuts / MacroDroid GET:</b>{" "}
                  <span className="font-mono break-all">{webhookUrl}</span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {toast && <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className={`fixed top-4 left-1/2 -translate-x-1/2 sys-panel px-4 py-2 font-mono text-xs z-[60] ${toast.bad ? "text-sys-red penalty" : "text-sys-cyan"}`}>[{toast.m}]</motion.div>}
        {rewardModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/75 grid place-items-center z-[65] p-4" onClick={() => setRewardModal(null)}>
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
              <p className="font-mono text-center text-xs text-emerald-400">[5/5 DAILY CLEAR · MYSTERY REWARD DROPPED!]</p>
              <RewardCard reward={rewardModal} />
              <button onClick={() => setRewardModal(null)} className="w-full bg-sys-cyan text-black rounded p-2 text-xs font-mono">CLAIM & CLOSE</button>
            </motion.div>
          </motion.div>
        )}
        {levelUp && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70 grid place-items-center z-[60]" onClick={() => setLevelUp(null)}>
            <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }} className="sys-panel p-8 text-center"><p className="font-mono text-sys-cyan">[SYSTEM NOTIFICATION]</p><p className="text-2xl font-bold mt-2">LEVEL UP!</p><p className="font-mono mt-1">YOU HAVE REACHED LEVEL {levelUp}</p></motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
