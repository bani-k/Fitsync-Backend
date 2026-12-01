function publicUser(user) {
  return {
    id: user._id, name: user.name, email: user.email,
    age: user.age, sex: user.sex, heightCm: user.heightCm, weightKg: user.weightKg,
    weightGoal: user.weightGoal, activityLevel: user.activityLevel,
    averageDailySteps: user.averageDailySteps, injuries: user.injuries || [],
    onboardingCompletedAt: user.onboardingCompletedAt,
    activityLevelUpdatedAt: user.activityLevelUpdatedAt,
    caloriePlanStartedAt: user.caloriePlanStartedAt,
    rmr: user.rmr, tdee: user.tdee,
    goal: user.goal, soreness: user.soreness || [],
    targetCalories: user.targetCalories, targetProtein: user.targetProtein,
    targetCarbs: user.targetCarbs, targetFat: user.targetFat
  };
}
module.exports = publicUser;
