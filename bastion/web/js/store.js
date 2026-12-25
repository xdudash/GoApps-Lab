// Keepfall — local persistence. One key on this device; nothing is ever sent.
import { STARTERS } from './data.js';
const KEY = 'goapps.keepfall.v1';
const BLANK = () => ({
  version: 1, coins: 0,
  units: STARTERS.slice(), squad: STARTERS.slice(),
  banners: ['royal'], banner: 'royal',
  level: 1, stars: {},
  stats: { played: 0, won: 0, lost: 0, shots: 0, broken: 0, toppled: 0, bestRounds: 0, streak: 0, bestStreak: 0, history: [] },
  daily: {}, settings: { sound: true, haptics: true }, onboarded: false, days: []
});
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return BLANK();
    const p = JSON.parse(raw), b = BLANK();
    return { ...b, ...p, stats: { ...b.stats, ...(p.stats || {}) }, settings: { ...b.settings, ...(p.settings || {}) } };
  } catch (e) { return BLANK(); }
}
let s = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export const Store = {
  get s() { return s; }, save,
  addCoins(n) { s.coins = Math.max(0, s.coins + Math.round(n)); save(); },
  spend(n) { if (s.coins < n) return false; s.coins -= n; save(); return true; },
  hasUnit: id => s.units.includes(id),
  addUnit(id) { if (!s.units.includes(id)) s.units.push(id); save(); },
  setSquad(list) { s.squad = list.slice(0, 3); save(); },
  hasBanner: id => s.banners.includes(id),
  addBanner(id) { if (!s.banners.includes(id)) s.banners.push(id); save(); },
  setBanner(id) { s.banner = id; save(); },
  setSetting(k, v) { s.settings[k] = v; save(); },
  setOnboarded() { s.onboarded = true; save(); },
  markDay() { const t = dayKey(new Date()); if (!s.days.includes(t)) { s.days.push(t); if (s.days.length > 400) s.days.shift(); save(); } },
  streakDays() {
    const set = new Set(s.days); let n = 0; const d = new Date();
    if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  levelResult(n, stars) {
    const prev = s.stars[n] || 0;
    if (stars > prev) s.stars[n] = stars;
    if (stars > 0 && s.level <= n) s.level = n + 1;
    save(); return prev;
  },
  starCount: () => Object.values(s.stars).reduce((a, b) => a + b, 0),
  match(r) {
    const S = s.stats;
    S.played++; S.shots += r.shots; S.broken += r.broken;
    if (r.won) { S.won++; S.toppled++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
                 S.bestRounds = S.bestRounds ? Math.min(S.bestRounds, r.rounds) : r.rounds; }
    else { S.lost++; S.streak = 0; }
    S.history.push({ won: r.won, rounds: r.rounds, broken: r.broken, at: Date.now() });
    if (S.history.length > 60) S.history.shift();
    save();
  },
  dailyResult: k => s.daily[k] || null,
  setDaily(k, v) { s.daily[k] = v; save(); },
  dailyCount: () => Object.keys(s.daily).length,
  reset() { s = BLANK(); save(); }
};
