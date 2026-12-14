// Versioned local persistence, one namespace per game.
const DEFAULTS = {
  version: 1,
  runs: [],                  // { id, score, metric, accuracy, ms, at, seed, daily }
  settings: { sound: true, haptics: true },
  daily: {}                  // { 'YYYY-MM-DD': { score, at } }
};

export function createStore(gameId) {
  const KEY = `goapps.${gameId}.v1`;
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredClone(DEFAULTS);
      const p = JSON.parse(raw);
      return { ...structuredClone(DEFAULTS), ...p,
               settings: { ...DEFAULTS.settings, ...(p.settings || {}) } };
    } catch (e) { return structuredClone(DEFAULTS); }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  return {
    get all() { return state; },
    get runs() { return state.runs; },
    get settings() { return state.settings; },
    setSetting(k, v) { state.settings[k] = v; persist(); },
    addRun(run) {
      run.id = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      run.at = Date.now();
      state.runs.push(run);
      if (state.runs.length > 1500) state.runs = state.runs.slice(-1500);
      persist();
      return run;
    },
    best() { return state.runs.reduce((a, r) => Math.max(a, r.score), 0); },
    last() { return state.runs[state.runs.length - 1] || null; },
    since(ms) { const t = Date.now() - ms; return state.runs.filter(r => r.at >= t); },
    dailyResult(key) { return state.daily[key] || null; },
    setDaily(key, score) { state.daily[key] = { score, at: Date.now() }; persist(); },
    streak() {
      const days = new Set(state.runs.map(r => new Date(r.at).toDateString()));
      let n = 0; const d = new Date();
      if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
      while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
    reset() { state = structuredClone(DEFAULTS); persist(); }
  };
}
