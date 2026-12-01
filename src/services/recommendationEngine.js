const library = require("../data/exercise_library.json");
const { TIERS, STRENGTH, ENDURANCE, INJURY } = require("./workoutSkeletons");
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
    const hours = calories <= 200 ? 1 : calories <= 500 ? 2 : 3;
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
  const slots = endurance ? ENDURANCE[level] : STRENGTH[level][workoutType];
  const count = endurance ? tier.enduranceCount : tier.strengthCount;
  const exercises = slots
    .slice(0, count)
    .map((names, i) =>
      exerciseFromSlot(
        names,
        (history.length + i) % names.length,
        tier,
        endurance,
      ),
    );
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
  };
}
module.exports = { generatePersonalizedWorkout };
