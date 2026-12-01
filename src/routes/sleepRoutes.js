const router = require('express').Router();
const auth = require('../middleware/auth');
const SleepLog = require('../models/SleepLog');
const qualities = ['Poor', 'Fair', 'Good', 'Excellent'];

router.post('/log', auth, async (req, res) => {
  try {
    const totalMinutes = Number(req.body.totalMinutes);
    const quality = req.body.quality || 'Good';
    if (!Number.isInteger(totalMinutes) || totalMinutes < 1 || totalMinutes > 1440) return res.status(400).json({ message: 'Sleep duration must be between 1 minute and 24 hours.' });
    if (!qualities.includes(quality)) return res.status(400).json({ message: 'Choose Poor, Fair, Good or Excellent sleep quality.' });
    const log = await SleepLog.create({ user: req.user.id, totalMinutes, quality, sleepDate: req.body.sleepDate || new Date() });
    res.status(201).json(log);
  } catch (err) { res.status(400).json({ message: err.message || 'Could not save sleep log.' }); }
});
router.get('/latest', auth, async (req, res) => {
  try { const log = await SleepLog.findOne({ user: req.user.id }).sort({ sleepDate: -1 }); res.json(log); }
  catch { res.status(500).json({ message: 'Could not load latest sleep log.' }); }
});
router.get('/logs', auth, async (req, res) => {
  try { res.json(await SleepLog.find({ user: req.user.id }).sort({ sleepDate: -1 }).limit(100)); }
  catch { res.status(500).json({ message: 'Could not load sleep logs.' }); }
});
module.exports = router;
