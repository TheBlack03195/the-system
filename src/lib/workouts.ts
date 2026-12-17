export interface QuestSubTask {
  id: string;
  title: string;
  detail?: string;
  targetMins?: number;
  done: boolean;
  timed?: boolean;
}

export interface DayWorkout {
  dayName: string;
  split: string;
  exercises: [string, string][];
}

// Indexed by JS Date.getUTCDay(): 0 = Sun (Day 7), 1 = Mon (Day 1) ... 6 = Sat (Day 6)
export const GYM_SCHEDULE: DayWorkout[] = [
  {
    dayName: "Day 7 – Rest & Recovery",
    split: "Rest & Recovery",
    exercises: [
      ["Proper sleep", "7.5+ hrs quality rest"],
      ["Normal walking", "Light outdoor walk"],
      ["Light stretching", "10–15 min mobility"],
      ["Good nutrition", "Clean hydration & protein"],
    ],
  },
  {
    dayName: "Day 1 – Chest + Triceps",
    split: "Chest + Triceps",
    exercises: [
      ["Incline DB Press", "3 × 10"],
      ["Flat Bench Press", "3 × 8–10"],
      ["Decline DB Press", "2 × 10"],
      ["Cable Chest Fly", "3 × 12"],
      ["Triceps Pushdown", "3 × 12"],
      ["Overhead Triceps Extension", "2 × 12"],
    ],
  },
  {
    dayName: "Day 2 – Back + Biceps",
    split: "Back + Biceps",
    exercises: [
      ["Lat Pulldown", "3 × 10"],
      ["Seated Cable Row", "3 × 10"],
      ["Chest Supported Row", "3 × 10"],
      ["Straight Arm Pulldown", "2 × 12"],
      ["DB Biceps Curl", "3 × 10"],
      ["Hammer Curl", "2 × 12"],
    ],
  },
  {
    dayName: "Day 3 – Shoulder + Traps",
    split: "Shoulder + Traps",
    exercises: [
      ["DB Shoulder Press", "3 × 10"],
      ["Lateral Raises", "3 × 12"],
      ["Rear Delt Fly", "3 × 12"],
      ["Face Pull", "2 × 12"],
      ["DB Shrugs", "3 × 12"],
    ],
  },
  {
    dayName: "Day 4 – Legs",
    split: "Legs",
    exercises: [
      ["Squats", "3 × 10"],
      ["Leg Press", "3 × 10"],
      ["Leg Extension", "2 × 12"],
      ["Leg Curl", "3 × 12"],
      ["Standing Calf Raises", "3 × 15"],
      ["Glute Bridge", "2 × 12"],
    ],
  },
  {
    dayName: "Day 5 – Biceps + Triceps + Forearms",
    split: "Biceps + Triceps + Forearms",
    exercises: [
      ["EZ Bar Curl", "3 × 10"],
      ["Incline DB Curl", "2 × 12"],
      ["Hammer Curl", "2 × 12"],
      ["Triceps Pushdown", "3 × 12"],
      ["Overhead Triceps Extension", "2 × 12"],
      ["Wrist Curl", "2 × 15"],
      ["Reverse Wrist Curl", "2 × 15"],
    ],
  },
  {
    dayName: "Day 6 – Abs + Core + Light Cardio",
    split: "Abs + Core + Light Cardio",
    exercises: [
      ["Crunches", "3 × 15"],
      ["Hanging Knee Raises", "3 × 12"],
      ["Reverse Crunches", "2 × 12"],
      ["Plank", "3 × 30 sec"],
      ["Side Plank", "2 × 20 sec each"],
      ["Light Cycling", "10–15 min"],
    ],
  },
];

export const DIET_MEALS: { id: string; title: string; detail: string }[] = [
  { id: "morning", title: "Morning Meal", detail: "Roti + Rice + Dal + Sabji + Egg" },
  { id: "evening", title: "Evening Meal", detail: "Oats + Milk + Peanut Butter + Banana" },
  { id: "night", title: "Night Meal", detail: "Roti + Rice + Dal + Non-Veg" },
];

export function resolveWorkouts(custom: unknown): DayWorkout[] {
  if (!Array.isArray(custom) || custom.length !== 7) return GYM_SCHEDULE;
  return GYM_SCHEDULE.map((def, i) => {
    const c = custom[i] as Partial<DayWorkout> | undefined;
    if (!c || typeof c.dayName !== "string" || !Array.isArray(c.exercises)) return def;
    return {
      dayName: c.dayName,
      split: typeof c.split === "string" ? c.split : c.dayName,
      exercises: c.exercises.filter((e): e is [string, string] => Array.isArray(e) && e.length >= 2).map(([a, b]) => [String(a), String(b)]),
    };
  });
}

export function resolveDiet(custom: unknown): { id: string; title: string; detail: string }[] {
  if (!Array.isArray(custom) || !custom.length) return DIET_MEALS;
  return custom
    .filter((m): m is { id?: string; title: string; detail: string } => Boolean(m && typeof m.title === "string"))
    .map((m, i) => ({ id: m.id || `meal_${i}`, title: m.title, detail: String(m.detail ?? "") }));
}

export function buildGymSubTasks(dayOfWeek: number, schedule: DayWorkout[] = GYM_SCHEDULE): QuestSubTask[] {
  const w = schedule[dayOfWeek] ?? schedule[1];
  return w.exercises.map(([title, detail], i) => ({
    id: `ex_${i}`,
    title,
    detail,
    done: false,
  }));
}

export function buildDietSubTasks(meals = DIET_MEALS): QuestSubTask[] {
  return meals.map((m) => ({
    id: m.id,
    title: m.title,
    detail: m.detail,
    done: false,
  }));
}

export function buildGateSubTasks(planTask: string | null, totalHours: number): QuestSubTask[] {
  const rawParts = (planTask ?? "")
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const parts = rawParts.length ? rawParts : ["GATE Deep Work"];
  const totalMins = Math.max(30, Math.round(totalHours * 60));
  const per = Math.max(15, Math.round(totalMins / parts.length));
  return parts.map((title, i) => ({
    id: `g_${i}`,
    title,
    targetMins: i === parts.length - 1 ? Math.max(15, totalMins - per * (parts.length - 1)) : per,
    done: false,
    timed: false,
  }));
}
