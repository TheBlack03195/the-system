import { z } from "zod";

const D = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Mistake = z.object({
  subjectKey: z.string().min(1).max(12),
  topicKey: z.string().min(1).max(40).optional(),
  type: z.enum(["CONCEPT", "SILLY", "TIME", "GUESS"]),
  count: z.number().int().min(1).max(100).default(1),
});

export const Action = z.discriminatedUnion("name", [
  z.object({ name: z.literal("add_quest"), args: z.object({
    date: D, title: z.string().min(1).max(80),
    category: z.enum(["GYM", "RUN", "GATE", "DIET", "MINDSET", "CUSTOM"]),
    linkedStat: z.enum(["STR", "END", "INT", "DIS", "AUR"]),
    xpReward: z.number().int().transform((n) => Math.min(30, Math.max(15, n))), // +15..+30 XP
    targetValue: z.string().max(40).optional(),
  }) }),
  z.object({ name: z.literal("update_target"), args: z.object({ key: z.string().regex(/^[a-z_]{3,40}$/), value: z.number().min(0).max(1000) }) }),
  z.object({ name: z.literal("set_difficulty_mode"), args: z.object({ mode: z.enum(["NORMAL", "HARDCORE", "RECOVERY"]) }) }),
  z.object({ name: z.literal("remove_or_reschedule_quest"), args: z.object({ questId: z.string(), action: z.enum(["remove", "reschedule"]), newDate: D.optional() }) }),
  z.object({ name: z.literal("mark_topic_status"), args: z.object({ topicKey: z.string().min(2).max(40), status: z.enum(["NEW", "NOTES", "REV1", "REV2", "MASTERED"]) }) }),
  z.object({ name: z.literal("log_mock_result"), args: z.object({
    name: z.string().min(1).max(60).default("GATE Mock"),
    score: z.number().min(0).max(300),
    maxScore: z.number().min(1).max(300).optional(),
    date: D.optional(),
    timeMins: z.number().int().min(1).max(360).optional(),
    subjectMarks: z.record(z.string(), z.number().min(0).max(100)).optional(),
    mistakes: z.array(Mistake).max(20).optional(),
  }) }),
]);
export type AiAction = z.infer<typeof Action>;
