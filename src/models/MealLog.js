const mongoose = require('mongoose');
const itemSchema = new mongoose.Schema({
  foodId:String, foodName:String, grams:Number,
  servingId:String, servingLabel:String, quantity:Number, nutritionBasis:String,
  calories:Number, protein:Number, carbs:Number, fat:Number
}, {_id:false});
const mealLogSchema = new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  loggedAt:{type:Date,default:Date.now}, items:[itemSchema],
  totals:{calories:Number,protein:Number,carbs:Number,fat:Number}
},{timestamps:true});
module.exports = mongoose.model('MealLog',mealLogSchema);
