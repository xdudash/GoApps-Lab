// Claim — local persistence. Everything lives in this browser / this device.
const KEY = 'goapps.claim.v1';
const BLANK = () => ({
  version: 1,
  coins: 0,
  unlocked: 1,             // highest level the player may start
  stars: {},               // { level: 1..3 }
  skins: { owned: ['ember'], on: 'ember' },
  settings: { sound: true, haptics: true },
  tutorialDone: false,
  daily: {},               // { 'YYYY-MM-DD': { best, at, rewarded } }
  history: [],             // last rounds: { kind, level, pct, won, at, secs }
  stats: { rounds: 0, wins: 0, kos: 0, cells: 0, bestPct: 0, deaths: 0, secs: 0, gems: 0 }
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return BLANK();
    const p = JSON.parse(raw), b = BLANK();
    return { ...b, ...p,
      skins: { ...b.skins, ...(p.skins || {}) },
      settings: { ...b.settings, ...(p.settings || {}) },
      stats: { ...b.stats, ...(p.stats || {}) },
      stars: p.stars || {}, daily: p.daily || {}, history: p.history || [] };
  } catch (e) { return BLANK(); }
}

let s = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };

export const Store = {
  get s() { return s; },
  get coins() { return s.coins; },
  get settings() { return s.settings; },
  get skin() { return s.skins.on; },
  owns(id) { return s.skins.owned.includes(id); },
  buy(id, price) {
    if (this.owns(id) || s.coins < price) return false;
    s.coins -= price; s.skins.owned.push(id); s.skins.on = id; save(); return true;
  },
  wear(id) { if (this.owns(id)) { s.skins.on = id; save(); } },
  addCoins(n) { s.coins += n; save(); },
  setSetting(k, v) { s.settings[k] = v; save(); },
  tutorialDone() { s.tutorialDone = true; save(); },
  starsFor(n) { return s.stars[n] || 0; },
  totalStars() { return Object.values(s.stars).reduce((a, b) => a + b, 0); },

  /** One finished round, level or daily. Returns what changed. */
  record(r) {
    r.at = Date.now();
    const st = s.stats;
    st.rounds++; st.kos += r.kos || 0; st.cells += r.cells || 0; st.gems += r.gems || 0;
    st.secs += Math.round(r.secs || 0);
    st.bestPct = Math.max(st.bestPct, r.peak || 0);
    if (r.died) st.deaths++;
    const out = { newBest: false, unlocked: false, starsBefore: 0 };
    if (r.kind === 'level') {
      out.starsBefore = s.stars[r.level] || 0;
      if (r.won) {
        st.wins++;
        if ((r.stars || 0) > out.starsBefore) s.stars[r.level] = r.stars;
        if (r.level + 1 > s.unlocked) { s.unlocked = r.level + 1; out.unlocked = true; }
      }
    } else if (r.kind === 'daily') {
      const d = s.daily[r.key] || { best: 0, plays: 0, rewarded: false };
      d.plays++;
      if (r.peak > d.best) { d.best = r.peak; out.newBest = true; }
      d.at = Date.now();
      s.daily[r.key] = d;
    }
    s.history.push({ kind: r.kind, level: r.level, pct: r.peak, won: !!r.won, at: r.at, secs: r.secs });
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
