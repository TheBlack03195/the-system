import { Type, type FunctionDeclaration } from "@google/genai";

const stat = { type: Type.STRING, enum: ["STR", "END", "INT", "DIS", "AUR"] };
const category = { type: Type.STRING, enum: ["GYM", "RUN", "GATE", "DIET", "MINDSET", "CUSTOM"] };

export const systemTools: FunctionDeclaration[] = [
  {
    name: "add_quest",
    description: "Add a new quest for a specific date (default: tomorrow).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: { type: Type.STRING, description: "YYYY-MM-DD" },
        title: { type: Type.STRING },
        category, linkedStat: stat,
        xpReward: { type: Type.INTEGER, description: "15 to 30" },
        targetValue: { type: Type.STRING },
      },
      required: ["date", "title", "category", "linkedStat", "xpReward"],
    },
  },
  {
    name: "update_target",
    description: "Change a numeric target, e.g. pushups_target, run_km_target, gate_hours_target.",
    parameters: {
      type: Type.OBJECT,
      properties: { key: { type: Type.STRING }, value: { type: Type.NUMBER } },
      required: ["key", "value"],
    },
  },
  {
    name: "set_difficulty_mode",
    description: "Set mode: NORMAL, HARDCORE (more XP, extra volume/penalty) or RECOVERY (light physical, high study).",
    parameters: {
      type: Type.OBJECT,
      properties: { mode: { type: Type.STRING, enum: ["NORMAL", "HARDCORE", "RECOVERY"] } },
      required: ["mode"],
    },
  },
  {
    name: "remove_or_reschedule_quest",
    description: "Remove a quest, or move it to another date.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        questId: { type: Type.STRING },
        action: { type: Type.STRING, enum: ["remove", "reschedule"] },
        newDate: { type: Type.STRING, description: "YYYY-MM-DD, for reschedule" },
      },
      required: ["questId", "action"],
    },
  },
  {
    name: "mark_topic_status",
    description: "Update a GATE CS syllabus topic's revision status (NOTES, REV1, REV2, MASTERED).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        topicKey: { type: Type.STRING, description: "Exact topic key from syllabus list, e.g. coa.pipe" },
        status: { type: Type.STRING, enum: ["NEW", "NOTES", "REV1", "REV2", "MASTERED"] },
      },
      required: ["topicKey", "status"],
    },
  },
  {
    name: "log_mock_result",
    description: "Log a GATE mock test score and categorized mistakes by subject/topic.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "e.g. Mock 1" },
        score: { type: Type.NUMBER },
        maxScore: { type: Type.NUMBER, description: "Default 100" },
        date: { type: Type.STRING, description: "YYYY-MM-DD (default today)" },
        timeMins: { type: Type.INTEGER },
        mistakes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              subjectKey: { type: Type.STRING, description: "em|dm|dl|coa|pds|algo|toc|cd|os|dbms|cn|ga" },
              topicKey: { type: Type.STRING, description: "Optional exact topicKey" },
              type: { type: Type.STRING, enum: ["CONCEPT", "SILLY", "TIME", "GUESS"] },
              count: { type: Type.INTEGER },
            },
            required: ["subjectKey", "type", "count"],
          },
        },
      },
      required: ["name", "score"],
    },
  },
];

export type { AiAction } from "./schema";
