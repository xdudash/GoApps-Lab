// Rally — local persistence. Everything lives in this browser / this app's
// storage and nowhere else. A corrupted or missing save starts fresh.
const KEY = 'goapps.rally.v1';
const BLANK = {
  version: 1,
  unlocked: 1,               // highest level you may play
  stars: {},                 // { level: 0..3 }
  coins: 0,
  skin: 'coral', owned: ['coral'],
  settings: { sound: true, haptics: true },
  stats: { rounds: 0, wins: 0, gathered: 0, absorbed: 0, best: 0, time: 0, coinsEarned: 0 },
  history: [],               // last rounds: { n, size, place, at }
  daily: {},                 // { 'YYYY-MM-DD': { best, place, rewarded } }
  seenTips: {}
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(BLANK);
    const p = JSON.parse(raw);
    return { ...structuredClone(BLANK), ...p,
      settings: { ...BLANK.settings, ...(p.settings || {}) },
      stats: { ...BLANK.stats, ...(p.stats || {}) } };
  } catch (e) { return structuredClone(BLANK); }
}

let s = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };

export const Store = {
  get data() { return s; },
  get settings() { return s.settings; },
  setSetting(k, v) { s.settings[k] = v; save(); },
  starsFor(n) { return s.stars[n] || 0; },
  totalStars() { return Object.values(s.stars).reduce((a, b) => a + b, 0); },
  addCoins(n) { s.coins += n; if (n > 0) s.stats.coinsEarned += n; save(); },
  buy(skin) {
    if (s.owned.includes(skin.id) || s.coins < skin.price) return false;
    s.coins -= skin.price; s.owned.push(skin.id); s.skin = skin.id; save(); return true;
  },
  wear(id) { if (s.owned.includes(id)) { s.skin = id; save(); } },
  tipSeen(k) { return !!s.seenTips[k]; },
  markTip(k) { s.seenTips[k] = 1; save(); },

  /** Records a finished round; returns { coins, firstClear }. */
  record(spec, res) {
    const st = s.stats;
    st.rounds++; st.time += Math.round(res.time);
    if (res.place === 1 && spec.bots > 0) st.wins++;
    st.gathered += res.peak; st.absorbed += res.absorbed;
    st.best = Math.max(st.best, res.peak);
    s.history.push({ n: spec.n, size: res.size, peak: res.peak, place: res.place, daily: !!spec.daily, at: Date.now() });
    if (s.history.length > 60) s.history = s.history.slice(-60);
    let firstClear = false;
    if (!spec.daily && res.passed) {
      if ((s.stars[spec.n] || 0) === 0) firstClear = true;
      s.stars[spec.n] = Math.max(s.stars[spec.n] || 0, res.stars);
      if (spec.n >= s.unlocked) s.unlocked = spec.n + 1;
    }
    if (spec.daily) {
      const d = s.daily[spec.key] || { best: 0, place: 99, rewarded: false };
      d.best = Math.max(d.best, res.peak); d.place = Math.min(d.place, res.place);
      s.daily[spec.key] = d;
    }
    save();
    return { firstClear };
  },
  dailyFor(key) { return s.daily[key] || null; },
  markDailyReward(key) { if (s.daily[key]) { s.daily[key].rewarded = true; save(); } },
  dailyStreak() {
    let n = 0; const d = new Date();
    const k = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    if (!s.daily[k(d)]) d.setDate(d.getDate() - 1);
    while (s.daily[k(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  reset() { s = structuredClone(BLANK); save(); }
};
