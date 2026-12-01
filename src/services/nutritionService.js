const foods = require('../data/foods.json');
const round = n => Math.round(n * 10) / 10;
const findFood = id => foods.find(f => f.foodCode === String(id));
function calculateNutrition(food, input = {}) {
  const serving = input.servingId && food.servings.find(s => s.id === input.servingId);
  let grams = null, quantity = 1, source;
  if (serving) {
    quantity = Number(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100) throw new Error('Invalid number of servings');
    source = serving.nutrition;
  } else {
    grams = Number(input.grams);
    if (!Number.isFinite(grams) || grams <= 0 || grams > 3000) throw new Error('Quantity must be between 0 and 3000 grams');
    quantity = grams / 100;
    source = food.nutritionPer100g;
  }
  const nutrient = key => source[key] == null ? null : round(Number(source[key]) * quantity);
  return { foodId: food.foodCode, foodName: food.name, grams,
    servingId: serving?.id || null, servingLabel: serving?.label || null, quantity: serving ? quantity : null,
    calories: nutrient('calories'), protein: nutrient('protein'), carbs: nutrient('carbs'), fat: nutrient('fat'),
    nutritionBasis: serving ? 'source-serving' : 'per-100g' };
}
module.exports = { INDIAN_FOODS: foods, findFood, calculateNutrition };
