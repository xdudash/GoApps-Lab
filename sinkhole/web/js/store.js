// Sinkhole — local persistence. Everything lives in this one key on the
// device; nothing is ever sent anywhere.
const KEY = 'goapps.sinkhole.v1';
const BLANK = () => ({
  version: 1,
  coins: 0,
  skins: ['ink'], skin: 'ink',
  level: 1,                 // highest unlocked solo level
  stars: {},                // { levelNumber: 0..3 }
  bestPct: {},              // { levelNumber: best % }
  rush: { played: 0, wins: 0, podiums: 0, best: 0, bestR: 0, kills: 0, history: [] },
  totals: { eaten: 0, objects: 0, time: 0, biggest: 0 },
  daily: {},                // { 'YYYY-MM-DD': { pct, score } }
  settings: { sound: true, haptics: true },
  onboarded: false,
  days: []                  // days played, for the streak
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return BLANK();
    const p = JSON.parse(raw), b = BLANK();
    return { ...b, ...p, rush: { ...b.rush, ...(p.rush || {}) }, totals: { ...b.totals, ...(p.totals || {}) },
             settings: { ...b.settings, ...(p.settings || {}) } };
  } catch (e) { return BLANK(); }
}
let s = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

function today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }

export const Store = {
  get s() { return s; },
  save,
  addCoins(n) { s.coins = Math.max(0, s.coins + Math.round(n)); save(); },
  spend(n) { if (s.coins < n) return false; s.coins -= n; save(); return true; },
  own(id) { return s.skins.includes(id); },
  unlockSkin(id) { if (!s.skins.includes(id)) s.skins.push(id); save(); },
  setSkin(id) { s.skin = id; save(); },
  setSetting(k, v) { s.settings[k] = v; save(); },
  markDay() { const t = today(); if (!s.days.includes(t)) { s.days.push(t); if (s.days.length > 400) s.days.shift(); save(); } },
  streak() {
    const set = new Set(s.days); let n = 0; const d = new Date();
    const k = x => `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`;
    if (!set.has(k(d))) d.setDate(d.getDate() - 1);
    while (set.has(k(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  levelResult(n, stars, pct) {
    const prev = s.stars[n] || 0;
    if (stars > prev) s.stars[n] = stars;
    s.bestPct[n] = Math.max(s.bestPct[n] || 0, Math.round(pct));
    if (stars >= 1 && s.level <= n) s.level = n + 1;
    save();
    return prev;
  },
  starCount() { return Object.values(s.stars).reduce((a, b) => a + b, 0); },
  rushResult(r) {
    const R = s.rush;
    R.played++; if (r.place === 1) R.wins++; if (r.place <= 3) R.podiums++;
    R.best = Math.max(R.best, r.score); R.bestR = Math.max(R.bestR, Math.round(r.maxR)); R.kills += r.kills;
    R.history.push({ score: r.score, place: r.place, at: Date.now() });
    if (R.history.length > 60) R.history.shift();
    save();
  },
  addTotals(objects, secs, maxR) {
    s.totals.objects += objects; s.totals.time += secs; s.totals.biggest = Math.max(s.totals.biggest, Math.round(maxR));
    save();
  },
  dailyResult(key) { return s.daily[key] || null; },
  setDaily(key, v) { s.daily[key] = v; save(); },
  dailyCount() { return Object.keys(s.daily).length; },
  setOnboarded() { s.onboarded = true; save(); },
  reset() { s = BLANK(); save(); }
};
