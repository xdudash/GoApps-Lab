// Halve — local persistence. This file belongs to Halve alone.
const KEY = 'goapps.halve.v1';
const BLANK = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true },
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
  best() { return state.runs.reduce((a, r) => Math.max(a, r.score), 0); },
  last() { return state.runs[state.runs.length - 1] || null; },
  since(ms) { const t = Date.now() - ms; return state.runs.filter(r => r.at >= t); },
  dailyResult(key) { return state.daily[key] || null; },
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
