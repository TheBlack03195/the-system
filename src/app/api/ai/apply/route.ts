// Step 2: runs only after the user taps [Confirm & Apply]. Re-validates everything server-side.
import { z } from "zod";
import { Action } from "@/lib/ai/schema";
import { withUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ensureDay } from "@/lib/game";
import { istDay } from "@/lib/date";
import { markTopicStatus, logMockResult } from "@/lib/gate/actions";

export const POST = async (req: Request) => {
  const body = await req.json();
  return withUser(async (uid) => {
    const actions = z.array(Action).max(10).parse(body.actions);
    for (const a of actions) {
      if (a.name === "add_quest") {
        const { log } = await ensureDay(uid, new Date(a.args.date));
        await prisma.questItem.create({ data: { dailyLogId: log.id, title: a.args.title,
          description: `AI-assigned ${a.args.category} quest${a.args.targetValue ? ` (${a.args.targetValue})` : ""}. Complete and tick off for +${Math.min(30, Math.max(15, a.args.xpReward))} XP.`,
          category: a.args.category, linkedStat: a.args.linkedStat,
          xpReward: Math.min(30, Math.max(15, a.args.xpReward)), targetValue: a.args.targetValue, isMandatory: false, createdByAi: true } });
      } else if (a.name === "update_target") {
        await prisma.customTarget.upsert({ where: { userId_key: { userId: uid, key: a.args.key } }, create: { userId: uid, key: a.args.key, value: a.args.value }, update: { value: a.args.value } });
      } else if (a.name === "set_difficulty_mode") {
        await prisma.user.update({ where: { id: uid }, data: { difficulty: a.args.mode } });
      } else if (a.name === "mark_topic_status") {
        await markTopicStatus(uid, a.args.topicKey, a.args.status);
      } else if (a.name === "log_mock_result") {
        await logMockResult(uid, a.args);
      } else if (a.args.action === "remove") {
        await prisma.questItem.deleteMany({ where: { id: a.args.questId, dailyLog: { userId: uid }, category: { not: "PENALTY" } } });
      } else if (a.args.newDate) {
        const { log } = await ensureDay(uid, new Date(a.args.newDate));
        await prisma.questItem.updateMany({ where: { id: a.args.questId, dailyLog: { userId: uid }, isCompleted: false }, data: { dailyLogId: log.id } });
      }
    }
    await ensureDay(uid, istDay()); // re-sync today's targets / difficulty
    return { ok: true };
  });
};
