const router = require('express').Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const MealLog = require('../models/MealLog');
const SleepLog = require('../models/SleepLog');
const WorkoutLog = require('../models/WorkoutLog');

router.get('/today', auth, async (req, res) => {
  try {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    const [user, meals, latestSleep, workouts] = await Promise.all([
      User.findById(req.user.id).select('-password'),
      MealLog.find({ user: req.user.id, loggedAt: { $gte: start, $lt: end } }),
      SleepLog.findOne({ user: req.user.id }).sort({ sleepDate: -1 }),
      WorkoutLog.find({ user: req.user.id, performedAt: { $gte: start, $lt: end } }).sort({ performedAt: -1 })
    ]);
    const totals = meals.reduce((sum, meal) => {
      for (const key of ['calories', 'protein', 'carbs', 'fat']) sum[key] += Number(meal.totals?.[key] || 0);
      return sum;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
    res.json({
      user: user ? { id: user._id, name: user.name, email: user.email, targetCalories: user.targetCalories, targetProtein: user.targetProtein, targetCarbs: user.targetCarbs, targetFat: user.targetFat } : null,
      totals, mealCount: meals.length, latestSleep, workouts
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Could not load dashboard.' });
  }
});
module.exports = router;
