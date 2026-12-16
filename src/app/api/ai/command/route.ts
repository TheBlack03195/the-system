// Step 1: Gemini turns the command into tool calls. NOTHING is written to the DB here.
import { GoogleGenAI } from "@google/genai";
import { withUser } from "@/lib/api";
import { systemTools } from "@/lib/ai/tools";
import { validateAndDiff } from "@/lib/ai/diff";
import { ensureDay, getTargets } from "@/lib/game";
import { istDay, ymd } from "@/lib/date";
import { syllabusForPrompt } from "@/lib/gate/syllabus";
import { gateSummary } from "@/lib/gate/summary";

export const POST = async (req: Request) => {
  const { command } = await req.json();
  return withUser(async (uid) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
    const ai = new GoogleGenAI({ apiKey });

    const [today, tomorrow, gate, targets] = await Promise.all([
      ensureDay(uid, istDay()),
      ensureDay(uid, istDay(1)),
      gateSummary(uid),
      getTargets(uid),
    ]);
    interface BriefLog { quests: { id: string; title: string; category: string; isCompleted: boolean }[] }
    const brief = (l: BriefLog) => l.quests.filter((q) => q.category !== "PENALTY").map((q) => ({ id: q.id, title: q.title, done: q.isCompleted }));
    const calendar = Array.from({ length: 8 }, (_, i) => ({ offset: i, date: ymd(istDay(i)), day: istDay(i).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }) }));
    const context = {
      today: ymd(istDay()), targetDate: ymd(istDay(1)), calendar, difficulty: today.user.difficulty,
      todayQuests: brief(today.log), tomorrowQuests: brief(tomorrow.log), targets,
      gate: { daysLeft: gate.daysLeft, planToday: gate.planToday, mockCount: gate.mockCount },
      coreRules: "daily 5 km run, evening gym (45+ min), GATE deep work (4 hrs), clean diet, night log",
    };

    const res = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: String(command).slice(0, 1000),
      config: {
        temperature: 0.1,
        systemInstruction: `You are SYSTEM, the quest-master of a personal life RPG. The user writes English, Hindi or Hinglish.
ALWAYS answer with tool calls (several allowed). Never invent quest ids or topic keys; use only keys from the context/syllabus.
"kal"/tomorrow = ${context.targetDate} (default date for add_quest). "parso" = +2 days. Weekdays: use the calendar in context.
Target keys: run_km_target, gate_hours_target, gym_min_target, pushups_target. "evening run"/"morning run" = run_km_target.
Modes: tired/thaka/light => RECOVERY; "hardcore"/beast/push harder => HARDCORE; back to normal => NORMAL.
Custom quests: xpReward 15-30 (mock test 30, subject revision 20, small practice 15). Put the subject in the title.
GATE topics: map topic mentions to exact topicKey in Syllabus below. Status ladder: NOTES -> REV1 -> REV2 -> MASTERED ("revise kiya"/revised once => REV1; "second revision"/2x => REV2; "mastered"/pakka => MASTERED; "notes done" => NOTES).
Mock logs: default date = ${context.today}; default name = "Mock ${gate.mockCount + 1}" if unnamed; map mistakes to subjectKey (em,dm,dl,coa,pds,algo,toc,cd,os,dbms,cn,ga) and type (CONCEPT, SILLY, TIME, GUESS).
Examples:
- "Kal 1 full mock test aur Compiler Design revision add kar do" => add_quest(GATE Mock Test, GATE/INT, 30, "1 mock") + add_quest(Compiler Design Revision, GATE/INT, 20)
- "pushups 30 se 45 kar do aur evening run 3 km se 5 km" => update_target(pushups_target,45) + update_target(run_km_target,5)
- "Aaj thoda tired hoon, gym light rakho par GATE 5 hours kar do" => set_difficulty_mode(RECOVERY) + update_target(gate_hours_target,5)
- "aaj COA ka pipelining revise kiya" => mark_topic_status(topicKey: "coa.pipe", status: "REV1")
- "mock mein 48 aaye, OS mein 3 galtiyan concept ki thi" => log_mock_result(name: "Mock ${gate.mockCount + 1}", score: 48, mistakes: [{ subjectKey: "os", type: "CONCEPT", count: 3 }])
If nothing maps to a tool, reply in one short sentence in the user's language.
Syllabus:
${syllabusForPrompt()}
Context: ${JSON.stringify(context)}`,
        tools: [{ functionDeclarations: systemTools }],
      },
    });

    const calls = (res.functionCalls ?? []).map((c) => ({ name: c.name, args: c.args }));
    const { actions, diff, dropped } = await validateAndDiff(uid, calls);
    const message = [res.text, ...dropped].filter(Boolean).join(" · ");
    return { actions, diff, message };
  });
};
