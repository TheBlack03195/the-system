"use client";
import type { DailyReward } from "@/lib/rewards";

const RARITY_COLOR = {
  RARE: "border-sys-blue text-sys-blue bg-sys-blue/10",
  EPIC: "border-purple-400 text-purple-300 bg-purple-500/15",
  LEGENDARY: "border-amber-400 text-amber-300 bg-amber-400/15",
} as const;

function MemeIllustration({ art }: { art: DailyReward["art"] }) {
  switch (art) {
    case "monarch":
      return (
        <svg viewBox="0 0 240 130" className="w-full h-32 rounded border border-sys-cyan/30 bg-[#040714]">
          <circle cx="120" cy="64" r="46" fill="#00F0FF15" stroke="#00F0FF55" strokeDasharray="4 4" />
          <path d="M90 112 Q120 75 150 112" fill="#0f172a" stroke="#00F0FF" strokeWidth="2" />
          <circle cx="120" cy="54" r="22" fill="#111827" stroke="#00F0FF" strokeWidth="2" />
          <path d="M104 42 L114 30 L120 38 L128 28 L138 42" fill="none" stroke="#a855f7" strokeWidth="2.5" />
          <path d="M109 52 L116 54 L109 56 Z" fill="#00F0FF" />
          <path d="M131 52 L124 54 L131 56 Z" fill="#00F0FF" />
          <text x="120" y="124" fontFamily="monospace" fontSize="10" fill="#00F0FF" textAnchor="middle">[ ARISE · 5/5 CLEAR ]</text>
        </svg>
      );
    case "gymbro":
      return (
        <svg viewBox="0 0 240 130" className="w-full h-32 rounded border border-sys-cyan/30 bg-[#040714]">
          <line x1="52" y1="62" x2="188" y2="62" stroke="#94a3b8" strokeWidth="4" />
          <rect x="44" y="42" width="12" height="40" rx="3" fill="#00F0FF" />
          <rect x="58" y="48" width="8" height="28" rx="2" fill="#3B82F6" />
          <rect x="184" y="42" width="12" height="40" rx="3" fill="#00F0FF" />
          <rect x="174" y="48" width="8" height="28" rx="2" fill="#3B82F6" />
          <circle cx="120" cy="48" r="16" fill="#0f172a" stroke="#00F0FF" strokeWidth="2" />
          <text x="114" y="51" fontSize="10" fill="#00F0FF">😎</text>
          <text x="120" y="114" fontFamily="monospace" fontSize="10" fill="#34d399" textAnchor="middle">[ +100% PROTEIN AURA ]</text>
        </svg>
      );
    case "gateboss":
      return (
        <svg viewBox="0 0 240 130" className="w-full h-32 rounded border border-sys-cyan/30 bg-[#040714]">
          <rect x="55" y="24" width="130" height="72" rx="8" fill="#0f172a" stroke="#ef4444" strokeWidth="2" />
          <text x="120" y="50" fontFamily="monospace" fontSize="12" fill="#ef4444" textAnchor="middle">PYQ BOSS: HP 0%</text>
          <line x1="72" y1="66" x2="168" y2="66" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
          <text x="120" y="86" fontFamily="monospace" fontSize="10" fill="#00F0FF" textAnchor="middle">DEFEATED BY LOGIC</text>
          <text x="120" y="116" fontFamily="monospace" fontSize="10" fill="#fbbf24" textAnchor="middle">[ +10 INT OVERDRIVE ]</text>
        </svg>
      );
    case "runner":
      return (
        <svg viewBox="0 0 240 130" className="w-full h-32 rounded border border-sys-cyan/30 bg-[#040714]">
          <path d="M30 96 Q120 74 210 96" fill="none" stroke="#00F0FF55" strokeWidth="2" />
          <circle cx="135" cy="40" r="12" fill="#0f172a" stroke="#00F0FF" strokeWidth="2" />
          <path d="M132 52 L120 72 L100 84 M120 72 L144 86 M130 56 L152 52" stroke="#00F0FF" strokeWidth="3" strokeLinecap="round" fill="none" />
          <line x1="45" y1="54" x2="95" y2="54" stroke="#3B82F6" strokeWidth="2" strokeDasharray="6 4" />
          <line x1="55" y1="66" x2="92" y2="66" stroke="#00F0FF" strokeWidth="2" strokeDasharray="4 4" />
          <text x="120" y="118" fontFamily="monospace" fontSize="10" fill="#00F0FF" textAnchor="middle">[ SPEED +10 · NO SNOOZE ]</text>
        </svg>
      );
    case "brain":
      return (
        <svg viewBox="0 0 240 130" className="w-full h-32 rounded border border-sys-cyan/30 bg-[#040714]">
          <ellipse cx="120" cy="56" rx="40" ry="30" fill="#00F0FF18" stroke="#00F0FF" strokeWidth="2" />
          <path d="M100 50 Q120 35 140 50 M95 62 Q120 74 145 62 M120 26 L120 86" stroke="#a855f7" strokeWidth="2" fill="none" />
          <text x="64" y="42" fontFamily="monospace" fontSize="10" fill="#fbbf24">O(1)</text>
          <text x="164" y="42" fontFamily="monospace" fontSize="10" fill="#fbbf24">NP!</text>
          <text x="120" y="116" fontFamily="monospace" fontSize="10" fill="#a855f7" textAnchor="middle">[ 999 IQ UNLOCKED ]</text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 130" className="w-full h-32 rounded border border-sys-cyan/30 bg-[#040714]">
          <circle cx="120" cy="56" r="28" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
          <path d="M108 52 Q113 48 117 52 M123 52 Q127 48 132 52 M110 64 Q120 72 130 64" stroke="#10b981" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <text x="120" y="114" fontFamily="monospace" fontSize="10" fill="#34d399" textAnchor="middle">[ MONK MODE · ZERO JUNK ]</text>
        </svg>
      );
  }
}

export default function RewardCard({ reward }: { reward: DailyReward }) {
  return (
    <div className="sys-panel p-4 space-y-2.5 border-sys-cyan/70">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-sys-cyan font-semibold">{reward.title}</span>
        <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${RARITY_COLOR[reward.rarity]}`}>
          {reward.rarity}
        </span>
      </div>
      <MemeIllustration art={reward.art} />
      <p className="text-xs leading-relaxed text-slate-200">{reward.caption}</p>
      <p className="font-mono text-[11px] text-emerald-400">{reward.bonus}</p>
    </div>
  );
}
