const { calculateCalorieTarget } = require('./calorieService');
const DAY = 86400000;
function localDay(date) { return new Date(date).toISOString().slice(0,10); }
function eligibleWindow(logs, since) {
  const unique = new Map();
  for (const log of [...logs].sort((a,b)=>new Date(b.performedAt)-new Date(a.performedAt))) {
    const date = new Date(log.performedAt);
    if (!Number.isFinite(date.getTime()) || (since && date <= new Date(since))) continue;
    const day = localDay(date);
    if (!unique.has(day) && Number.isFinite(log.rpe) && Number.isFinite(log.maxHeartRate)) unique.set(day, log);
  }
  return [...unique.values()].slice(0,5);
}
async function evaluateProgression(user, workoutLogs) {
  if (!user.activityLevel || user.activityLevel >= 5) return { promoted:false };
  const five = eligibleWindow(workoutLogs, user.activityLevelUpdatedAt || user.onboardingCompletedAt);
  if (five.length < 5) return { promoted:false, remaining:5-five.length };
  const avgRpe = five.reduce((s,l)=>s+l.rpe,0)/5;
  const avgMaxHeartRate = five.reduce((s,l)=>s+l.maxHeartRate,0)/5;
  if (avgRpe < 4 || avgRpe > 6 || avgMaxHeartRate >= 120) return { promoted:false, avgRpe, avgMaxHeartRate };
  user.activityLevel += 1;
  user.activityLevelUpdatedAt = new Date();
  if (user.activityLevel >= 4 && !user.averageDailySteps) {
    // A promoted user has not supplied the optional step estimate yet.
    // Do not manufacture a step count; the Profile form can collect it.
  }
  Object.assign(user, calculateCalorieTarget(user));
  await user.save();
  return { promoted:true, activityLevel:user.activityLevel, avgRpe, avgMaxHeartRate };
}
module.exports = { evaluateProgression, eligibleWindow };
