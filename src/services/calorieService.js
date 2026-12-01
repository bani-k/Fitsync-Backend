// Calorie estimates based on the RMR equations supplied for Kinetiq.
const ACTIVITY_FACTORS = Object.freeze({ 1: 1.2, 2: 1.37, 3: 1.55, 4: 1.725, 5: 1.9 });

function calculateCalorieTarget({ age, sex, heightCm, weightKg, activityLevel, weightGoal }) {
  const a = Number(age), h = Number(heightCm), w = Number(weightKg), level = Number(activityLevel);
  if (!Number.isFinite(a) || a < 13 || a > 110 || !Number.isFinite(h) || h < 80 || h > 250 || !Number.isFinite(w) || w < 20 || w > 400 || !ACTIVITY_FACTORS[level] || !['male', 'female'].includes(sex) || !['loss', 'gain', 'maintain'].includes(weightGoal)) {
    throw new Error('Complete your age, sex, height, weight, activity level and weight goal to calculate calories.');
  }
  const heightM = h / 100;
  const rmr = sex === 'male'
    ? 9.65 * w + 573 * heightM - 5.08 * a + 260
    : 7.38 * w + 607 * heightM - 2.31 * a + 43;
  const tdee = rmr * ACTIVITY_FACTORS[level];
  const adjustment = weightGoal === 'loss' ? -550 : weightGoal === 'gain' ? 550 : 0;
  return { rmr: Math.round(rmr), tdee: Math.round(tdee), targetCalories: Math.round(tdee + adjustment) };
}
module.exports = { ACTIVITY_FACTORS, calculateCalorieTarget };
