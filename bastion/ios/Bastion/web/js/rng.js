// Keepfall — seeded randomness. Castles, wind and the daily siege come from a
// seed, so the same level (or the same date) is the same fight for
// every player on every device.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(str) {
  let h = 2166136261 >>> 0;
  for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function dailySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return { key: `${y}-${m}-${d}`, seed: hash(`keepfall-daily-${y}${m}${d}`) };
}

export const levelSeed = n => hash(`keepfall-level-${n}`);

/** Small helpers bound to one generator. */
export function tools(rng) {
  return {
    rng,
    r: (a, b) => a + rng() * (b - a),
    i: (a, b) => a + Math.floor(rng() * (b - a + 1)),
    pick: arr => arr[Math.floor(rng() * arr.length)],
    chance: p => rng() < p,
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
  };
}

/** Normal-ish noise from a uniform generator (sum of three). */
export const gauss = rng => (rng() + rng() + rng() - 1.5) / 0.5;
