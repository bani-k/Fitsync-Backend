const User = require("../models/User");
const MealLog = require("../models/MealLog");
const WorkoutLog = require("../models/WorkoutLog");

const {
  generatePersonalizedWorkout,
} = require("./recommendationEngine");

const { macroTargets, feedback } = require("./macroTargets");

function summarizeMeals(logs) {
  const totals = {};

  for (const key of ["calories", "protein", "carbs", "fat"]) {
    totals[key] =
      !logs.length ||
      logs.some(
        (log) =>
          log.totals?.[key] == null ||
          !Number.isFinite(Number(log.totals[key])),
      )
        ? null
        : Math.round(
            logs.reduce(
              (sum, log) => sum + Number(log.totals[key]),
              0,
            ) * 10,
          ) / 10;
  }

  return {
    mealCount: logs.length,
    ...totals,
  };
}

function calorieReview(consumed, target) {
  if (consumed == null || !Number.isFinite(target) || target <= 0)
    return null;

  const difference = Math.round(consumed - target);

  return {
    difference,
    status:
      difference > 0
        ? "above target"
        : difference < 0
          ? "below target"
          : "met target",
  };
}

async function getWellnessContext(userId) {
  const user = await User.findById(userId).select(
    "age sex heightCm weightKg weightGoal activityLevel averageDailySteps injuries onboardingCompletedAt targetCalories targetProtein targetCarbs targetFat",
  );

  if (!user) return null;

  const now = new Date();

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const [recentWorkouts, meals] = await Promise.all([
    WorkoutLog.find({ user: user._id })
      .sort({ performedAt: -1 })
      .limit(60)
      .lean(),

    MealLog.find({
      user: user._id,
      loggedAt: {
        $gte: yesterdayStart,
        $lte: now,
      },
    })
      .sort({ loggedAt: -1 })
      .lean(),
  ]);

  const recentMeals = meals.filter(
    (meal) =>
      new Date(meal.loggedAt).getTime() >=
      now.getTime() - 4 * 3600000,
  );

  const todayMeals = meals.filter(
    (meal) => new Date(meal.loggedAt) >= todayStart,
  );

  const yesterdayMeals = meals.filter(
    (meal) =>
      new Date(meal.loggedAt) >= yesterdayStart &&
      new Date(meal.loggedAt) < todayStart,
  );

  const today = summarizeMeals(todayMeals);
  const yesterday = summarizeMeals(yesterdayMeals);

  const targets = macroTargets(user);

  const configured = Boolean(
    user.onboardingCompletedAt && targets && !targets.error,
  );

  const calorieTarget = configured
    ? Number(user.targetCalories)
    : null;

  const macroReview = configured
    ? feedback(
        targets,
        {
          protein: yesterday.protein,
          carbs: yesterday.carbs,
          fat: yesterday.fat,
        },
        yesterday.mealCount > 0,
      )
    : null;

  let workout;

  try {
    const plan = generatePersonalizedWorkout({
      user,
      recentWorkouts,
      recentMeals,
      now,
    });

    workout = {
      title: plan.title,
      blocked: plan.blocked,
      blockReason: plan.blockReason,
      message: plan.message,
      waitMinutesRemaining: plan.waitMinutesRemaining,
      workoutType: plan.workoutType,
      activityLevel: plan.activityLevel,
      targetDuration: plan.targetDuration,
      targetRpe: plan.targetRpe,
      sets: plan.sets,
      reps: plan.reps,
      exercises: (plan.exercises || []).map((x) => ({
        name: x.name,
        sets: x.sets,
        reps: x.reps,
        durationMinutes: x.durationMinutes,
        restSeconds: x.restSeconds,
        difficulty: x.difficulty,
        forceType: x.forceType,
      })),
    };
  } catch (error) {
    console.error("Wellness workout context:", error.message);

    workout = {
      unavailable: true,
      message: "Workout recommendation is currently unavailable.",
    };
  }

  return {
    profile: {
      activityLevel: user.activityLevel,
      weightGoal: user.weightGoal,
      onboardingCompleted: Boolean(user.onboardingCompletedAt),
      activeInjuries: (user.injuries || [])
        .filter((x) => !x.healed)
        .map((x) => ({
          category: x.category,
          area: x.area,
        })),
    },

    nutrition: {
      configured,
      calorieTarget,
      macroTargets: configured ? targets : null,

      today: {
        ...today,
        calorieReview: calorieReview(
          today.calories,
          calorieTarget,
        ),
      },

      yesterday: {
        ...yesterday,
        calorieReview: calorieReview(
          yesterday.calories,
          calorieTarget,
        ),
        macroReview,
      },
    },

    workout,

    recentWorkoutHistory: recentWorkouts
      .slice(0, 5)
      .map((x) => ({
        date: x.performedAt,
        title: x.title,
        workoutType: x.workoutType,
        activityLevel: x.activityLevel,
        rpe: x.rpe,
        maxHeartRate: x.maxHeartRate,
      })),
  };
}

module.exports = { getWellnessContext };