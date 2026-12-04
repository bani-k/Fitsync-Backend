const library = require("../data/exercise_library.json");
const { TIERS, STRENGTH, ENDURANCE, INJURY } = require("./workoutSkeletons");
const crypto = require("node:crypto");
const repdb = require("../data/repdb_strength.json").exercises.filter(
  (x) =>
    (x.is_bodyweight === true || x.is_bodyweight === "true") &&
    x.category === "strength",
);
const catalog = new Map(
  library.exercises.map((e) => [e.name.toLowerCase(), e]),
);
const { dayKey } = require("./workoutDay");
function activeInjuries(user) {
  return (user.injuries || []).filter((x) => !x.healed);
}
function blocked(reason, message, minutes = 0) {
  return {
    title: "Recovery time",
    blocked: true,
    canStartWorkout: false,
    blockReason: reason,
    message,
    waitMinutesRemaining: minutes,
    exercises: [],
  };
}
function weekStart(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
  return d;
}
function getMealRestriction(meals, now) {
  let latest = null;
  for (const meal of meals) {
    const calories = Number(meal.totals?.calories || 0);
    const hours =
      calories <= 100
        ? 0
        : calories <= 200
          ? 0.25
          : calories <= 300
            ? 0.75
            : calories <= 500
              ? 1.5
              : calories <= 600
                ? 2
                : calories <= 800
                  ? 3
                  : 4;
    const until = new Date(meal.loggedAt).getTime() + hours * 3600000;
    if (Number.isFinite(until) && until > now.getTime())
      latest = Math.max(latest || 0, until);
  }
  return latest;
}
function exerciseFromSlot(names, index, template, endurance = false) {
  const name = names[index % names.length];
  const item = catalog.get(name.toLowerCase());
  if (!item) throw new Error(`Missing exercise in library: ${name}`);
  return {
    name: item.name,
    category: endurance ? "Endurance" : "Strength",
    description: item.how_to_do,
    sets: endurance ? 1 : template.sets,
    reps: endurance ? null : template.reps,
    durationMinutes: endurance ? 5 : null,
    restSeconds: endurance ? 30 : template.restSeconds,
    effortLevel: `${template.intensity || 1}`,
    targetRpe: template.rpe,
  };
}
function strengthExercises(user, level, region, now, tier) {
  const prescription = STRENGTH[level];

  const parts =
    region === "upper"
      ? ["chest", "back", "shoulders", "upper_arms", "lower_arms"]
      : ["upper_legs", "lower_legs"];

  const seed = `${user._id || user.id || user.email}:${dayKey(now)}:${level}:${region}`;

  const rank = (exercise) =>
    crypto.createHash("sha256").update(`${seed}:${exercise.id}`).digest("hex");

  const sorted = (items) =>
    [...items].sort((a, b) => rank(a).localeCompare(rank(b)));

  const selected = [];

  for (const difficulty of ["beginner", "intermediate", "advanced"]) {
    const pool = sorted(
      repdb.filter(
        (exercise) =>
          parts.includes(exercise.body_part) &&
          exercise.difficulty === difficulty,
      ),
    );

    if (pool.length < prescription[difficulty]) {
      throw new Error(`Insufficient ${region} ${difficulty} exercises`);
    }

    selected.push(...pool.slice(0, prescription[difficulty]));
  }

  return sorted(selected).map((exercise) => ({
    id: exercise.id,
    name: exercise.name_en,
    category: "Strength",
    difficulty: exercise.difficulty,
    forceType: exercise.force_type,
    description: exercise.description_en,
    instructions: Array.isArray(exercise.instructions_en)
      ? exercise.instructions_en
      : typeof exercise.instructions_en === "string"
        ? exercise.instructions_en.split(" | ").filter(Boolean)
        : [],
    images: [
      ["Start", exercise.images?.flat?.start],
      ["Peak", exercise.images?.flat?.peak],
      ["Illustration", exercise.images?.flat?.main],
    ]
      .filter(([, path]) => path)
      .map(([label, path]) => ({
        label,
        path,
      })),
    sets: prescription.sets,
    reps: prescription.reps,
    durationMinutes: null,
    restSeconds: tier.restSeconds,
    effortLevel: String(tier.intensity),
    targetRpe: tier.rpe,
  }));
}
function generatePersonalizedWorkout({
  user,
  recentWorkouts = [],
  recentMeals = [],
  now = new Date(),
}) {
  if (!user?.onboardingCompletedAt || !TIERS[user.activityLevel])
    return blocked(
      "onboarding",
      "Complete your fitness profile to get a workout.",
    );
  // A completed workout takes precedence over meal and hourly recovery messages.
  if (recentWorkouts.some((x) => dayKey(x.performedAt) === dayKey(now)))
    return blocked(
      "completed_today",
      "You've completed today's workout. Come back tomorrow for your next session.",
    );
  const mealUntil = getMealRestriction(recentMeals, now);
  if (mealUntil)
    return blocked(
      "post_meal",
      "Allow time after your recent meal before this workout.",
      Math.ceil((mealUntil - now) / 60000),
    );
  const history = [...recentWorkouts]
    .filter((x) => Number.isFinite(new Date(x.performedAt).getTime()))
    .sort((a, b) => new Date(b.performedAt) - new Date(a.performedAt));
  const latest = history[0];
  if (latest) {
    const elapsed = now - new Date(latest.performedAt);
    if (elapsed >= 0 && elapsed < 6 * 3600000)
      return blocked(
        "recent_workout",
        "You recently completed a workout. Allow recovery time.",
        Math.ceil((6 * 3600000 - elapsed) / 60000),
      );
  }
  const level = Number(user.activityLevel),
    tier = TIERS[level];
  const injuries = activeInjuries(user);
  // Multiple injury categories are not safely covered by a single override template.
  const categories = [...new Set(injuries.map((x) => x.category))];
  if (categories.length > 1)
    return blocked(
      "multiple_injuries",
      "Multiple injury regions need individualized exercise guidance. Update your injury information before requesting a plan.",
    );
  if (categories.length === 1) {
    const template = INJURY[categories[0]];
    const exercises = template.slots.map((names, i) =>
      exerciseFromSlot(names, (history.length + i) % names.length, {
        ...template,
        intensity: 1,
      }),
    );
    return {
      title: template.title,
      workoutType: `injury_${categories[0]}`,
      activityLevel: level,
      targetDuration: 35,
      exercises,
      blocked: false,
      canStartWorkout: true,
      injuryAreas: injuries.map((x) => x.area),
    };
  }
  const thisWeek = history.filter(
    (x) =>
      new Date(x.performedAt) >= weekStart(now) &&
      new Date(x.performedAt) <= now,
  );
  const enduranceDone = thisWeek.filter(
    (x) => x.workoutType === "endurance",
  ).length;
  const enduranceTarget =
    level >= 4 && Number(user.averageDailySteps) >= 10000
      ? 3
      : tier.enduranceDays;
  const strengthHistory = history.filter((x) =>
    ["upper", "lower"].includes(x.workoutType),
  );
  const nextStrength =
    strengthHistory[0]?.workoutType === "upper" ? "lower" : "upper";
  // Prioritize endurance if below quota and last workout was not endurance.

  const endurance =
    enduranceDone < enduranceTarget &&
    latest?.workoutType !== "endurance" &&
    (thisWeek.length === 0 || thisWeek.length % 2 === 1); 
  const workoutType = endurance ? "endurance" : nextStrength;
  const exercises = endurance
    ? ENDURANCE[level]
        .slice(0, tier.enduranceCount)
        .map((names, i) =>
          exerciseFromSlot(
            names,
            (history.length + i) % names.length,
            tier,
            true,
          ),
        )
    : strengthExercises(user, level, workoutType, now, tier);
  return {
    title: `${tier.label} · ${workoutType === "endurance" ? "Endurance" : workoutType === "upper" ? "Upper body" : "Lower body"}`,
    workoutType,
    activityLevel: level,
    targetDuration: tier.duration,
    targetRpe: tier.rpe,
    restSeconds: tier.restSeconds,
    exercises,
    blocked: false,
    canStartWorkout: true,
    enduranceSessionsThisWeek: enduranceDone,
    enduranceTarget,
    ...(!endurance
      ? {
          sets: STRENGTH[level].sets,
          reps: STRENGTH[level].reps,
        }
      : {}),
  };
}
module.exports = { generatePersonalizedWorkout };
