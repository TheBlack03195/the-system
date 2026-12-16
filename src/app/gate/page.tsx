"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BookOpen, Calendar, CheckCircle2, Flame, Plus, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/client";
import { mockNumber } from "@/lib/gate/plan";
import { MISTAKE_TYPES, STATUSES, SUBJECTS, type MistakeType, type Status } from "@/lib/gate/syllabus";

interface SubjectStat { key: string; covered: number; total: number; readinessPct: number }
interface WeakTopic { key: string; label: string; subjectKey: string; score: number; byType: Record<string, number> }
interface MockRow { id: string; date: string; name: string; score: number; maxScore: number; timeMins: number | null; subjectMarks: Record<string, number> | null; mistakeCount: number; byType: Record<string, number> }
interface Summary {
  today: string; examDate: string; daysLeft: number; phase: string; planToday: string | null; planTomorrow: string | null;
  topics: { total: number; covered: number; mastered: number }; coveragePct: number; readinessPct: number; mockCount: number;
}
interface ErrorNoteRow { id: string; mockName: string; date: string; subjectKey: string; label: string; type: string; count: number; note: string }
interface GateData {
  progress: Record<string, Status>;
  subjects: SubjectStat[];
  weak: WeakTopic[];
  errorNotebook?: ErrorNoteRow[];
  mocks: MockRow[];
  plan: { date: string; task: string }[];
  summary: Summary;
}
interface MistakeDraft { subjectKey: string; topicKey: string; type: MistakeType; count: number; note: string }

const STATUS_STYLE: Record<Status, string> = {
  NEW: "border-slate-700 text-slate-400",
  NOTES: "border-sys-blue text-sys-blue bg-sys-blue/10",
  REV1: "border-yellow-400 text-yellow-300 bg-yellow-400/10",
  REV2: "border-orange-400 text-orange-300 bg-orange-400/10",
  MASTERED: "border-emerald-400 text-emerald-300 bg-emerald-400/15",
};

export default function GatePage() {
  const [data, setData] = useState<GateData | null>(null);
  const [tab, setTab] = useState<"syllabus" | "mocks" | "schedule">("syllabus");
  const [subjFilter, setSubjFilter] = useState<string>("all");
  const [noteFilter, setNoteFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<{ m: string; bad?: boolean } | null>(null);

  // Mock form state
  const [mockName, setMockName] = useState("");
  const [score, setScore] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [timeMins, setTimeMins] = useState("180");
  const [showSubjMarks, setShowSubjMarks] = useState(false);
  const [subjMarks, setSubjMarks] = useState<Record<string, string>>({});
  const [mistakes, setMistakes] = useState<MistakeDraft[]>([]);
  const [draft, setDraft] = useState<MistakeDraft>({ subjectKey: "os", topicKey: "", type: "CONCEPT", count: 1, note: "" });

  const flash = (m: string, bad = false) => { setToast({ m, bad }); setTimeout(() => setToast(null), 2800); };

  const applyData = useCallback((d: GateData) => {
    setData(d);
    const n = mockNumber(d.summary.planToday);
    setMockName((prev) => prev || (n ? `Mock ${n}` : `Mock ${d.summary.mockCount + 1}`));
  }, []);

  useEffect(() => { api<GateData>("/api/gate").then(applyData).catch(() => {}); }, [applyData]);

  async function setTopicStatus(topicKey: string, status: Status) {
    try {
      const r = await api<GateData & { xp: number; scheduledFor: string | null }>("/api/gate/topic", { topicKey, status });
      applyData(r);
      flash(`TOPIC UPDATED → ${status}${r.xp ? ` (+${r.xp} XP)` : ""}${r.scheduledFor ? ` · Rev set ${r.scheduledFor}` : ""}`);
    } catch (e) { flash((e as Error).message, true); }
  }

  function addMistake() {
    setMistakes([...mistakes, draft]);
    setDraft({ ...draft, topicKey: "", count: 1, note: "" });
  }

  async function submitMock() {
    if (!score.trim()) return flash("Enter mock score", true);
    const parsedMarks = Object.fromEntries(
      Object.entries(subjMarks).filter(([, v]) => v.trim() !== "" && !isNaN(Number(v))).map(([k, v]) => [k, Number(v)])
    );
    try {
      const r = await api<GateData & { xp: number; weakQuest: string | null }>("/api/gate/mock", {
        name: mockName.trim() || `Mock ${(data?.summary.mockCount ?? 0) + 1}`,
        score: Number(score),
        maxScore: Number(maxScore) || 100,
        timeMins: Number(timeMins) || undefined,
        subjectMarks: Object.keys(parsedMarks).length ? parsedMarks : undefined,
        mistakes: mistakes.map((m) => ({ ...m, topicKey: m.topicKey || undefined, note: m.note.trim() || undefined })),
      });
      applyData(r);
      setScore("");
      setSubjMarks({});
      setMistakes([]);
      setMockName(`Mock ${r.summary.mockCount + 1}`);
      flash(`MOCK LOGGED +${r.xp} XP${r.weakQuest ? " · Tomorrow weak-topic quest queued" : ""}`);
    } catch (e) { flash((e as Error).message, true); }
  }

  async function removeMock(id: string) {
    const res = await fetch(`/api/gate/mock?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.status === 401) { location.href = "/login"; return; }
    const j = await res.json();
    if (!res.ok) return flash(j.error || "Failed to delete mock", true);
    applyData(j);
    flash("MOCK REMOVED");
  }

  if (!data) return <main className="p-8 font-mono text-sys-cyan animate-pulse">[LOADING GATE COMMAND CENTER…]</main>;
  const { summary, subjects, progress, weak, mocks, plan } = data;
  const errorNotebook = (data.errorNotebook ?? []).filter((e) => noteFilter === "all" || e.subjectKey === noteFilter);
  const subjAvg = SUBJECTS.map((s) => {
    const vals = mocks.map((m) => m.subjectMarks?.[s.key]).filter((v): v is number => typeof v === "number");
    return vals.length ? { short: s.short, avg: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1), n: vals.length } : null;
  }).filter((x): x is { short: string; avg: number; n: number } => x !== null);
  const subjMap = new Map(subjects.map((s) => [s.key, s]));
  const draftSubject = SUBJECTS.find((s) => s.key === draft.subjectKey);
  const chartData = [...mocks].reverse().map((m) => ({
    name: m.name,
    pct: Math.round((m.score / Math.max(1, m.maxScore)) * 100),
  }));

  const visibleSubjects = SUBJECTS
    .filter((s) => subjFilter === "all" || s.key === subjFilter)
    .map((s) => ({
      ...s,
      topics: s.topics.filter((t) => !query.trim() || t.name.toLowerCase().includes(query.toLowerCase()) || s.name.toLowerCase().includes(query.toLowerCase())),
    }))
    .filter((s) => s.topics.length > 0);

  return (
    <main className="min-h-screen p-4 max-w-5xl mx-auto space-y-4 pb-16">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="font-mono text-xs text-sys-cyan">← HUD</Link>
        <span className="font-mono text-xs text-sys-cyan">D-{summary.daysLeft} · {summary.examDate}</span>
      </div>

      <section className="sys-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] text-sys-cyan tracking-widest">GATE CS COMMAND CENTER</p>
            <h1 className="text-lg font-semibold">{summary.phase || "GATE 2027 Sprint"}</h1>
          </div>
          <div className="flex gap-4 font-mono text-xs">
            <div><span className="opacity-60 block text-[10px]">COVERAGE</span><span className="text-sys-cyan">{summary.coveragePct}%</span> ({summary.topics.covered}/{summary.topics.total})</div>
            <div><span className="opacity-60 block text-[10px]">READINESS</span><span className="text-emerald-400">{summary.readinessPct}%</span></div>
            <div><span className="opacity-60 block text-[10px]">MOCKS</span><span>{summary.mockCount}</span></div>
          </div>
        </div>
        {(summary.planToday || summary.planTomorrow) && (
          <div className="grid md:grid-cols-2 gap-2 text-xs font-mono">
            {summary.planToday && <div className="border border-sys-cyan/40 rounded p-2"><span className="text-sys-cyan">TODAY:</span> {summary.planToday}</div>}
            {summary.planTomorrow && <div className="border border-slate-700 rounded p-2"><span className="opacity-60">TOMORROW:</span> {summary.planTomorrow}</div>}
          </div>
        )}
        <div className="flex gap-2 pt-1 font-mono text-xs">
          <button onClick={() => setTab("syllabus")} className={`px-3 py-1.5 rounded border ${tab === "syllabus" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <BookOpen size={12} className="inline mr-1" />SYLLABUS MAP
          </button>
          <button onClick={() => setTab("mocks")} className={`px-3 py-1.5 rounded border ${tab === "mocks" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Flame size={12} className="inline mr-1" />MOCK ANALYZER
          </button>
          <button onClick={() => setTab("schedule")} className={`px-3 py-1.5 rounded border ${tab === "schedule" ? "border-sys-cyan bg-sys-cyan/15 text-sys-cyan" : "border-slate-700 opacity-70"}`}>
            <Calendar size={12} className="inline mr-1" />SCHEDULE
          </button>
        </div>
      </section>

      {tab === "syllabus" && (
        <section className="space-y-4">
          <div className="sys-panel p-3 space-y-2">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search topics across 12 subjects…" className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-xs" />
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              <button onClick={() => setSubjFilter("all")} className={`px-2 py-1 rounded border ${subjFilter === "all" ? "border-sys-cyan text-sys-cyan bg-sys-cyan/10" : "border-slate-700 opacity-70"}`}>ALL</button>
              {SUBJECTS.map((s) => {
                const st = subjMap.get(s.key);
                return (
                  <button key={s.key} onClick={() => setSubjFilter(s.key)} className={`px-2 py-1 rounded border ${subjFilter === s.key ? "border-sys-cyan text-sys-cyan bg-sys-cyan/10" : "border-slate-700 opacity-70"}`}>
                    {s.short} {st ? `${st.readinessPct}%` : ""}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            {visibleSubjects.map((s) => {
              const st = subjMap.get(s.key);
              return (
                <div key={s.key} className="sys-panel p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="font-mono text-xs text-sys-cyan">{s.short} · {s.name}</h2>
                    {st && <span className="font-mono text-[11px] opacity-75">{st.covered}/{st.total} covered · {st.readinessPct}% ready</span>}
                  </div>
                  <ul className="space-y-1.5">
                    {s.topics.map((t) => {
                      const cur = progress[t.key] ?? "NEW";
                      return (
                        <li key={t.key} className="flex flex-wrap items-center justify-between gap-2 border border-slate-800 rounded p-2 text-xs">
                          <span className="flex items-center gap-1.5">
                            {cur === "MASTERED" && <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />}
                            <span>{t.name}</span>
                          </span>
                          <div className="flex gap-1 font-mono text-[10px]">
                            {STATUSES.map((stOpt) => (
                              <button key={stOpt} onClick={() => setTopicStatus(t.key, stOpt)}
                                className={`px-2 py-0.5 rounded border transition ${cur === stOpt ? STATUS_STYLE[stOpt] : "border-slate-800 opacity-45 hover:opacity-90"}`}>
                                {stOpt}
                              </button>
                            ))}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === "mocks" && (
        <section className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="sys-panel p-4 space-y-3">
              <h2 className="font-mono text-xs text-sys-cyan">LOG MOCK TEST</h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input value={mockName} onChange={(e) => setMockName(e.target.value)} placeholder="Mock name (e.g. Mock 1)" className="col-span-2 bg-slate-900 border border-slate-700 rounded p-2" />
                <input type="number" step="0.5" value={score} onChange={(e) => setScore(e.target.value)} placeholder="Score" className="bg-slate-900 border border-slate-700 rounded p-2" />
                <input type="number" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} placeholder="Max (100)" className="bg-slate-900 border border-slate-700 rounded p-2" />
                <input type="number" value={timeMins} onChange={(e) => setTimeMins(e.target.value)} placeholder="Time (mins)" className="col-span-2 bg-slate-900 border border-slate-700 rounded p-2" />
              </div>

              <div>
                <button type="button" onClick={() => setShowSubjMarks(!showSubjMarks)} className="font-mono text-[10px] text-sys-cyan opacity-80 hover:opacity-100">
                  {showSubjMarks ? "▾ Hide" : "▸ Optional:"} Subject-wise Marks (12 subjects)
                </button>
                {showSubjMarks && (
                  <div className="grid grid-cols-3 gap-1.5 mt-2 text-xs">
                    {SUBJECTS.map((s) => (
                      <input key={s.key} type="number" step="0.5" placeholder={s.short} value={subjMarks[s.key] ?? ""}
                        onChange={(e) => setSubjMarks({ ...subjMarks, [s.key]: e.target.value })}
                        className="bg-slate-900 border border-slate-700 rounded p-1.5 text-xs" />
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-800 pt-2 space-y-2">
                <p className="font-mono text-[10px] opacity-70">MISTAKE BREAKDOWN (feeds weak-topic heatmap & error notebook)</p>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <select value={draft.subjectKey} onChange={(e) => setDraft({ ...draft, subjectKey: e.target.value, topicKey: "" })} className="bg-slate-900 border border-slate-700 rounded p-1.5">
                    {SUBJECTS.map((s) => <option key={s.key} value={s.key}>{s.short} - {s.name}</option>)}
                  </select>
                  <select value={draft.topicKey} onChange={(e) => setDraft({ ...draft, topicKey: e.target.value })} className="bg-slate-900 border border-slate-700 rounded p-1.5">
                    <option value="">General ({draftSubject?.short})</option>
                    {draftSubject?.topics.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
                  </select>
                  <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as MistakeType })} className="bg-slate-900 border border-slate-700 rounded p-1.5">
                    {MISTAKE_TYPES.map((mt) => <option key={mt} value={mt}>{mt}</option>)}
                  </select>
                  <div className="flex gap-1">
                    <input type="number" min={1} max={50} value={draft.count} onChange={(e) => setDraft({ ...draft, count: Math.max(1, Number(e.target.value) || 1) })} className="w-16 bg-slate-900 border border-slate-700 rounded p-1.5" />
                    <button onClick={addMistake} className="flex-1 border border-sys-blue rounded px-2 text-sys-cyan flex items-center justify-center gap-1"><Plus size={12} />Add</button>
                  </div>
                  <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Error notebook takeaway (optional)" className="col-span-2 bg-slate-900 border border-slate-700 rounded p-1.5" />
                </div>
                {mistakes.length > 0 && (
                  <ul className="space-y-1 text-xs">
                    {mistakes.map((m, i) => (
                      <li key={i} className="flex items-center justify-between border border-slate-800 rounded px-2 py-1">
                        <span>{m.topicKey || m.subjectKey.toUpperCase()} · {m.type} ×{m.count}{m.note ? ` — ${m.note}` : ""}</span>
                        <button onClick={() => setMistakes(mistakes.filter((_, j) => j !== i))} className="text-sys-red"><Trash2 size={12} /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button onClick={submitMock} className="w-full bg-sys-cyan text-black rounded p-2 text-sm font-medium">Submit Mock Analysis</button>
            </div>

            <div className="sys-panel p-4 space-y-3">
              <h2 className="font-mono text-xs text-sys-cyan flex items-center gap-1.5"><AlertTriangle size={13} className="text-sys-red" />WEAK-TOPIC HEATMAP (30D)</h2>
              {!weak.length ? (
                <p className="text-xs opacity-60">Log mock mistakes to pinpoint weak topics.</p>
              ) : (
                <ul className="space-y-2">
                  {weak.map((w) => (
                    <li key={w.key} className="border border-slate-800 rounded p-2 text-xs space-y-1">
                      <div className="flex justify-between font-medium">
                        <span>{w.label}</span>
                        <span className="font-mono text-sys-red">wt {w.score}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                        {Object.entries(w.byType).map(([type, cnt]) => (
                          <span key={type} className={`px-1.5 py-0.5 rounded border ${type === "CONCEPT" ? "border-sys-red/60 text-sys-red" : type === "GUESS" ? "border-amber-500/60 text-amber-300" : "border-slate-700 opacity-80"}`}>
                            {type} ×{cnt}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {subjAvg.length > 0 && (
                <div className="border-t border-slate-800 pt-2 space-y-1.5">
                  <p className="font-mono text-[10px] text-sys-cyan">SUBJECT AVG MARKS</p>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                    {subjAvg.map((a) => (
                      <span key={a.short} className="px-2 py-0.5 rounded border border-slate-700">
                        {a.short}: {a.avg} <span className="opacity-50">({a.n})</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="sys-panel p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-xs text-sys-cyan">ERROR NOTEBOOK</h3>
              <select value={noteFilter} onChange={(e) => setNoteFilter(e.target.value)} className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-[10px] font-mono">
                <option value="all">ALL SUBJECTS</option>
                {SUBJECTS.map((s) => <option key={s.key} value={s.key}>{s.short}</option>)}
              </select>
            </div>
            {!errorNotebook.length ? (
              <p className="text-xs opacity-60">Add takeaways when logging mock mistakes to build your Feb 3 error notebook.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {errorNotebook.map((e) => (
                  <li key={e.id} className="border border-slate-800 rounded p-2">
                    <span className="font-mono text-[10px] text-sys-cyan">{e.mockName} · {e.label} · {e.type}</span>
                    <p className="mt-0.5">{e.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {chartData.length > 0 && (
            <div className="sys-panel p-4">
              <h3 className="font-mono text-xs text-sys-cyan mb-2">MOCK SCORE % TREND</h3>
              <div className="h-52">
                <ResponsiveContainer>
                  <LineChart data={chartData}>
                    <CartesianGrid stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ background: "#0a1020", border: "1px solid #00F0FF55" }} />
                    <Line dataKey="pct" name="Score %" stroke="#00F0FF" dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="sys-panel p-4 space-y-2">
            <h3 className="font-mono text-xs text-sys-cyan">MOCK HISTORY</h3>
            {!mocks.length ? <p className="text-xs opacity-60">No mocks logged yet.</p> : (
              <ul className="space-y-2">
                {mocks.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 border border-slate-800 rounded p-2.5 text-xs">
                    <div>
                      <span className="font-mono text-sys-cyan">{m.name}</span>
                      <span className="mx-2 opacity-60">{m.date.slice(0, 10)}</span>
                      <span className="font-semibold">{m.score}/{m.maxScore}</span>
                      {m.timeMins && <span className="ml-2 opacity-60">{m.timeMins}m</span>}
                      {m.subjectMarks && Object.keys(m.subjectMarks).length > 0 && (
                        <p className="font-mono text-[10px] opacity-70 mt-1">
                          {Object.entries(m.subjectMarks).map(([k, v]) => `${k.toUpperCase()}:${v}`).join(" · ")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {Object.entries(m.byType).map(([k, v]) => <span key={k} className="font-mono text-[10px] opacity-75">{k}:{v}</span>)}
                      <button onClick={() => removeMock(m.id)} className="text-sys-red/80 hover:text-sys-red"><Trash2 size={13} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {tab === "schedule" && (
        <section className="sys-panel p-4 space-y-2">
          <h2 className="font-mono text-xs text-sys-cyan mb-2">UPCOMING GATE 2027 SCHEDULE</h2>
          <ul className="space-y-1.5">
            {plan.map((p) => {
              const isToday = p.date === summary.today;
              return (
                <li key={p.date} className={`flex items-center justify-between rounded border p-2.5 text-xs ${isToday ? "border-sys-cyan bg-sys-cyan/10" : "border-slate-800"}`}>
                  <span className="font-mono text-sys-cyan">{p.date}{isToday ? " (TODAY)" : ""}</span>
                  <span>{p.task}</span>
                </li>
              );
            })}
          </ul>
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
