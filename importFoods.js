// Run from backend: node importFoods.js ../kinetiq_indb_import/foods.json
require('dotenv').config();
const fs = require('fs');
const mongoose = require('mongoose');
const path = require('path');
async function main() {
  const file = process.argv[2] || path.join(__dirname,'foods.json');
  const foods = JSON.parse(fs.readFileSync(file,'utf8'));
  if (!process.env.MONGODB_URI) throw new Error('Missing MONGODB_URI');
  await mongoose.connect(process.env.MONGODB_URI);
  const collection = mongoose.connection.db.collection('indbfoods');
  await collection.createIndex({foodCode:1},{unique:true});
  await collection.createIndex({name:'text'});
  let changed=0;
  for(let i=0;i<foods.length;i+=200) {
    const batch=foods.slice(i,i+200);
    const result=await collection.bulkWrite(batch.map(food=>({updateOne:{filter:{foodCode:food.foodCode},update:{$set:food},upsert:true}})),{ordered:false});
    changed += result.upsertedCount+result.modifiedCount;
  }
  console.log(`Processed ${foods.length} food records; inserted/updated ${changed}`);
  await mongoose.disconnect();
}
main().catch(e=>{console.error(e);process.exit(1)});
