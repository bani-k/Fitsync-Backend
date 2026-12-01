// The calendar day used for daily workout limits. Configure for your users' timezone.
const TIME_ZONE = process.env.KINETIQ_TIME_ZONE || 'Asia/Kolkata';
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
});
function dayKey(value = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = Object.fromEntries(formatter.formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
module.exports = { dayKey, TIME_ZONE };
