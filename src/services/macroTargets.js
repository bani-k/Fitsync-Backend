const PROTEIN = {
  maintain: [0.90, 1.15, 1.40, 1.65, 1.80],
  gain: [1.40, 1.60, 1.80, 1.90, 2.00],
  loss: [1.40, 1.60, 1.80, 2.00, 2.20],
};
const FAT = [0.90, 0.90, 0.85, 0.85, 0.85];
function macroTargets(user) {
  const weight = Number(user.weightKg ?? user.weight);
  const level = Number(user.activityLevel);
  const rawGoal = String(user.weightGoal || user.goal || '').toLowerCase();
  const goal = rawGoal.includes('maintain') ? 'maintain' : rawGoal.includes('gain') ? 'gain' : rawGoal.includes('loss') || rawGoal.includes('lose') ? 'loss' : null;
  const calories = Number(user.targetCalories);
  if (!(weight > 0) || !Number.isInteger(level) || level < 1 || level > 5 || !goal || !(calories > 0)) return null;
  const protein = weight * PROTEIN[goal][level - 1];
  const fat = weight * FAT[level - 1];
  const carbs = (calories - protein * 4 - fat * 9) / 4;
  if (carbs < 0) return { error: 'Calorie target is too low for the selected protein and fat targets.' };
  const round = x => Math.round(x * 10) / 10;
  return {
    grams: { protein: round(protein), carbs: round(carbs), fat: round(fat) },
    percentages: { protein: round(protein * 4 / calories * 100), carbs: round(carbs * 4 / calories * 100), fat: round(fat * 9 / calories * 100) },
    calories, goal, activityLevel: level,
  };
}
function feedback(target, consumed, hasLogs) {
  if (!hasLogs) return { message: 'No meals logged yesterday. Log your food to see your macro balance.', deviations: null };
  if (['protein','carbs','fat'].some(k => consumed[k] == null)) return { message: 'Some yesterday nutrition values are unavailable, so a reliable macro comparison cannot be made.', deviations: null };
  // Compare calorie share (percentage points), not grams or percentage relative to a macro target.
  const energy = consumed.protein * 4 + consumed.carbs * 4 + consumed.fat * 9;
  if (!(energy > 0)) return { message: 'Not enough macro information to assess yesterday.', deviations: null };
  const shares = { protein: consumed.protein * 4 / energy * 100, carbs: consumed.carbs * 4 / energy * 100, fat: consumed.fat * 9 / energy * 100 };
  const deviations = Object.fromEntries(['protein','carbs','fat'].map(k => [k, Math.round((shares[k] - target.percentages[k]) * 10) / 10]));
  const below = ['protein','carbs','fat'].filter(k => deviations[k] < -7).sort((a,b)=>deviations[a]-deviations[b]);
  const above = ['protein','carbs','fat'].filter(k => deviations[k] > 7).sort((a,b)=>deviations[b]-deviations[a]);
  const label = {protein:'protein',carbs:'carbohydrates',fat:'fats'};
  let message = 'Your macro balance was close to your targets yesterday. Keep up the balanced eating habits!';
  if (below.length || above.length) {
    const parts = [];
    if (below.length) parts.push(`Consider a little more ${below.map(k=>label[k]).join(' and ')} in your overall meal balance`);
    if (above.length) parts.push(`and a little less emphasis on ${above.map(k=>label[k]).join(' and ')}`);
    message = parts.join(' ') + '. These are approximate proportions, not a reason to restrict food.';
  }
  return { message, deviations, actualPercentages: Object.fromEntries(Object.entries(shares).map(([k,v])=>[k,Math.round(v*10)/10])) };
}
module.exports = { macroTargets, feedback };
