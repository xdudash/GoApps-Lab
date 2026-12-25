// Tally — local persistence. Everything lives on this device.
const KEY = 'goapps.tally.v1';
const BLANK = {
  version: 1,
  coins: 0,
  unlocked: 1,
  levels: {},                  // { n: { stars, bestLen, at } }
  daily: {},                   // { 'YYYY-MM-DD': { score, finished, at } }
  endless: [],                 // last runs: { score, dist, at }
  owned: ['ion'],
  skin: 'ion',
  totals: { runs: 0, broken: 0, spent: 0, balls: 0, longest: 0, ms: 0, dist: 0 },
  best: { score: 0, dist: 0 },
  days: [],
  settings: { sound: true, haptics: true },
  tutorial: { steer: false },
  welcomed: false
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(BLANK);
    const p = JSON.parse(raw);
    const s = { ...structuredClone(BLANK), ...p };
    s.settings = { ...BLANK.settings, ...(p.settings || {}) };
    s.totals = { ...BLANK.totals, ...(p.totals || {}) };
    s.best = { ...BLANK.best, ...(p.best || {}) };
    s.tutorial = { ...BLANK.tutorial, ...(p.tutorial || {}) };
    if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['ion'];
    return s;
  } catch (e) { return structuredClone(BLANK); }
}

let state = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
const dkey = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

export const Store = {
  get s() { return state; },
  get coins() { return state.coins; },
  get settings() { return state.settings; },
  get unlocked() { return state.unlocked; },
  get skin() { return state.skin; },
  setSetting(k, v) { state.settings[k] = v; save(); },
  welcome(n) { if (!state.welcomed) { state.welcomed = true; state.coins += n; save(); } },
  addCoins(n) { state.coins = Math.max(0, state.coins + n); save(); },
  owns(id) { return state.owned.includes(id); },
  buy(id, price) {
    if (this.owns(id) || state.coins < price) return false;
    state.coins -= price; state.owned.push(id); state.skin = id; save(); return true;
  },
  wear(id) { if (this.owns(id)) { state.skin = id; save(); } },
  tutorialDone(k) { return !!state.tutorial[k]; },
  markTutorial(k) { state.tutorial[k] = true; save(); },

  /** Every finished run, whatever the mode, feeds the totals. */
  played(g, ms) {
    const t = state.totals;
    t.runs++; t.broken += g.broken; t.spent += g.spent; t.longest = Math.max(t.longest, g.maxLen);
    t.ms += ms; t.dist += Math.floor(g.hy);
    const d = new Date().toDateString();
    if (!state.days.includes(d)) { state.days.push(d); if (state.days.length > 400) state.days.shift(); }
    save();
  },
  levelInfo(n) { return state.levels[n] || null; },
  clearLevel(n, stars, len) {
    const prev = state.levels[n];
    state.levels[n] = { stars: Math.max(stars, prev ? prev.stars : 0), bestLen: Math.max(len, prev ? prev.bestLen : 0), at: Date.now() };
    if (n >= state.unlocked) state.unlocked = n + 1;
    save();
    return { first: !prev, prevStars: prev ? prev.stars : 0 };
  },
  endlessRun(score, dist) {
    const prev = { ...state.best };
    state.endless.push({ score, dist, at: Date.now() });
    if (state.endless.length > 60) state.endless = state.endless.slice(-60);
    state.best.score = Math.max(state.best.score, score);
    state.best.dist = Math.max(state.best.dist, dist);
    save();
    return { bestScore: score > prev.score, bestDist: dist > prev.dist, prev };
  },
  dailyResult(key) { return state.daily[key] || null; },
  setDaily(key, score, finished) {
    const prev = state.daily[key];
    if (!prev || score > prev.score) state.daily[key] = { score, finished: finished || (prev && prev.finished) || false, at: Date.now() };
    save();
    return !prev;
  },
  dailyCount() { return Object.keys(state.daily).length; },
  dailyStreak() {
    let n = 0; const d = new Date();
    if (!state.daily[dkey(d)]) d.setDate(d.getDate() - 1);
    while (state.daily[dkey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  dayStreak() {
    const days = new Set(state.days);
    let n = 0; const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  totalStars() { return Object.values(state.levels).reduce((a, l) => a + l.stars, 0); },
  clearedCount() { return Object.keys(state.levels).length; },
  reset() { state = structuredClone(BLANK); try { localStorage.removeItem(KEY); } catch (e) {} save(); }
};
