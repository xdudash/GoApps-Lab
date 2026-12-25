// Spiral — local persistence. Everything stays on this device.
const KEY = 'goapps.spiral.v1';
const BLANK = () => ({
  version: 1, coins: 0, unlocked: 1, stars: {}, best: {},
  balls: { owned: ['cherry'], on: 'cherry' },
  settings: { sound: true, haptics: true },
  daily: {},            // { key: { best, plays, rewarded } }
  history: [],          // { kind, level, score, won, at }
  stats: { towers: 0, cleared: 0, rings: 0, smashes: 0, bestCombo: 0, falls: 0, secs: 0, bestScore: 0 }
});
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return BLANK();
    const p = JSON.parse(raw), b = BLANK();
    return { ...b, ...p, balls: { ...b.balls, ...(p.balls || {}) }, settings: { ...b.settings, ...(p.settings || {}) },
      stats: { ...b.stats, ...(p.stats || {}) }, stars: p.stars || {}, best: p.best || {}, daily: p.daily || {}, history: p.history || [] };
  } catch (e) { return BLANK(); }
}
let s = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };

export const Store = {
  get s() { return s; },
  get coins() { return s.coins; },
  get settings() { return s.settings; },
  get ball() { return s.balls.on; },
  owns(id) { return s.balls.owned.includes(id); },
  buy(id, price) {
    if (this.owns(id) || s.coins < price) return false;
    s.coins -= price; s.balls.owned.push(id); s.balls.on = id; save(); return true;
  },
  wear(id) { if (this.owns(id)) { s.balls.on = id; save(); } },
  addCoins(n) { s.coins += n; save(); },
  setSetting(k, v) { s.settings[k] = v; save(); },
  starsFor(n) { return s.stars[n] || 0; },
  totalStars() { return Object.values(s.stars).reduce((a, b) => a + b, 0); },
  record(r) {
    r.at = Date.now();
    const st = s.stats;
    st.towers++; st.rings += r.rings || 0; st.smashes += r.smashes || 0; st.secs += Math.round(r.secs || 0);
    st.bestCombo = Math.max(st.bestCombo, r.bestCombo || 0); st.bestScore = Math.max(st.bestScore, r.score || 0);
    if (!r.won && r.kind === 'level') st.falls++;
    const out = { newBest: false, unlocked: false };
    if (r.kind === 'level') {
      if (r.won) {
        st.cleared++;
        if ((r.stars || 0) > (s.stars[r.level] || 0)) s.stars[r.level] = r.stars;
        if (r.level + 1 > s.unlocked) { s.unlocked = r.level + 1; out.unlocked = true; }
      }
      if ((r.score || 0) > (s.best[r.level] || 0)) { s.best[r.level] = r.score; out.newBest = r.won; }
    } else {
      const d = s.daily[r.key] || { best: 0, plays: 0, rewarded: false };
      d.plays++;
      if (r.score > d.best) { d.best = r.score; out.newBest = true; }
      d.done = d.done || r.won;
      s.daily[r.key] = d;
    }
    s.history.push({ kind: r.kind, level: r.level, score: r.score, won: !!r.won, pct: r.pct, at: r.at });
    if (s.history.length > 200) s.history = s.history.slice(-200);
    save();
    return out;
  },
  daily(key) { return s.daily[key] || null; },
  markDailyRewarded(key) { if (s.daily[key]) { s.daily[key].rewarded = true; save(); } },
  dailyCount() { return Object.keys(s.daily).length; },
  streak() {
    const days = new Set(s.history.map(h => new Date(h.at).toDateString()));
    let n = 0; const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  reset() { s = BLANK(); save(); }
};
