// Explicit tier/slot pools using exact names from exercise_library.json.
// These are an implementation of the agreed tier parameters; verify pools
// against the original skeleton specification before clinical/production use.
const TIERS = {
  1: { label:'Sedentary', sets:2, reps:'12–15', rpe:'5–6', restSeconds:75, intensity:1, strengthCount:4, enduranceCount:3, enduranceDays:2, duration:25 },
  2: { label:'Lightly Active', sets:2, reps:'10–15', rpe:'6–7', restSeconds:75, intensity:1, strengthCount:4, enduranceCount:3, enduranceDays:3, duration:30 },
  3: { label:'Moderately Active', sets:3, reps:'8–12', rpe:'7–8', restSeconds:90, intensity:2, strengthCount:5, enduranceCount:4, enduranceDays:4, duration:40 },
  4: { label:'High', sets:3, reps:'8–12', rpe:'8', restSeconds:105, intensity:3, strengthCount:6, enduranceCount:4, enduranceDays:4, duration:50 },
  5: { label:'Very High', sets:4, reps:'6–10', rpe:'8–9', restSeconds:150, intensity:3, strengthCount:6, enduranceCount:4, enduranceDays:4, duration:55 }
};
const STRENGTH = {
  1: {
    upper:[['Wall Angels','Dead Bug'],['Wall Push-Up','Incline Push-Up'],['Seated Resistance Band Row','Resistance Band Pulldown'],['Seated Band External Rotation','Band Pull-Apart']],
    lower:[['Standing Hip Circles','Dead Bug'],['Sit-to-Stand (Box Squat)','Bodyweight Squat'],['Glute Bridge','Hip Hinge with Dowel'],['Standing Calf Raise','Clamshells']] },
  2: {
    upper:[['Dead Bug','Forearm Plank'],['Incline Push-Up','Kneeling Push-Up'],['Seated Resistance Band Row','Inverted Row'],['Band Pull-Apart','Seated Dumbbell Lateral Raise']],
    lower:[['Glute Bridge','Dead Bug'],['Goblet Squat','Bodyweight Squat'],['Dumbbell Romanian Deadlift (RDL)','Hip Hinge with Dowel'],['Low Step-Up','Reverse Lunge']] },
  3: {
    upper:[['Dead Bug','Forearm Plank'],['Flat Dumbbell Bench Press','Push-Up'],['Lat Pulldown','Seated Cable Row'],['Seated Dumbbell Overhead Press','Landmine Press'],['Cable Face Pull','Hammer Curls']],
    lower:[['Dead Bug','Side Plank'],['Goblet Squat','Leg Press'],['Dumbbell Romanian Deadlift (RDL)','Kettlebell Deadlift'],['Reverse Lunge','Split Squat'],['Seated Leg Curl','Standing Calf Raise']] },
  4: {
    upper:[['Forearm Plank','Dead Bug'],['Barbell Bench Press','Incline Dumbbell Bench Press'],['Weighted Pull-Ups','Lat Pulldown'],['Standing Dumbbell Overhead Press','Arnold Press'],['Chest-Supported Row','Seated Cable Row'],['Cable Tricep Pushdown','Cable Face Pull']],
    lower:[['Side Plank','Dead Bug'],['Barbell Back Squat','Hack Squat'],['Barbell Romanian Deadlift','Trap-Bar Deadlift'],['Bulgarian Split Squat','Walking Dumbbell Lunge'],['Seated Leg Curl','Glute-Ham Raise'],['Standing Calf Raise','Leg Press Calf Raise']] },
  5: {
    upper:[['Weighted Plank','Hanging Leg Raise'],['Barbell Bench Press','Incline Barbell Bench Press'],['Weighted Pull-Ups','Weighted Chin-Ups'],['Standing Barbell Overhead Press','Push Press'],['Pendlay Barbell Row','Heavy T-Bar Row'],['Weighted Dips','EZ-Bar Skullcrushers']],
    lower:[['Weighted Plank','Hanging Knee Raise'],['Barbell Back Squat','Barbell Front Squat'],['Conventional Deadlift','Trap-Bar Deadlift'],['Bulgarian Split Squat','Walking Dumbbell Lunge'],['Nordic Hamstring Curl','Glute-Ham Raise'],['Standing Calf Raise','Seated Calf Raise']] }
};
const ENDURANCE = {
  1:[['Marching in Place with Arm Swings','Indoor Step-Touch & Low-Knee Marching Circuit'],['Standing Side Steps','Brisk Outdoor Walking'],['Standing Calf & Hip Flexor Stretches','Arm Circles']],
  2:[['High-Knee Marches','Power Walking'],['Low-Impact Jumping Jacks (Step-Jacks)','Standing Side Steps'],['Shadowboxing','Brisk Outdoor Walking']],
  3:[['Power Walking','Light Jogging in Place'],['Jumping Jacks','Low-Impact Jumping Jacks (Step-Jacks)'],['Shadowboxing','Butt Kicks'],['Bodyweight Squat-to-Calf Raise','Mountain Climbers']],
  4:[['Continuous Steady-State Jogging','Fast Stair / Hill Walking'],['High Knees','Jumping Jacks'],['Mountain Climbers','Lateral Shuffles'],['Burpees','Skater Jumps (Lateral Bounds)']],
  5:[['Threshold Tempo Run','Continuous Steady-State Jogging'],['All-Out Outdoor / Hill Sprints','Sprint-in-Place High Knees'],['Chest-to-Floor Burpees','Burpees'],['Bounding Strides','Carioca Drills (Grapevine)']]
};
const INJURY = {
  upper: { title:'Lower body and core (upper-body injury)', sets:3, reps:'10–15', rpe:'6–7', restSeconds:90, slots:[
    ['Dead Bug','Supine Floor Crunch'],['Sit-to-Stand (Box Squat)','Belt Squat'],['Glute Bridge','Seated Leg Curl'],['Standing Calf Raise','Seated Calf Raise'] ] },
  lower: { title:'Supported upper body (lower-body injury)', sets:3, reps:'10–15', rpe:'6–7', restSeconds:90, slots:[
    ['Seated Pallof Press','Supine Floor Crunch'],['Seated Machine Chest Press','Flat Dumbbell Bench Press'],['Chest-Supported Row','Seated Cable Row'],['Seated Dumbbell Lateral Raise','Seated Dumbbell Overhead Press'],['Seated Bicep Curl','Cable Tricep Pushdown'] ] },
  spine: { title:'Supported strength (spine injury)', sets:2, reps:'12–15', rpe:'6', restSeconds:90, slots:[
    ['Bird-Dog','Dead Bug'],['Seated Leg Curl','Leg Extension Machine'],['Chest-Supported Row','Seal Row'],['Seated Machine Chest Press','Wall Push-Up'] ] }
};
module.exports = { TIERS, STRENGTH, ENDURANCE, INJURY };
