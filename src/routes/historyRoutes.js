const router = require("express").Router();
const auth = require("../middleware/auth");
const WorkoutLog = require("../models/WorkoutLog");
const MealLog = require("../models/MealLog");
const User = require("../models/User");
const { dayKey } = require("../services/workoutDay");

// Preserve the endpoint used by the Home screen.
router.get("/yesterday-nutrition", auth, async (req, res) => {
  try {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const key = dayKey(yesterday);
    const start = new Date(yesterday.getTime() - 48 * 60 * 60 * 1000);
    const end = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const [meals, user] = await Promise.all([
      MealLog.find({
        user: req.user.id,
        loggedAt: { $gte: start, $lt: end },
      }).lean(),
      User.findById(req.user.id).select("targetCalories").lean(),
    ]);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const yesterdayMeals = meals.filter(
      (meal) => dayKey(meal.loggedAt) === key,
    );
    res.json({
      date: key,
      calories: yesterdayMeals.reduce(
        (sum, meal) => sum + (Number(meal.totals?.calories) || 0),
        0,
      ),
      mealCount: yesterdayMeals.length,
      targetCalories: Number(user.targetCalories) || 0,
    });
  } catch (err) {
    console.error("Yesterday nutrition error:", err);
    res.status(500).json({ message: "Could not load yesterday nutrition." });
  }
});

router.get("/", auth, async (req, res) => {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000);
    const [workouts, meals, dailyMeals, user] = await Promise.all([
      WorkoutLog.find({ user: req.user.id })
        .sort({ performedAt: -1 })
        .limit(50)
        .lean(),
      MealLog.find({ user: req.user.id })
        .sort({ loggedAt: -1 })
        .limit(100)
        .lean(),
      MealLog.find({ user: req.user.id, loggedAt: { $gte: since, $lte: now } })
        .select("loggedAt totals.calories")
        .lean(),
      User.findById(req.user.id).select("targetCalories").lean(),
    ]);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const todayKey = dayKey(now);
    const byDay = new Map();
    for (const meal of dailyMeals) {
      const date = dayKey(meal.loggedAt);
      if (!date || date === todayKey) continue; // Previous days only
      const entry = byDay.get(date) || { date, calories: 0, mealCount: 0 };
      entry.calories += Number(meal.totals?.calories) || 0;
      entry.mealCount += 1;
      byDay.set(date, entry);
    }
    const targetCalories = Number(user.targetCalories) || 0;
    const caloriesDays = [...byDay.values()]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30)
      .map((day) => ({
        ...day,
        calories: Math.round(day.calories),
        targetCalories, // Current target; not a historical target snapshot.
      }));
    res.json({ workouts, meals, caloriesDays });
  } catch (err) {
    console.error("History error:", err);
    res.status(500).json({ message: "Could not load history." });
  }
});
module.exports = router;
