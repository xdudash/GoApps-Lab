// A seeded generator, so a day, an auction or a whole career can be replayed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A normal-ish number: mean 0, standard deviation 1. */
export function gauss(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/** Weighted pick: each entry needs a `weight`. */
export function weighted(rng, list) {
  const total = list.reduce((a, x) => a + (x.weight || 1), 0);
  let r = rng() * total;
  for (const x of list) { r -= (x.weight || 1); if (r <= 0) return x; }
  return list[list.length - 1];
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const round = (v, to = 1) => Math.round(v / to) * to;
