// Flags — local persistence. This file belongs to Flags alone.
const KEY = 'goapps.flags.v1';
const BLANK = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true },
  missions: {},              // { missionId: { at } }
  progress: {},              // { country: { seen, ok, streak, last } }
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
  /** A Europe-only best is not comparable with a whole-world best. */
  bestIn(mode, region) {
    return state.runs.reduce((a, r) =>
      ((r.mode || mode) === mode && (r.region || 'All') === region)
        ? Math.max(a, r.score) : a, 0);
  },
  missionDone(id) { return !!state.missions[id]; },
  completeMission(id) {
    if (state.missions[id]) return false;
    state.missions[id] = { at: Date.now() };
    persistMissions();
    return true;
  },
  missionCount() { return Object.keys(state.missions).length; },

  /* ---------------------------------------------------------- learning */
  /** A country is counted as learned after three correct answers in a row:
   *  one lucky guess is not knowledge, and the third removes most of the luck. */
  recordAnswer(country, ok) {
    const p = state.progress[country] || { seen: 0, ok: 0, streak: 0, last: 0 };
    p.seen++;
    if (ok) { p.ok++; p.streak++; } else { p.streak = 0; }
    p.last = Date.now();
    state.progress[country] = p;
    save();
  },
  progressFor(country) { return state.progress[country] || null; },
  learnedCount() {
    return Object.values(state.progress).filter(p => p.streak >= 3).length;
  },
  seenCount() { return Object.keys(state.progress).length; },

  /** Weakest first: countries answered wrong most often, then rarely seen ones.
   *  A drill that repeats what you already know is a waste of the session. */
  weakest(names, n) {
    const scored = names.map(name => {
      const p = state.progress[name];
      if (!p) return { name, w: 0.55 };                 // unseen: worth asking
      const rate = p.ok / Math.max(1, p.seen);
      const recency = Math.min(1, (Date.now() - p.last) / (7 * 864e5));
      return { name, w: (1 - rate) + (p.streak >= 3 ? -0.4 : 0.1) + recency * 0.2 };
    });
    scored.sort((a, b) => b.w - a.w);
    return scored.slice(0, n).map(x => x.name);
  },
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
