// Grain — everything the game remembers, kept in localStorage on this device.
const KEY = 'grain.save.v1';
const fresh = () => ({
  level: 1, coins: 0, bucket: 'clay', frame: 'drift', owned: ['clay', 'drift'],
  freeHints: 3, freeSpots: 1,
  settings: { sound: true, haptics: true },
  stats: { pictures: 0, grains: 0, buckets: 0, jams: 0, ms: 0, streak: 0, bestStreak: 0,
           dailyDone: {}, dailyStreak: 0, bestDailyStreak: 0, lastDaily: null, history: [] },
  seen: {}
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
  reset() { try { localStorage.removeItem(KEY); } catch (e) {} this.s = fresh(); },
  addCoins(n) { this.s.coins = Math.max(0, this.s.coins + n); this.save(); },
  spend(n) { if (this.s.coins < n) return false; this.s.coins -= n; this.save(); return true; }
};
