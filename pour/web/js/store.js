// Pour — local persistence. This file belongs to Pour alone.
const KEY = 'goapps.pour.v1';
const BLANK = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true, showTarget: true },
  missions: {},
  challenges: {},           // { challengeId: { stars, best, runs } }              // { missionId: { at } }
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

  /* --------------------------------------------------------- challenges */
  recordChallenge(id, error, stars) {
    const c = state.challenges[id] || { stars: 0, best: Infinity, runs: 0 };
    const prevBest = c.best, prevStars = c.stars;
    c.runs++;
    if (error < c.best) c.best = error;
    if (stars > c.stars) c.stars = stars;
    state.challenges[id] = c;
    save();
    return { improvedError: error < prevBest, prevBest,
             improvedStars: stars > prevStars, prevStars };
  },
  starsIn(id) { return (state.challenges[id] || {}).stars || 0; },
  bestOn(id) { const c = state.challenges[id]; return c && isFinite(c.best) ? c.best : null; },
  totalStars() { return Object.values(state.challenges).reduce((a, c) => a + (c.stars || 0), 0); },
  challengesDone() { return Object.values(state.challenges).filter(c => c.stars > 0).length; },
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
