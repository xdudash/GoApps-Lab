// Surge — local persistence. Everything lives in this browser / this app's
// storage and nowhere else. A corrupted or missing save starts fresh.
const KEY = 'goapps.surge.v1';
const BLANK = {
  version: 1, unlocked: 1, stars: {}, coins: 0,
  skin: 'sunny', owned: ['sunny'],
  up: { rate: 1, armor: 1, champ: 1 },
  settings: { sound: true, haptics: true },
  stats: { battles: 0, wins: 0, fired: 0, made: 0, killed: 0, champs: 0, peak: 0, time: 0, coinsEarned: 0 },
  history: [], daily: {}, seenTips: {}
};
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(BLANK);
    const p = JSON.parse(raw);
    return { ...structuredClone(BLANK), ...p, up: { ...BLANK.up, ...(p.up || {}) },
      settings: { ...BLANK.settings, ...(p.settings || {}) }, stats: { ...BLANK.stats, ...(p.stats || {}) } };
  } catch (e) { return structuredClone(BLANK); }
}
let s = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
const k = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;

export const Store = {
  get data() { return s; },
  get settings() { return s.settings; },
  setSetting(key, v) { s.settings[key] = v; save(); },
  starsFor(n) { return s.stars[n] || 0; },
  totalStars() { return Object.values(s.stars).reduce((a, b) => a + b, 0); },
  addCoins(n) { s.coins += n; if (n > 0) s.stats.coinsEarned += n; save(); },
  spend(n) { if (s.coins < n) return false; s.coins -= n; save(); return true; },
  buySkin(sk) { if (s.owned.includes(sk.id) || s.coins < sk.price) return false; s.coins -= sk.price; s.owned.push(sk.id); s.skin = sk.id; save(); return true; },
  wear(id) { if (s.owned.includes(id)) { s.skin = id; save(); } },
  upgrade(u) {
    const l = s.up[u.id]; if (l >= u.max) return false;
    const price = u.cost(l);
    if (s.coins < price) return false;
    s.coins -= price; s.up[u.id] = l + 1; save(); return true;
  },
  tipSeen(key) { return !!s.seenTips[key]; },
  markTip(key) { s.seenTips[key] = 1; save(); },
  record(spec, r) {
    const st = s.stats;
    st.battles++; if (r.won) st.wins++;
    st.fired += r.fired; st.made += r.made; st.killed += r.killed; st.champs += r.champs;
    st.peak = Math.max(st.peak, r.peak); st.time += Math.round(r.time);
    s.history.push({ n: spec.n, won: r.won, made: r.made, daily: !!spec.daily, at: Date.now() });
    if (s.history.length > 60) s.history = s.history.slice(-60);
    let firstClear = false;
    if (!spec.daily && r.won) {
      if (!s.stars[spec.n]) firstClear = true;
      s.stars[spec.n] = Math.max(s.stars[spec.n] || 0, r.stars);
      if (spec.n >= s.unlocked) s.unlocked = spec.n + 1;
    }
    if (spec.daily) {
      const d = s.daily[spec.key] || { won: false, best: 0, rewarded: false };
      d.won = d.won || r.won; d.best = Math.max(d.best, r.made);
      s.daily[spec.key] = d;
    }
    save();
    return { firstClear };
  },
  dailyFor(key) { return s.daily[key] || null; },
  markDailyReward(key) { if (s.daily[key]) { s.daily[key].rewarded = true; save(); } },
  dailyStreak() {
    let n = 0; const d = new Date();
    if (!s.daily[k(d)]) d.setDate(d.getDate() - 1);
    while (s.daily[k(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  reset() { s = structuredClone(BLANK); save(); try { localStorage.removeItem('goapps.surge.levels.v1'); } catch (e) {} }
};
