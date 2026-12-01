const router=require('express').Router();
const auth=require('../middleware/auth');
const User=require('../models/User');
const publicUser=require('../services/publicUser');
const DAY=86400000;
router.get('/',auth,async(req,res)=>{
 const user=await User.findById(req.user.id);
 if(!user)return res.status(404).json({message:'Account not found.'});
 const now=Date.now();
 const injuryDue=(user.injuries||[]).filter(x=>!x.healed && x.followUpAt && new Date(x.followUpAt).getTime()<=now).map(x=>({category:x.category,area:x.area}));
 const calorieDue=user.caloriePlanStartedAt && now-new Date(user.caloriePlanStartedAt).getTime()>=14*DAY;
 const goal=user.weightGoal;
 const calorieMessage=goal==='loss'?'Your plan estimates almost 1 kg of weight loss over two weeks. Would you like to continue?':goal==='gain'?'Your plan estimates almost 1 kg of weight gain over two weeks. Would you like to continue?':'You have followed your maintenance calorie target for two weeks. Would you like to continue?';
 res.json({injuryDue,calorieDue:Boolean(calorieDue),calorieMessage:calorieDue?calorieMessage:null});
});
router.post('/injury',auth,async(req,res)=>{
 const user=await User.findById(req.user.id);
 if(!user)return res.status(404).json({message:'Account not found.'});
 const {category,area,healed}=req.body;
 if(typeof healed!=='boolean')return res.status(400).json({message:'Choose whether the injury has healed.'});
 const item=(user.injuries||[]).find(x=>x.category===category&&x.area===area&&!x.healed);
 if(!item)return res.status(404).json({message:'Active injury not found.'});
 if(new Date(item.followUpAt)>new Date())return res.status(400).json({message:'The follow-up is not due yet.'});
 if(healed)item.healed=true;
 else item.followUpAt=new Date(Date.now()+7*DAY);
 await user.save();res.json({user:publicUser(user)});
});
router.post('/calories',auth,async(req,res)=>{
 const user=await User.findById(req.user.id);
 if(!user)return res.status(404).json({message:'Account not found.'});
 if(!user.caloriePlanStartedAt||Date.now()-new Date(user.caloriePlanStartedAt).getTime()<14*DAY)return res.status(400).json({message:'Check-in not due yet.'});
 if(req.body.continuePlan!==true&&req.body.continuePlan!==false)return res.status(400).json({message:'Choose whether to continue.'});
 // Restart the interval on confirmation; opting out does not silently change the goal.
 user.caloriePlanStartedAt=req.body.continuePlan?new Date():undefined;
 await user.save();res.json({user:publicUser(user),continuePlan:req.body.continuePlan});
});
module.exports=router;
