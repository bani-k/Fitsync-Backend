const mongoose = require("mongoose");

const sorenessSchema = new mongoose.Schema(
  {
    area: String,
    type: { type: String, enum: ["Injury", "Soreness"] },
    severity: { type: String, enum: ["Low", "Medium", "High"] },
  },
  { _id: false },
);

const injurySchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ["upper", "lower", "spine"],
      required: true,
    },
    area: { type: String, required: true, trim: true },
    reportedAt: { type: Date, default: Date.now },
    followUpAt: Date,
    healed: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    age: {
      type: Number,
      min: [13, "Minimum age is 13 years."],
      max: [60, "Maximum age is 60 years."],
      validate: {
        validator: Number.isInteger,
        message: "Age must be a whole number.",
      },
    },
    sex: { type: String, enum: ["male", "female"] },
    heightCm: Number,
    weightKg: Number,
    weightGoal: { type: String, enum: ["loss", "gain", "maintain"] },
    activityLevel: { type: Number, min: 1, max: 5 },
    averageDailySteps: Number,
    injuries: [injurySchema],
    onboardingCompletedAt: Date,
    activityLevelUpdatedAt: Date,
    caloriePlanStartedAt: Date,
    rmr: Number,
    tdee: Number,
    // Legacy fields retained until all existing screens are migrated.
    goal: String,
    soreness: [sorenessSchema],
    targetCalories: { type: Number, default: 2530 },
    targetProtein: { type: Number, default: 91 },
    targetCarbs: { type: Number, default: 285 },
    targetFat: { type: Number, default: 70 },
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
