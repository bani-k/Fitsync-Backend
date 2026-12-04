const mongoose = require("mongoose");
const exerciseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: String,
    sets: Number,
    reps: mongoose.Schema.Types.Mixed,
    durationMinutes: Number,
    restSeconds: Number,
    effortLevel: String,
    targetRpe: String,
    id: String,
    difficulty: String,
    forceType: String,
  },
  { _id: false },
);
const workoutLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    performedAt: { type: Date, default: Date.now },
    workoutDayKey: { type: String },
    title: String,
    targetDuration: Number,
    workoutType: {
      type: String,
      enum: [
        "upper",
        "lower",
        "endurance",
        "injury_upper",
        "injury_lower",
        "injury_spine",
      ],
    },
    activityLevel: { type: Number, min: 1, max: 5 },
    exercises: [exerciseSchema],
    rpe: { type: Number, required: true, min: 1, max: 10 },
    maxHeartRate: { type: Number, required: true, min: 40, max: 240 },
  },
  { timestamps: true },
);
workoutLogSchema.index(
  { user: 1, workoutDayKey: 1 },
  {
    unique: true,
    partialFilterExpression: { workoutDayKey: { $type: "string" } },
  },
);
module.exports = mongoose.model("WorkoutLog", workoutLogSchema);
