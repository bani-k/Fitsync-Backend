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
    sets: 2,
    reps: 8,
    beginner: 5,
    intermediate: 0,
    advanced: 0,
  },
  2: {
    sets: 2,
    reps: 8,
    beginner: 3,
    intermediate: 2,
    advanced: 0,
  },
  3: {
    sets: 2,
    reps: 8,
    beginner: 0,
    intermediate: 5,
    advanced: 0,
  },
  4: {
    sets: 3,
    reps: 10,
    beginner: 0,
    intermediate: 3,
    advanced: 2,
  },
  5: {
    sets: 3,
    reps: 10,
    beginner: 0,
    intermediate: 1,
    advanced: 4,
  },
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
