// Glaze — local persistence. Everything lives in this browser / this device.
const KEY = 'goapps.glaze.v1';
const BLANK = {
  version: 1,
  coins: 0,
  unlocked: 1,                 // highest level the player may open
  levels: {},                  // { n: { stars, best, at } }
  daily: {},                   // { 'YYYY-MM-DD': { moves, par, stars, at } }
  owned: ['celadon'],
  skin: 'celadon',
  totals: { moves: 0, tiles: 0, boards: 0, ms: 0, hints: 0 },
  history: [],                 // last boards: { n, moves, par, stars, at }
  days: [],                    // days with at least one board cleared
  settings: { sound: true, haptics: true },
  tutorial: { swipe: false }
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(BLANK);
    const p = JSON.parse(raw);
    const s = { ...structuredClone(BLANK), ...p };
    s.settings = { ...BLANK.settings, ...(p.settings || {}) };
    s.totals = { ...BLANK.totals, ...(p.totals || {}) };
    s.tutorial = { ...BLANK.tutorial, ...(p.tutorial || {}) };
    if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['celadon'];
    return s;
  } catch (e) { return structuredClone(BLANK); }
}

let state = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

const today = () => new Date().toDateString();

export const Store = {
  get s() { return state; },
  get coins() { return state.coins; },
  get settings() { return state.settings; },
  get unlocked() { return state.unlocked; },
  get skin() { return state.skin; },

  setSetting(k, v) { state.settings[k] = v; save(); },
  addCoins(n) { state.coins = Math.max(0, state.coins + n); save(); },
  spend(n) { if (state.coins < n) return false; state.coins -= n; save(); return true; },
  owns(id) { return state.owned.includes(id); },
  buy(id, price) {
    if (this.owns(id) || !this.spend(price)) return false;
    state.owned.push(id); state.skin = id; save(); return true;
  },
  wear(id) { if (this.owns(id)) { state.skin = id; save(); } },
  tutorialDone(k) { return !!state.tutorial[k]; },
  markTutorial(k) { state.tutorial[k] = true; save(); },

  levelInfo(n) { return state.levels[n] || null; },
  /** Records a cleared board and returns { first, improved }. */
  clear(n, moves, par, stars, tiles, ms) {
    const prev = state.levels[n];
    const first = !prev;
    const improved = !prev || stars > prev.stars;
    state.levels[n] = { stars: Math.max(stars, prev ? prev.stars : 0),
                        best: Math.min(moves, prev ? prev.best : moves), at: Date.now() };
    if (n >= state.unlocked) state.unlocked = n + 1;
    this._played(moves, par, stars, tiles, ms, n);
    return { first, improved, prevStars: prev ? prev.stars : 0 };
  },
  _played(moves, par, stars, tiles, ms, n) {
    const t = state.totals;
    t.moves += moves; t.tiles += tiles; t.boards += 1; t.ms += ms;
    state.history.push({ n, moves, par, stars, at: Date.now() });
    if (state.history.length > 60) state.history = state.history.slice(-60);
    const d = today();
    if (!state.days.includes(d)) { state.days.push(d); if (state.days.length > 400) state.days.shift(); }
    save();
  },
  addTime(ms) { state.totals.ms += ms; save(); },
  usedHint() { state.totals.hints++; save(); },

  dailyResult(key) { return state.daily[key] || null; },
  setDaily(key, moves, par, stars, tiles, ms) {
    const prev = state.daily[key];
    const first = !prev;
    if (!prev || moves < prev.moves) state.daily[key] = { moves, par, stars, at: Date.now() };
    this._played(moves, par, stars, tiles, ms, 0);
    return first;
  },
  dailyCount() { return Object.keys(state.daily).length; },
  /** Consecutive days, ending today or yesterday, with the daily board cleared. */
  dailyStreak() {
    let n = 0; const d = new Date();
    const key = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    if (!state.daily[key(d)]) d.setDate(d.getDate() - 1);
    while (state.daily[key(d)]) { n++; d.setDate(d.getDate() - 1); }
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
  perfectCount() { return Object.values(state.levels).filter(l => l.stars === 3).length; },
  clearedCount() { return Object.keys(state.levels).length; },

  reset() {
    state = structuredClone(BLANK);
    try { localStorage.removeItem(KEY); } catch (e) {}
    save();
  }
};
