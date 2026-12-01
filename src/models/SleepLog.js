const mongoose = require('mongoose');

const sleepLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sleepDate: { type: Date, default: Date.now },
  totalMinutes: { type: Number, required: true },
  quality: { type: String, enum: ['Poor', 'Fair', 'Good', 'Excellent'] }
}, { timestamps: true });

module.exports = mongoose.model('SleepLog', sleepLogSchema);
