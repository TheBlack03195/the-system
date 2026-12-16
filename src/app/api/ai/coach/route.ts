// Schedule-constrained Weekly AI Coach: analyzes last 7 days + mocks without overriding fixed timetable.
import { GoogleGenAI } from "@google/genai";
import { withUser } from "@/lib/api";
import { systemTools } from "@/lib/ai/tools";
import { validateAndDiff } from "@/lib/ai/diff";
import { getTargets } from "@/lib/game";
import { buildWeeklyCoachContext } from "@/lib/gate/coach";

export const POST = async () =>
  withUser(async (uid) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
    const ai = new GoogleGenAI({ apiKey });

    const ctx = await buildWeeklyCoachContext(uid, await getTargets(uid));

    const res = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: "Run my Weekly Boss Fight & GATE Coach review based on my last 7 days, mocks, and upcoming schedule.",
      config: {
        temperature: 0.2,
        systemInstruction: `You are SYSTEM AI COACH for a Solo Leveling life RPG + GATE CS 2027 sprint.
Analyze the user's last 7 days, stats, mock results, and weakTopics.
Reply with a concise 3-bullet coaching review (in crisp English/Hinglish):
1. Weakest stat & consistency pattern (e.g. skipped gym on high-study days, focus drops, or mock mistake patterns).
2. Priority weak-topic focus for the upcoming week.
3. Recommended adjustments (if any).

CRITICAL SCHEDULE RULES (DO NOT VIOLATE):
- fixedNext7DaysSchedule is LOCKED. NEVER schedule extra mocks or replace scheduled subjects.
- If today >= "2027-01-16", NEVER increase run_km_target or gym_min_target.
- If today >= "2027-02-01", suggest set_difficulty_mode("RECOVERY") if not already in RECOVERY.
- Only call tools (update_target, set_difficulty_mode, or 1-2 targeted weak-topic add_quest on revision days) if genuinely helpful; otherwise just return the coaching text.

Weekly Data: ${JSON.stringify(ctx)}`,
        tools: [{ functionDeclarations: systemTools }],
      },
    });

    const calls = (res.functionCalls ?? []).map((c) => ({ name: c.name, args: c.args }));
    const { actions, diff, dropped } = await validateAndDiff(uid, calls);
    const message = [res.text, ...dropped].filter(Boolean).join("\n");
    return { actions, diff, message };
  });
