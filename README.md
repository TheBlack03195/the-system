# THE SYSTEM: Solo Leveling Life RPG

## Setup
```
npm i
cp .env.example .env      # fill DATABASE_URL, GEMINI_API_KEY, AUTH_SECRET, CRON_SECRET
npx prisma db push
npm run dev               # http://localhost:3000 -> /login (auto-registers)
```
## Structure
```
prisma/schema.prisma            User (shields), TopicProgress, MockResult, MockMistake, DailyLog, QuestItem, CustomTarget, WeeklyStat
src/lib/xp.ts                   XP curve, ranks, applyXp, penalty rules, multipliers
src/lib/game.ts                 ensureDay (dynamic quests + GATE plan), completeQuest, runPenaltyCheck (streak shields)
src/lib/gate/*                  12-subject syllabus map, GATE 2027 schedule, spaced-revision & mock analyzer, summaries
src/lib/session.ts              JWT cookie auth (jose)  | src/lib/date.ts  IST day helpers
src/lib/ai/tools.ts             Gemini function declarations (incl. mark_topic_status, log_mock_result)
src/app/api/{auth,state,quests,reflection,weekly,logs,rest,gate}   REST routes
src/app/api/ai/{command,apply}  Gemini -> preview -> confirmed DB write
src/app/api/cron/penalty        23:59 IST penalty engine (vercel.json: 29 18 * * * UTC)
src/app/{login,dashboard,gate,stats,logs}   screens
```
## Deploy (Vercel + Supabase)
Set the 4 env vars in Vercel; DATABASE_URL = Supabase pooled Postgres URL. Cron auto-sends `Authorization: Bearer $CRON_SECRET`.
Non-Vercel hosts: hit `GET /api/cron/penalty` with that header daily at 18:29 UTC.
## Notes
- Daily reset at 00:00 IST is implicit: each IST date gets its own DailyLog; quests are generated lazily from targets + difficulty mode + GATE plan.
- Mark a rest/exam day: use the `REST DAY` toggle on `/dashboard` (calls `POST /api/rest`, sets `DailyLog.isRestDay`).
- Streak shields: every user starts with 1 shield (max 2, +1 per 7-day streak) that absorbs 1 missed day before penalty mode triggers.
