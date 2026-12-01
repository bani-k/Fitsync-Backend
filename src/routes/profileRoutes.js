const router = require("express").Router();
const auth = require("../middleware/auth");
const User = require("../models/User");
const publicUser = require("../services/publicUser");
const { calculateCalorieTarget } = require("../services/calorieService");
const { macroTargets } = require("../services/macroTargets");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");

const WorkoutLog = require("../models/WorkoutLog");
const MealLog = require("../models/MealLog");
const Otp = require("../models/Otp");

const EDITABLE = [
  "name",
  "age",
  "sex",
  "heightCm",
  "weightKg",
  "weightGoal",
  "activityLevel",
  "averageDailySteps",
  "injuries",
  "goal",
  "soreness",
];
const INJURY_CATEGORIES = ["upper", "lower", "spine"];
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const hasValue = (v) => v !== undefined && v !== null && v !== "";
const validNumber = (value, min, max) =>
  Number.isFinite(Number(value)) &&
  Number(value) >= min &&
  Number(value) <= max;

router.put("/", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const updates = {};
    for (const key of EDITABLE)
      if (own(req.body, key)) updates[key] = req.body[key];
    if (own(updates, "name") && !String(updates.name || "").trim())
      return res.status(400).json({ message: "Name cannot be empty." });
    if (own(updates, "age") && !validNumber(updates.age, 13, 110))
      return res
        .status(400)
        .json({ message: "Enter an age between 13 and 110." });
    if (own(updates, "heightCm") && !validNumber(updates.heightCm, 80, 250))
      return res
        .status(400)
        .json({ message: "Enter a height between 80 and 250 cm." });
    if (own(updates, "weightKg") && !validNumber(updates.weightKg, 20, 400))
      return res
        .status(400)
        .json({ message: "Enter a weight between 20 and 400 kg." });
    if (own(updates, "sex") && !["male", "female"].includes(updates.sex))
      return res
        .status(400)
        .json({
          message: "Select male or female for the provided RMR equation.",
        });
    if (
      own(updates, "weightGoal") &&
      !["loss", "gain", "maintain"].includes(updates.weightGoal)
    )
      return res
        .status(400)
        .json({ message: "Select loss, gain or maintain." });
    if (
      own(updates, "activityLevel") &&
      ![1, 2, 3, 4, 5].includes(Number(updates.activityLevel))
    )
      return res
        .status(400)
        .json({ message: "Select an activity level from 1 to 5." });
    if (own(updates, "soreness") && !Array.isArray(updates.soreness))
      return res.status(400).json({ message: "Soreness must be a list." });
    if (own(updates, "injuries")) {
      if (!Array.isArray(updates.injuries))
        return res.status(400).json({ message: "Injuries must be a list." });
      const categories = updates.injuries.map((injury) => injury?.category);
      if (
        categories.some((category) => !INJURY_CATEGORIES.includes(category)) ||
        new Set(categories).size !== categories.length
      ) {
        return res
          .status(400)
          .json({ message: "Select valid, non-duplicate injury regions." });
      }
      const previous = user.injuries || [];
      updates.injuries = categories.map((category) => {
        const existing = previous
          .filter((old) => old.category === category && !old.healed)
          .sort(
            (a, b) => new Date(a.reportedAt || 0) - new Date(b.reportedAt || 0),
          )[0];
        const reportedAt = existing?.reportedAt || new Date();
        return {
          category,
          area: category,
          reportedAt,
          followUpAt:
            existing?.followUpAt ||
            new Date(new Date(reportedAt).getTime() + 7 * 86400000),
          healed: false,
        };
      });
    }
    const next = { ...user.toObject(), ...updates };
    const level = Number(next.activityLevel);
    if (level >= 4) {
      if (
        next.averageDailySteps != null &&
        (!validNumber(next.averageDailySteps, 1, 100000) ||
          !Number.isInteger(Number(next.averageDailySteps)))
      )
        return res
          .status(400)
          .json({ message: "Enter a valid average daily step count." });
      if (own(updates, "activityLevel") && next.averageDailySteps == null)
        return res
          .status(400)
          .json({
            message:
              "Enter average daily steps for High or Very High activity.",
          });
    } else {
      updates.averageDailySteps = undefined;
      next.averageDailySteps = undefined;
    }
    const complete = [
      "age",
      "sex",
      "heightCm",
      "weightKg",
      "weightGoal",
      "activityLevel",
    ].every((key) => hasValue(next[key]));
    if (complete) {
      const calories = calculateCalorieTarget(next);
      Object.assign(updates, calories);
      const macros = macroTargets({ ...next, ...calories });
      if (macros?.error) {
        return res.status(400).json({ message: macros.error });
      }
      if (!macros) {
        return res.status(400).json({ message: "Could not calculate macro targets from the profile." });
      }
      Object.assign(updates, {
        targetProtein: macros.grams.protein,
        targetCarbs: macros.grams.carbs,
        targetFat: macros.grams.fat,
      });
      if (!user.onboardingCompletedAt)
        updates.onboardingCompletedAt = new Date();
      if (
        !user.caloriePlanStartedAt ||
        (own(updates, "weightGoal") && updates.weightGoal !== user.weightGoal)
      )
        updates.caloriePlanStartedAt = new Date();
    }
    if (
      own(updates, "activityLevel") &&
      Number(updates.activityLevel) !== user.activityLevel
    )
      updates.activityLevelUpdatedAt = new Date();
    // Assign only validated fields; do not allow the client to set calculated calories directly.
    for (const [key, value] of Object.entries(updates)) user.set(key, value);
    await user.save();
    return res.json({ user: publicUser(user) });
  } catch (err) {
    return res
      .status(400)
      .json({ message: err.message || "Could not update profile." });
  }
});

const deleteAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many attempts. Please try again later.",
  },
});

router.delete("/", auth, deleteAccountLimiter, async (req, res) => {
  let session;

  try {
    const password = req.body?.password;

    if (typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "Enter your password to delete your account.",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Account not found.",
      });
    }

    const isCorrect = await bcrypt.compare(password, user.password);

    if (!isCorrect) {
      return res.status(401).json({
        message: "Incorrect password.",
      });
    }

    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      const deletedUser = await User.deleteOne(
        {
          _id: user._id,
          password: user.password,
        },
        { session },
      );

      if (deletedUser.deletedCount !== 1) {
        throw new Error("Account changed. Please try again.");
      }

      await WorkoutLog.deleteMany({ user: user._id }, { session });

      await MealLog.deleteMany({ user: user._id }, { session });

      await Otp.deleteMany({ email: user.email }, { session });
    });

    return res.json({
      message: "Your account has been permanently deleted.",
    });
  } catch (error) {
    console.error("Account deletion failed:", error.message);

    return res.status(500).json({
      message: "Could not delete account. Please try again.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

module.exports = router;
