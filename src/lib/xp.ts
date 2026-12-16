export type Stat = "STR" | "END" | "INT" | "DIS" | "AUR";
export type Difficulty = "NORMAL" | "HARDCORE" | "RECOVERY";

export const DAILY_MANDATORY_XP_CAP = 100;
export const DAILY_BONUS_XP_CAP = 50;

/** XP needed to go from level L to L+1: 500 + (L-1)*150 */
export const xpNeeded = (level: number) => 500 + (level - 1) * 150;

export const RANKS = [
  { min: 51, rank: "S-Rank", title: "Shadow Monarch" },
  { min: 36, rank: "A-Rank", title: "Elite Mindset & Physique" },
  { min: 23, rank: "B-Rank", title: "High Performer" },
  { min: 13, rank: "C-Rank", title: "Disciplined Contender" },
  { min: 6, rank: "D-Rank", title: "Consistent Builder" },
  { min: 1, rank: "E-Rank", title: "Awakened Beginner" },
] as const;

export const rankForLevel = (level: number) =>
  RANKS.find((r) => level >= r.min) ?? RANKS[RANKS.length - 1];

export interface Progress { level: number; currentXp: number; totalXp: number }
export interface XpResult extends Progress { levelsGained: number; rank: string }

/** Apply XP (positive or negative). Handles multi-level jumps. Penalties never de-level: XP floors at 0. */
export function applyXp(p: Progress, delta: number): XpResult {
  let { level, currentXp } = p;
  const totalXp = Math.max(0, p.totalXp + delta);
  currentXp += delta;
  let levelsGained = 0;
  while (currentXp >= xpNeeded(level)) {
    currentXp -= xpNeeded(level);
    level++;
    levelsGained++;
  }
  currentXp = Math.max(0, currentXp);
  return { level, currentXp, totalXp, levelsGained, rank: rankForLevel(level).rank };
}

/** Hardcore = +25% XP, Recovery = -10% on physical quests, handled at award time. */
export function xpMultiplier(mode: Difficulty, category: string) {
  if (mode === "HARDCORE") return 1.25;
  if (mode === "RECOVERY" && (category === "GYM" || category === "RUN")) return 0.9;
  return 1;
}

/** Penalty trigger at 23:59 IST: < 3 of 5 mandatory quests done and not a rest day. */
export function shouldPenalize(completedMandatory: number, isRestDay: boolean) {
  return !isRestDay && completedMandatory < 3;
}
export const PENALTY = { xp: -50, dis: -2 } as const;

export const pace = (km: number, mins: number) => (km > 0 ? mins / km : 0);
