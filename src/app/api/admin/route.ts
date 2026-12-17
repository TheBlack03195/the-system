import { Prisma } from "@prisma/client";
import { z } from "zod";
import { withUser } from "@/lib/api";
import { ensureDay, getTargets, resolvePlanFor } from "@/lib/game";
import { istDay, ymd } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { upcomingPlan } from "@/lib/gate/plan";
import { resolveDiet, resolveWorkouts } from "@/lib/workouts";

export const dynamic = "force-dynamic";

async function loadAdminState(uid: string) {
  const todayDate = istDay();
  const tomorrowDate = istDay(1);
  const [today, tomorrow, targets] = await Promise.all([
    ensureDay(uid, todayDate),
    ensureDay(uid, tomorrowDate),
    getTargets(uid),
  ]);
  const customPlan =
    today.user.customPlan && typeof today.user.customPlan === "object" && !Array.isArray(today.user.customPlan)
      ? (today.user.customPlan as Record<string, string>)
      : {};

  const nextDays = Array.from({ length: 14 }, (_, i) => {
    const d = ymd(istDay(i));
    return { date: d, task: resolvePlanFor(customPlan, d) ?? "" };
  });

  return {
    today: ymd(todayDate),
    tomorrow: ymd(tomorrowDate),
    difficulty: today.user.difficulty,
    isRestDay: today.log.isRestDay,
    targets,
    workouts: resolveWorkouts(today.user.customWorkouts),
    hasCustomWorkouts: Boolean(today.user.customWorkouts),
    diet: resolveDiet(today.user.customDiet),
    hasCustomDiet: Boolean(today.user.customDiet),
    customPlan,
    schedule: nextDays.length ? nextDays : upcomingPlan(ymd(todayDate), 14),
    todayQuests: today.log.quests,
    tomorrowQuests: tomorrow.log.quests,
  };
}

export const GET = () => withUser((uid) => loadAdminState(uid));

const WorkoutDaySchema = z.object({
  dayName: z.string().min(1).max(80),
  split: z.string().min(1).max(80),
  exercises: z.array(z.tuple([z.string().min(1).max(80), z.string().max(40)])).max(20),
});

const DietMealSchema = z.object({
  id: z.string().min(1).max(30),
  title: z.string().min(1).max(60),
  detail: z.string().max(160),
});

export const POST = async (req: Request) => {
  const b = await req.json();
  return withUser(async (uid) => {
    const type = String(b.type ?? "");

    if (type === "save_config") {
      if (b.difficulty && ["NORMAL", "HARDCORE", "RECOVERY"].includes(b.difficulty)) {
        await prisma.user.update({ where: { id: uid }, data: { difficulty: b.difficulty } });
      }
      if (b.targets && typeof b.targets === "object") {
        for (const [key, raw] of Object.entries(b.targets as Record<string, unknown>)) {
          const val = Number(raw);
          if (/^[a-z_]{3,40}$/.test(key) && Number.isFinite(val) && val >= 0 && val <= 200_000) {
            await prisma.customTarget.upsert({
              where: { userId_key: { userId: uid, key } },
              create: { userId: uid, key, value: val },
              update: { value: val },
            });
          }
        }
      }
      if (typeof b.isRestDay === "boolean") {
        const { log } = await ensureDay(uid, istDay());
        await prisma.dailyLog.update({ where: { id: log.id }, data: { isRestDay: b.isRestDay } });
      }
    } else if (type === "save_workouts") {
      await prisma.user.update({
        where: { id: uid },
        data: {
          customWorkouts: b.reset
            ? Prisma.DbNull
            : (z.array(WorkoutDaySchema).length(7).parse(b.workouts) as unknown as Prisma.InputJsonValue),
        },
      });
    } else if (type === "save_diet") {
      await prisma.user.update({
        where: { id: uid },
        data: {
          customDiet: b.reset
            ? Prisma.DbNull
            : (z.array(DietMealSchema).min(1).max(6).parse(b.diet) as unknown as Prisma.InputJsonValue),
        },
      });
    } else if (type === "save_plan") {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
      const cur =
        user.customPlan && typeof user.customPlan === "object" && !Array.isArray(user.customPlan)
          ? { ...(user.customPlan as Record<string, string>) }
          : {};
      if (b.reset) {
        await prisma.user.update({ where: { id: uid }, data: { customPlan: Prisma.DbNull } });
      } else {
        const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(b.date);
        const task = String(b.task ?? "").trim();
        if (task) cur[date] = task.slice(0, 140);
        else delete cur[date];
        await prisma.user.update({ where: { id: uid }, data: { customPlan: cur as unknown as Prisma.InputJsonValue } });
      }
    } else if (type === "add_quest") {
      const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(b.date ?? ymd(istDay()));
      const title = z.string().min(1).max(100).parse(b.title);
      const category = z.enum(["GYM", "RUN", "GATE", "DIET", "MINDSET", "CUSTOM"]).parse(b.category ?? "CUSTOM");
      const linkedStat = z.enum(["STR", "END", "INT", "DIS", "AUR"]).parse(b.linkedStat ?? "INT");
      const xpReward = Math.min(30, Math.max(10, Math.round(Number(b.xpReward) || 20)));
      const description = String(b.description ?? "").trim().slice(0, 200) || `Manual quest (${category})`;
      const { log } = await ensureDay(uid, new Date(dateStr));
      await prisma.questItem.create({
        data: {
          dailyLogId: log.id,
          title,
          description,
          category,
          linkedStat,
          xpReward,
          isMandatory: Boolean(b.isMandatory),
          createdByAi: false,
        },
      });
    } else if (type === "delete_quest") {
      const questId = String(b.questId ?? "");
      await prisma.questItem.deleteMany({
        where: { id: questId, dailyLog: { userId: uid }, category: { not: "PENALTY" } },
      });
    } else if (type === "reschedule_quest") {
      const questId = String(b.questId ?? "");
      const newDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(b.newDate);
      const { log } = await ensureDay(uid, new Date(newDate));
      await prisma.questItem.updateMany({
        where: { id: questId, dailyLog: { userId: uid }, isCompleted: false, category: { not: "PENALTY" } },
        data: { dailyLogId: log.id },
      });
    } else {
      throw new Error("Unknown admin action");
    }

    await ensureDay(uid, istDay());
    await ensureDay(uid, istDay(1));
    return loadAdminState(uid);
  });
};
