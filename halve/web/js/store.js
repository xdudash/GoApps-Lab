// Halve — local persistence. This file belongs to Halve alone.
const KEY = 'goapps.halve.v1';
const BLANK = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true, perfect: true },
  missions: {},
  figures: {},               // { figureId: { stars, best, runs } }              // { missionId: { at } }
  purchases: { removeAds: false },
  consent: null
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(BLANK);
    const p = JSON.parse(raw);
    return { ...structuredClone(BLANK), ...p,
             settings: { ...BLANK.settings, ...(p.settings || {}) },
             purchases: { ...BLANK.purchases, ...(p.purchases || {}) } };
  } catch (e) { return structuredClone(BLANK); }
}

let state = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
const persistMissions = save;

export const Store = {
  get settings() { return state.settings; },
  get purchases() { return state.purchases; },
  get consent() { return state.consent; },
  get runs() { return state.runs; },

  setSetting(k, v) { state.settings[k] = v; save(); },
  setConsent(v) { state.consent = v; save(); },
  setPurchase(k, v) { state.purchases[k] = v; save(); },

  addRun(run) {
    run.at = Date.now();
    state.runs.push(run);
    if (state.runs.length > 1200) state.runs = state.runs.slice(-1200);
    save();
    return run;
  },
  /** Best overall, or best in one mode. Runs saved before modes existed have
   *  no mode field and count toward the first mode. */
  best(mode) {
    return state.runs.reduce(
      (a, r) => (!mode || (r.mode || mode) === mode) ? Math.max(a, r.score) : a, 0);
  },
  runsIn(mode) { return state.runs.filter(r => !mode || (r.mode || mode) === mode); },
  missionDone(id) { return !!state.missions[id]; },
  completeMission(id) {
    if (state.missions[id]) return false;
    state.missions[id] = { at: Date.now() };
    persistMissions();
    return true;
  },
  missionCount() { return Object.keys(state.missions).length; },

  /* ------------------------------------------------------------ figures */
  /** Records an attempt at a figure. Returns what improved, for the result. */
  recordFigure(id, error, stars) {
    const f = state.figures[id] || { stars: 0, best: Infinity, runs: 0 };
    const prevBest = f.best, prevStars = f.stars;
    f.runs++;
    if (error < f.best) f.best = error;
    if (stars > f.stars) f.stars = stars;
    state.figures[id] = f;
    save();
    return { improvedError: error < prevBest, prevBest,
             improvedStars: stars > prevStars, prevStars };
  },
  starsIn(id) { return (state.figures[id] || {}).stars || 0; },
  bestOn(id) { const f = state.figures[id]; return f && isFinite(f.best) ? f.best : null; },
  totalStars() { return Object.values(state.figures).reduce((a, f) => a + (f.stars || 0), 0); },
  figuresCut() { return Object.values(state.figures).filter(f => f.stars > 0).length; },
  last() { return state.runs[state.runs.length - 1] || null; },
  since(ms) { const t = Date.now() - ms; return state.runs.filter(r => r.at >= t); },
  dailyResult(key) { return state.daily[key] || null; },
  dailyCount() { return Object.keys(state.daily).length; },
  setDaily(key, score) { state.daily[key] = { score, at: Date.now() }; save(); },
  streak() {
    const days = new Set(state.runs.map(r => new Date(r.at).toDateString()));
    let n = 0; const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  reset() { state = structuredClone(BLANK); save(); }
};
