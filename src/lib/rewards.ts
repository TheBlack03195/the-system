export type RewardRarity = "RARE" | "EPIC" | "LEGENDARY";
export type RewardArt = "monarch" | "gymbro" | "gateboss" | "runner" | "brain" | "chill";

export interface DailyReward {
  title: string;
  rarity: RewardRarity;
  art: RewardArt;
  caption: string;
  bonus: string;
  shieldAwarded?: boolean;
  date: string;
}

const POOL: Omit<DailyReward, "date" | "bonus" | "shieldAwarded">[] = [
  {
    title: "Shadow Monarch's Side-Eye",
    rarity: "LEGENDARY",
    art: "monarch",
    caption: "Arise! Aaj tune 5/5 quest phod diye — Igris bhi salute maar raha hai.",
  },
  {
    title: "Protein Shaker Jin-Woo",
    rarity: "EPIC",
    art: "gymbro",
    caption: "Gym + Oats + No Junk? Bro tu A-Rank body aur S-Rank pump ke raaste par hai.",
  },
  {
    title: "PYQ Boss Slayer",
    rarity: "EPIC",
    art: "gateboss",
    caption: "GATE questions dekh ke aaj syllabus ne khud surrender kar diya.",
  },
  {
    title: "Roadrunner Demon",
    rarity: "RARE",
    art: "runner",
    caption: "Subah uth ke run/steps complete — 90% log abhi snooze daba rahe hain.",
  },
  {
    title: "Overclocked CPU Brain",
    rarity: "LEGENDARY",
    art: "brain",
    caption: "4+ ghante deep work bina phone ke? Tera INT stat overclock ho gaya hai.",
  },
  {
    title: "Monk Mode Certified",
    rarity: "RARE",
    art: "chill",
    caption: "Zero emotional reaction, zero junk, full night log. Real main character energy.",
  },
  {
    title: "Exam Fear Destroyer",
    rarity: "EPIC",
    art: "gateboss",
    caption: "Ek aur din tick! Feb 6 ko question paper bhi bolega: 'Bhai maaf kar de.'",
  },
  {
    title: "Iron Will Drop",
    rarity: "RARE",
    art: "gymbro",
    caption: "Motivation khatam hone ke baad bhi kaam kiya — yahi difference banata hai.",
  },
];

/** Roll a funny/motivational Daily Clear reward card (plus rare shield drop if < 2 shields). */
export function rollDailyReward(date: string, currentShields: number): { reward: DailyReward; shieldBonus: number } {
  const idx = Math.floor(Math.random() * POOL.length);
  const pick = POOL[idx];
  const shieldBonus = pick.rarity === "LEGENDARY" && currentShields < 2 && Math.random() < 0.35 ? 1 : 0;
  return {
    shieldBonus,
    reward: {
      ...pick,
      date,
      shieldAwarded: shieldBonus > 0,
      bonus: shieldBonus > 0 ? "+25 ALL-CLEAR XP + 1 STREAK SHIELD" : "+25 ALL-CLEAR XP",
    },
  };
}
