require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();
if (process.env.RENDER === "true") {
  app.set("trust proxy", 1);
}
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use("/images", express.static(path.join(__dirname, "../images")));

app.get("/api/health", (req, res) =>
  res.json({
    status: "ok",
    app: "Kinetiq API",
    database:
      mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  }),
);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/workouts", require("./routes/workoutRoutes"));
app.use("/api/nutrition", require("./routes/nutritionRoutes"));
// Sleep tracking removed from the Kinetiq workflow.
app.use("/api/checkins", require("./routes/checkinRoutes"));
app.use("/api/history", require("./routes/historyRoutes"));
app.use("/api/profile", require("./routes/profileRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/wellness-chat", require("./routes/wellnessChatRoutes"));
app.use((req, res) => res.status(404).json({ message: "Endpoint not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.message || "Internal server error" });
});

const PORT = Number(process.env.PORT) || 5000;
async function start() {
  if (!process.env.MONGODB_URI) {
    console.error(
      "Missing MONGODB_URI. Copy .env.example to .env and add your MongoDB connection string.",
    );
    process.exit(1);
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
    console.error(
      "JWT_SECRET must be set to a random string of at least 24 characters.",
    );
    process.exit(1);
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    app.listen(PORT, "0.0.0.0", () =>
      console.log(`Kinetiq API running at http://localhost:${PORT}`),
    );
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}
start();
