const path = require('node:path');
const zone = process.env.CHAPTER_TIMEZONE || 'Asia/Kolkata';
const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const today = (now = Date.now()) => calendar.format(now);
const addDays = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
const settings = {
  team: 'technical',
  zone,
  today,
  addDays,
  file: path.resolve(__dirname, '../data/technical.sqlite'),
  host: '127.0.0.1',
  port: 5175,
  ttl: 12 * 3600000,
  cookie: 'gdg_workspace',
  base: '/api/workspace',
};
function assertLocal() {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL || process.env.RAILWAY_ENVIRONMENT)
    throw Error('Local workspace only');
}
module.exports = { ...settings, assertLocal };
