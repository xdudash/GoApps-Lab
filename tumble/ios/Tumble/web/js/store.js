// Tumble — everything the game remembers, kept in localStorage on this device.
const KEY = 'tumble.save.v1';

const fresh = () => ({
  level: 1,                 // next level to play
  coins: 0,
  marble: 'glass', belt: 'rubber',
  owned: ['glass', 'rubber'],
  settings: { sound: true, haptics: true, marks: false },
  stats: {
    cleared: 0, jars: 0, marbles: 0, jams: 0, attempts: 0,
    streak: 0, bestStreak: 0, ms: 0, fastest: {},
    dailyDone: {}, dailyStreak: 0, bestDailyStreak: 0, lastDaily: null,
    history: []               // last 30 cleared levels: {n, ms, tries}
  },
  freeHints: 3, freeDocks: 1,
  tries: {},                  // attempts per level until cleared
  seen: {}                    // twist banners already shown
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw), f = fresh();
    return { ...f, ...s, settings: { ...f.settings, ...s.settings }, stats: { ...f.stats, ...s.stats } };
  } catch (e) { return fresh(); }
}

export const Store = {
  s: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (e) {} },
  reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    this.s = fresh();
  },
  addCoins(n) { this.s.coins = Math.max(0, this.s.coins + n); this.save(); },
  spend(n) { if (this.s.coins < n) return false; this.s.coins -= n; this.save(); return true; }
};
