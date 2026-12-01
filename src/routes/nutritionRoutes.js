const router = require('express').Router();
const auth = require('../middleware/auth');
const MealLog = require('../models/MealLog');
const { INDIAN_FOODS, findFood, calculateNutrition } = require('../services/nutritionService');
router.get('/foods', auth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const results = INDIAN_FOODS.filter(f => (!category || category === 'All' || f.category === category) && (!q || f.name.toLowerCase().includes(q) || f.foodCode.toLowerCase().includes(q)));
  res.json(results);
});
const User = require('../models/User');
const { macroTargets, feedback } = require('../services/macroTargets');
router.get('/macro-review', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({message:'Account not found'});
    const targets = macroTargets(user);
    if (!targets) return res.json({configured:false, message:'Add weight, activity level and weight goal in your profile to see macro targets.'});
    if (targets.error) return res.json({configured:false, message:targets.error});
    const start = new Date(); start.setHours(0,0,0,0); start.setDate(start.getDate()-1);
    const end = new Date(start); end.setDate(end.getDate()+1);
    const logs = await MealLog.find({user:req.user.id,loggedAt:{$gte:start,$lt:end}}).lean();
    const consumed = {};
    for (const k of ['protein','carbs','fat']) {
      consumed[k] = logs.some(log => log.totals?.[k] == null || !Number.isFinite(Number(log.totals[k]))) ? null : logs.reduce((sum,log)=>sum+Number(log.totals[k]),0);
    }
    return res.json({configured:true, targets, yesterday:{date:start.toISOString().slice(0,10), consumed, mealCount:logs.length, ...feedback(targets,consumed,logs.length>0)}});
  } catch (e) { console.error('Macro review error',e); res.status(500).json({message:'Could not load macro review'}); }
});
router.post('/calculate', auth, (req, res) => {
  const food = findFood(req.body.foodId);
  if (!food) return res.status(404).json({message:'Food not found'});
  try { res.json(calculateNutrition(food, req.body)); }
  catch (e) { res.status(400).json({message:e.message}); }
});
router.post('/log', auth, async (req, res) => {
  try {
    const requests = req.body.items;
    if (!Array.isArray(requests) || !requests.length || requests.length > 100) return res.status(400).json({message:'Add between 1 and 100 foods'});
    // Recalculate server-side rather than trusting nutrition totals from the client.
    const items = requests.map(x => {
      const food = findFood(x.foodId);
      if (!food) throw new Error('Unknown food in meal');
      return calculateNutrition(food, x);
    });
    const totals = ['calories','protein','carbs','fat'].reduce((o,k) => { o[k] = items.some(x=>x[k]==null) ? null : Math.round(items.reduce((s,x)=>s+x[k],0)*10)/10; return o; },{});
    const log = await MealLog.create({user:req.user.id, items, totals});
    res.status(201).json(log);
  } catch(e) { console.error('Meal log error:',e); res.status(400).json({message:e.message || 'Could not save meal'}); }
});
router.get('/logs', auth, async(req,res)=>{
  try { res.json(await MealLog.find({user:req.user.id}).sort({loggedAt:-1}).limit(100)); }
  catch { res.status(500).json({message:'Could not load meal logs'}); }
});
module.exports = router;
