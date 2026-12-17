"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bot, Mic, MicOff, Volume2, VolumeX, X } from "lucide-react";
import { api } from "@/lib/client";
import type { AiAction } from "@/lib/ai/schema";
import type { DiffLine } from "@/lib/ai/diff";

const EXAMPLES = [
  "Aaj COA ka pipelining revise kiya.",
  "Mock mein 48 aaye, OS mein 3 galtiyan concept ki thi.",
  "Kal 1 full mock test aur Compiler Design revision add kar do.",
  "Is hafte pushups 30 se 45 kar do aur evening run 3 km se 5 km kar de.",
  "Aaj thoda tired hoon, gym light rakho par GATE 5 hours kar do.",
];

interface Preview { actions: AiAction[]; diff: DiffLine[]; message: string }

export default function SystemAI({ onApplied }: { onApplied?: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceOut, setVoiceOut] = useState(true);
  const recRef = useRef<any>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
      try { recRef.current?.stop(); } catch {}
    };
  }, []);

  const stopSpeak = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Unlock speechSynthesis synchronously during the click event so async API replies can speak reliably.
  const primeSpeech = () => {
    if (!voiceOut || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    } catch {}
  };

  const speak = (msg: string, force = false) => {
    if ((!voiceOut && !force) || typeof window === "undefined" || !("speechSynthesis" in window) || !msg.trim()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume();

    const voices = voicesRef.current.length ? voicesRef.current : synth.getVoices();
    const voice =
      voices.find((v) => v.lang === "en-IN") ||
      voices.find((v) => v.lang.startsWith("hi")) ||
      voices.find((v) => v.lang.startsWith("en")) ||
      voices[0];

    const clean = msg.replace(/[*_`#[\]]/g, "").replace(/\s+/g, " ").trim();
    // Chunk into <=180 char segments so Chrome/Android never cuts off long utterances.
    const chunks = clean.match(/[^.!?]+[.!?]*/g)?.reduce<string[]>((acc, s) => {
      const t = s.trim();
      if (!t) return acc;
      if (acc.length && acc[acc.length - 1].length + t.length < 180) acc[acc.length - 1] += ` ${t}`;
      else acc.push(t);
      return acc;
    }, []) ?? [clean];

    for (const part of chunks) {
      const u = new SpeechSynthesisUtterance(part);
      if (voice) u.voice = voice;
      u.lang = voice?.lang || "en-US";
      u.rate = 1.02;
      synth.speak(u);
    }
  };

  const previewText = (p: Preview) =>
    p.message?.trim() || (p.diff.length ? p.diff.map((d) => `${d.label}: ${d.after}`).join(". ") : "No changes detected.");

  const fail = (e: unknown) => {
    const m = e instanceof Error ? e.message : "Failed";
    setPreview({ actions: [], diff: [], message: m });
    speak(m);
  };

  function announcePreview(p: Preview) {
    setPreview(p);
    speak(previewText(p));
  }

  async function send() {
    if (listening) toggleMic();
    primeSpeech();
    setBusy(true);
    try { announcePreview(await api("/api/ai/command", { command: text })); } catch (e) { fail(e); }
    setBusy(false);
  }
  async function runCoach() {
    if (listening) toggleMic();
    primeSpeech();
    setBusy(true);
    try { announcePreview(await api("/api/ai/coach", {})); } catch (e) { fail(e); }
    setBusy(false);
  }
  async function apply() {
    setBusy(true);
    try {
      await api("/api/ai/apply", { actions: preview!.actions });
      onApplied?.();
      setPreview(null);
      setText("");
      stopSpeak();
      setOpen(false);
    } catch (e) { fail(e); }
    setBusy(false);
  }

  function toggleMic() {
    if (typeof window === "undefined") return;
    if (listening) {
      try { recRef.current?.stop(); } catch {}
      setListening(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      fail(new Error("Voice input is not supported in this browser. Try Chrome or Edge."));
      return;
    }
    stopSpeak();
    const baseText = text.trim() ? `${text.trim()} ` : "";
    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (ev: any) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) transcript += ev.results[i][0].transcript;
      setText(baseText + transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 sys-panel px-4 py-3 flex items-center gap-2 font-mono text-xs text-sys-cyan z-40">
        <Bot size={16} /> SYSTEM AI
      </button>
      {open && (
        <div className="fixed inset-x-0 bottom-0 sys-panel rounded-b-none p-4 z-50 max-w-xl mx-auto max-h-[85vh] overflow-auto">
          <div className="flex justify-between items-center mb-2">
            <span className="font-mono text-xs text-sys-cyan">SYSTEM AI COMMANDER (TEXT-ONLY TO API)</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { if (voiceOut) stopSpeak(); setVoiceOut(!voiceOut); }}
                title={voiceOut ? "Browser Read-Aloud ON" : "Browser Read-Aloud OFF"}
                className={`p-1 rounded border ${voiceOut ? "border-sys-cyan text-sys-cyan" : "border-slate-700 opacity-60"}`}
              >
                {voiceOut ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button onClick={() => { stopSpeak(); if (listening) toggleMic(); setOpen(false); setPreview(null); }}><X size={16} /></button>
            </div>
          </div>

          {!preview ? (
            <>
              <div className="relative">
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Speak or type English / Hindi / Hinglish (only text is sent)…"
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 pr-10 text-sm" />
                <button
                  type="button"
                  onClick={toggleMic}
                  title="Browser Voice-to-Text (no audio sent to AI)"
                  className={`absolute right-2 bottom-2 p-1.5 rounded border ${listening ? "border-sys-red text-sys-red animate-pulse bg-sys-red/10" : "border-slate-700 text-sys-cyan hover:border-sys-cyan"}`}
                >
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {EXAMPLES.map((x) => <button key={x} onClick={() => setText(x)} className="text-[10px] border border-slate-700 rounded px-2 py-1 text-left opacity-70 hover:opacity-100">{x}</button>)}
              </div>
              <div className="flex gap-2 mt-3">
                <button disabled={busy || !text.trim()} onClick={send} className="flex-1 bg-sys-blue/80 rounded p-2 text-sm disabled:opacity-40">{busy ? "Processing…" : "Send"}</button>
                <button disabled={busy} onClick={runCoach} className="border border-sys-cyan/60 text-sys-cyan rounded px-3 py-2 text-xs font-mono disabled:opacity-40">{busy ? "…" : "Weekly Coach"}</button>
              </div>
            </>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="font-mono text-xs text-sys-cyan">[SYSTEM PREVIEW: PENDING CHANGES]</p>
                <button
                  type="button"
                  onClick={() => speak(previewText(preview), true)}
                  className="font-mono text-[10px] border border-sys-cyan/50 text-sys-cyan rounded px-2 py-0.5 flex items-center gap-1"
                >
                  <Volume2 size={11} /> Speak
                </button>
              </div>
              <ul className="space-y-2">
                {preview.diff.map((d, i) => (
                  <li key={i} className="border border-sys-cyan/40 rounded p-2 text-sm">
                    <p className="font-mono text-[10px] text-sys-cyan">{d.label}</p>
                    <p className="flex flex-wrap items-center gap-2">
                      {d.before !== undefined && <><span className="line-through text-sys-red/80">{d.before}</span><ArrowRight size={12} /></>}
                      <span>{d.after}</span>
                    </p>
                  </li>
                ))}
              </ul>
              {preview.message && <p className="text-xs opacity-85 mt-2 whitespace-pre-line leading-relaxed">{preview.message}</p>}
              {!preview.diff.length && !preview.message && <p className="text-sm opacity-70">No changes detected.</p>}
              <div className="flex gap-2 mt-3">
                <button onClick={apply} disabled={busy || !preview.actions.length} className="flex-1 bg-sys-cyan text-black rounded p-2 text-sm disabled:opacity-40">Confirm & Apply</button>
                <button onClick={() => { stopSpeak(); setPreview(null); }} className="flex-1 border border-slate-600 rounded p-2 text-sm">{preview.actions.length ? "Cancel" : "Back"}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
