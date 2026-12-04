const router = require("express").Router();
const auth = require("../middleware/auth");
const User = require("../models/User");
const WorkoutLog = require("../models/WorkoutLog");
const MealLog = require("../models/MealLog");
const library = require("../data/exercise_library.json");
const {
  generatePersonalizedWorkout,
} = require("../services/recommendationEngine");
const { evaluateProgression } = require("../services/progressionService");
const publicUser = require("../services/publicUser");
const { dayKey } = require("../services/workoutDay");
const repdb = require("../data/repdb_strength.json").exercises.filter(
  (x) =>
    (x.is_bodyweight === true || x.is_bodyweight === "true") &&
    x.category === "strength",
);

const known = new Map([
  ...library.exercises.map((x) => [x.name.toLowerCase(), x]),
  ...repdb.map((x) => [x.name_en.toLowerCase(), x]),
]);
router.get("/exercises", auth, (_req, res) =>
  res.json({
    exercises: library.exercises.map((x) => ({
      name: x.name,
      description: x.how_to_do,
    })),
  }),
);
router.get("/recommendation", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const recentWorkouts = await WorkoutLog.find({ user: user._id })
      .sort({ performedAt: -1 })
      .limit(60)
      .lean();
    const recentMeals = await MealLog.find({
      user: user._id,
      loggedAt: { $gte: new Date(Date.now() - 4 * 3600000) },
    })
      .sort({ loggedAt: -1 })
      .lean();
    return res.json(
      generatePersonalizedWorkout({ user, recentWorkouts, recentMeals }),
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Could not generate workout." });
  }
});
router.post("/log", auth, async (req, res) => {
  try {
    const rpe = Number(req.body.rpe),
      maxHeartRate = Number(req.body.maxHeartRate);
    if (
      !Number.isInteger(rpe) ||
      rpe < 1 ||
      rpe > 10 ||
      !Number.isInteger(maxHeartRate) ||
      maxHeartRate < 40 ||
      maxHeartRate > 240
    )
      return res
        .status(400)
        .json({
          message:
            "Enter a valid RPE (1–10) and maximum heart rate (40–240 BPM). Both are required.",
        });
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const history = await WorkoutLog.find({ user: user._id })
      .sort({ performedAt: -1 })
      .limit(60)
      .lean();
    const recentMeals = await MealLog.find({
      user: user._id,
      loggedAt: { $gte: new Date(Date.now() - 4 * 3600000) },
    }).lean();
    const plan = generatePersonalizedWorkout({
      user,
      recentWorkouts: history,
      recentMeals,
    });
    if (plan.blocked) return res.status(409).json({ message: plan.message });
    // The server recomputes the expected plan. A stale or altered client plan is rejected.
    const sent = Array.isArray(req.body.exercises) ? req.body.exercises : [];
    if (
      sent.length !== plan.exercises.length ||
      sent.some(
        (x, i) =>
          String(x.name).toLowerCase() !== plan.exercises[i].name.toLowerCase(),
      )
    )
      return res
        .status(409)
        .json({
          message:
            "Your workout plan has changed. Refresh the recommendation and try again.",
        });
    if (plan.exercises.some((x) => !known.has(x.name.toLowerCase())))
      return res.status(500).json({ message: "Exercise catalogue mismatch." });
    const workoutDayKey = dayKey();
    // Re-check immediately before saving. The unique index also guards concurrent requests.
    if (history.some((x) => dayKey(x.performedAt) === workoutDayKey))
      return res
        .status(409)
        .json({
          message:
            "You've completed today's workout. Come back tomorrow for your next session.",
        });
    const log = await WorkoutLog.create({
      user: user._id,
      workoutDayKey,
      title: plan.title,
      targetDuration: plan.targetDuration,
      workoutType: plan.workoutType,
      activityLevel: plan.activityLevel,
      exercises: plan.exercises,
      rpe,
      maxHeartRate,
    });
    const updatedHistory = [log, ...history];
    const progression = await evaluateProgression(user, updatedHistory);
    return res.status(201).json({ log, progression, user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000)
      return res
        .status(409)
        .json({
          message:
            "You've completed today's workout. Come back tomorrow for your next session.",
        });
    console.error(err);
    return res.status(500).json({ message: "Could not save workout." });
  }
});
module.exports = router;
