// Versioned local persistence. Schema is versioned from the first release so a
// later migration never silently drops a user's history.
const KEY = 'flickshot.v1';

const DEFAULTS = {
  version: 1,
  runs: [],                 // { id, mode, score, accuracy, metric, ms, at, seed, daily }
  settings: { sound: true, haptics: true, size: 100 },
  daily: {}                 // { 'YYYY-MM-DD': { score, at } }
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(DEFAULTS), ...parsed,
             settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) } };
  } catch (e) {
    return structuredClone(DEFAULTS);
  }
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
}

export const store = {
  get all() { return state; },
  get settings() { return state.settings; },

  setSetting(k, v) { state.settings[k] = v; persist(); },

  addRun(run) {
    run.id = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    run.at = Date.now();
    state.runs.push(run);
    if (state.runs.length > 2000) state.runs = state.runs.slice(-2000);
    persist();
    return run;
  },

  runsFor(mode) { return state.runs.filter(r => r.mode === mode); },

  bestFor(mode) {
    return this.runsFor(mode).reduce((a, r) => Math.max(a, r.score), 0);
  },

  bests() {
    const out = {};
    for (const r of state.runs) out[r.mode] = Math.max(out[r.mode] || 0, r.score);
    return out;
  },

  lastRun() { return state.runs[state.runs.length - 1] || null; },

  runsSince(ms) {
    const t = Date.now() - ms;
    return state.runs.filter(r => r.at >= t);
  },

  dailyDone(key) { return !!state.daily[key]; },
  dailyResult(key) { return state.daily[key] || null; },
  setDaily(key, score) { state.daily[key] = { score, at: Date.now() }; persist(); },

  /** Consecutive calendar days with at least one run, counting back from today. */
  streak() {
    const days = new Set(state.runs.map(r => new Date(r.at).toDateString()));
    let n = 0;
    const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },

  reset() { state = structuredClone(DEFAULTS); persist(); }
};
