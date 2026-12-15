// The 24 figures, in four chapters of six.
//
// A figure is a family, a seed and a few parameters, so it is the same outline
// for every player — which is what makes an error on it worth comparing. The
// star thresholds are errors, not times: cutting is not a race.

import { mulberry32 } from './rng.js';

export const CHAPTERS = [
  { id: 1, name: 'Plain',     note: 'Convex and nearly symmetrical. Learn to see the balance.', needs: 0 },
  { id: 2, name: 'Lobed',     note: 'Arms and bulges. The middle is not where it looks.',       needs: 6 },
  { id: 3, name: 'Pierced',   note: 'Holes. Empty space counts for nothing and changes everything.', needs: 16 },
  { id: 4, name: 'Awkward',   note: 'Long, thin and off balance.',                              needs: 30 }
];

/** id, name, chapter, family, seed, and the error in percent for three stars. */
export const FIGURES = [
  { id: 'f1',  n: 'Disc',       ch: 1, fam: 'convex',  seed: 101, star: 0.8 },
  { id: 'f2',  n: 'Pebble',     ch: 1, fam: 'blob',    seed: 102, star: 0.9 },
  { id: 'f3',  n: 'Shield',     ch: 1, fam: 'convex',  seed: 103, star: 1.0 },
  { id: 'f4',  n: 'Egg',        ch: 1, fam: 'egg',     seed: 104, star: 1.0 },
  { id: 'f5',  n: 'Drop',       ch: 1, fam: 'drop',    seed: 105, star: 1.2 },
  { id: 'f6',  n: 'Slab',       ch: 1, fam: 'bar',     seed: 106, star: 1.2 },

  { id: 'f7',  n: 'Clover',     ch: 2, fam: 'lobed',   seed: 201, star: 1.3 },
  { id: 'f8',  n: 'Three Arms', ch: 2, fam: 'lobed',   seed: 202, star: 1.4 },
  { id: 'f9',  n: 'Starfish',   ch: 2, fam: 'star',    seed: 203, star: 1.5 },
  { id: 'f10', n: 'Fan',        ch: 2, fam: 'fan',     seed: 204, star: 1.5 },
  { id: 'f11', n: 'Hook',       ch: 2, fam: 'hook',    seed: 205, star: 1.7 },
  { id: 'f12', n: 'Crown',      ch: 2, fam: 'star',    seed: 206, star: 1.7 },

  { id: 'f13', n: 'One Hole',   ch: 3, fam: 'pierced', seed: 301, star: 1.6 },
  { id: 'f14', n: 'Off Centre', ch: 3, fam: 'pierced', seed: 302, star: 1.8 },
  { id: 'f15', n: 'Ring',       ch: 3, fam: 'ring',    seed: 303, star: 1.8 },
  { id: 'f16', n: 'Two Holes',  ch: 3, fam: 'twin',    seed: 304, star: 2.0 },
  { id: 'f17', n: 'Crescent',   ch: 3, fam: 'crescent',seed: 305, star: 2.2 },
  { id: 'f18', n: 'Sieve',      ch: 3, fam: 'sieve',   seed: 306, star: 2.3 },

  { id: 'f19', n: 'Long Bar',   ch: 4, fam: 'bar',     seed: 401, star: 2.0 },
  { id: 'f20', n: 'Dumbbell',   ch: 4, fam: 'dumbbell',seed: 402, star: 2.2 },
  { id: 'f21', n: 'Comma',      ch: 4, fam: 'hook',    seed: 403, star: 2.4 },
  { id: 'f22', n: 'Shards',     ch: 4, fam: 'sieve',   seed: 404, star: 2.6 },
  { id: 'f23', n: 'Antenna',    ch: 4, fam: 'dumbbell',seed: 405, star: 2.8 },
  { id: 'f24', n: 'Last Cut',   ch: 4, fam: 'crescent',seed: 406, star: 3.0 }
];

export const figureById = id => FIGURES.find(f => f.id === id);
export const figuresIn = ch => FIGURES.filter(f => f.ch === ch);

/** [three, two, one] as error fractions. */
export const starTargets = fig =>
  [fig.star / 100, fig.star / 100 * 2.6, fig.star / 100 * 6];

export function starsFor(err, t) {
  if (!isFinite(err)) return 0;
  if (err <= t[0]) return 3;
  if (err <= t[1]) return 2;
  if (err <= t[2]) return 1;
  return 0;
}

/* ------------------------------------------------------------- outlines */

const ring = (n, r) => {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2;
    const rr = typeof r === 'function' ? r(a, k) : r;
    out.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
  }
  return out;
};

const hole = (cx, cy, rad, n = 14) =>
  ring(n, rad).map(p => ({ x: p.x + cx, y: p.y + cy })).reverse();

/** Builds the outline for a figure, or for a random shape of that family. */
export function makeShape(fam, rng) {
  const j = (s = 1) => (rng() - 0.5) * 2 * s;
  const holes = [];
  let outer;

  switch (fam) {
    case 'convex':
      outer = ring(11 + Math.floor(rng() * 4), a => 0.66 + Math.sin(a * 2 + rng()) * 0.03 + j(0.02));
      break;
    case 'blob':
      outer = ring(22, a => 0.60 + 0.10 * Math.sin(a * 2 + 1.1) + 0.06 * Math.sin(a * 3 + 2.4) + j(0.012));
      break;
    case 'egg': {
      const k = 0.26 + rng() * 0.14, tilt = rng() * Math.PI * 2;
      outer = ring(30, a => 0.60 * (1 + k * Math.cos(a + tilt)));
      break;
    }
    case 'drop': {
      const tilt = rng() * Math.PI * 2;
      outer = ring(34, a => 0.58 * (1 + 0.42 * Math.cos(a + tilt) * Math.abs(Math.cos((a + tilt) / 2))));
      break;
    }
    case 'bar': {
      // a rounded rectangle, its proportions and tilt from the seed
      const hw = 0.80 + rng() * 0.14, hh = 0.22 + rng() * 0.18, tilt = (rng() - 0.5) * 0.9;
      outer = ring(30, a => {
        const t = a + tilt;
        return 1 / Math.max(Math.abs(Math.cos(t)) / hw, Math.abs(Math.sin(t)) / hh);
      });
      break;
    }
    case 'lobed': {
      const lobes = 3 + Math.floor(rng() * 2);
      outer = ring(40, a => 0.42 + 0.30 * Math.abs(Math.sin(a * lobes / 2 + rng())));
      break;
    }
    case 'star': {
      const pts = 5 + Math.floor(rng() * 3);
      outer = ring(pts * 8, a => 0.40 + 0.32 * Math.pow(Math.abs(Math.cos(a * pts / 2)), 1.4));
      break;
    }
    case 'fan': {
      const wide = 0.72 + rng() * 0.14, thin = 0.28 + rng() * 0.12, tilt = rng() * Math.PI * 2;
      outer = ring(38, a => (Math.cos(a + tilt) > 0 ? wide : thin) * (1 + 0.08 * Math.sin(a * 4)));
      break;
    }
    case 'hook': {
      const bite = 0.4 + rng() * 0.5, tilt = rng() * Math.PI * 2;
      outer = ring(44, a => 0.32 + 0.46 * Math.pow(Math.max(0, Math.cos((a + tilt) * 0.5 - bite)), 1.6));
      break;
    }
    case 'pierced':
      outer = ring(22, a => 0.64 + 0.07 * Math.sin(a * 2 + 0.6));
      holes.push(hole(j(0.22), j(0.22), 0.16 + rng() * 0.08));
      break;
    case 'ring':
      outer = ring(28, 0.70);
      holes.push(hole(0, 0, 0.34 + rng() * 0.06, 22));
      break;
    case 'twin':
      outer = ring(24, a => 0.66 + 0.06 * Math.sin(a * 3));
      holes.push(hole(-0.26 + j(0.05), j(0.1), 0.15));
      holes.push(hole(0.28 + j(0.05), j(0.1), 0.11));
      break;
    case 'crescent':
      outer = ring(30, 0.70);
      holes.push(hole(0.28 + j(0.03), j(0.05), 0.40, 24));
      break;
    case 'sieve':
      outer = ring(24, a => 0.68 + 0.05 * Math.sin(a * 4 + 1));
      for (let k = 0; k < 4; k++) {
        holes.push(hole(-0.34 + 0.24 * k + j(0.04), j(0.30), 0.09 + rng() * 0.04, 10));
      }
      break;
    case 'dumbbell': {
      // two weights joined by a waist; the seed sets how thin the waist is
      const waist = 0.20 + rng() * 0.16, ends = 0.48 + rng() * 0.16, tilt = (rng() - 0.5) * 1.2;
      outer = ring(52, a => waist + ends * Math.pow(Math.abs(Math.cos(a + tilt)), 3));
      break;
    }
    default:
      outer = ring(16, 0.62);
  }
  // Every figure is scaled to the same bounding radius, so a shape whose
  // formula happens to be small is not also small on screen — the challenge
  // should come from the outline, never from how much of the canvas it uses.
  let max = 0;
  for (const p of outer) max = Math.max(max, Math.hypot(p.x, p.y));
  const k = max > 0 ? 0.72 / max : 1;
  const scale = p => ({ x: p.x * k, y: p.y * k });
  return { fam, outer: outer.map(scale), holes: holes.map(h => h.map(scale)) };
}

/** The outline of a figure: the same one every time. */
export const shapeFor = fig => makeShape(fig.fam, mulberry32(fig.seed));
