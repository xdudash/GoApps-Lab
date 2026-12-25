// Spiral — towers. Each ring has 12 segments: 0 stone, 1 gap, 2 hazard.
// Levels 1-10 are laid out by hand, one idea each. From 11 on, towers come
// from a seed, so level n is always the same tower; the curve rises slowly
// and is capped, and every generated ring is checked for fairness.
import { mulberry32, hash } from './rng.js';

export const SEG = 12;
const STEP = Math.PI * 2 / SEG;

/** gap: [start, length] (or a list of them), haz: segment indexes, spin: rad/s */
function ring(gap, haz = [], spin = 0) {
  const segs = new Uint8Array(SEG);
  const gaps = Array.isArray(gap[0]) ? gap : [gap];
  for (const [s, l] of gaps) for (let k = 0; k < l; k++) segs[(s + k) % SEG] = 1;
  for (const h of haz) if (!segs[h % SEG]) segs[h % SEG] = 2;
  return { segs, spin, rot: 0 };
}

const HAND = [
  // 1 · turn the tower, fall through the gap
  { tutorial: true, rings: [[0, 3], [4, 3], [8, 3], [2, 3], [6, 3], [10, 3], [1, 3], [5, 3]].map(g => ring(g)) },
  // 2 · the first dark segments
  { rings: [ring([0, 3]), ring([5, 3]), ring([9, 3], [3]), ring([3, 3]), ring([7, 3], [1, 2]), ring([0, 3]),
            ring([6, 3], [0, 11]), ring([10, 3]), ring([2, 3], [7, 8]), ring([8, 3])] },
  // 3 · narrower gaps
  { rings: [ring([0, 3]), ring([6, 2], [1, 2]), ring([10, 3], [4]), ring([3, 2], [8, 9]), ring([8, 3], [1]),
            ring([0, 2], [5, 6]), ring([5, 3]), ring([9, 2], [2, 3]), ring([2, 3], [7]), ring([7, 2], [11, 0]),
            ring([11, 3], [4, 5]), ring([4, 2], [9])] },
  // 4 · stacked gaps: fall three in a row and the next ring breaks
  { rings: [ring([0, 3]), ring([0, 3]), ring([0, 3]), ring([6, 3], [1]), ring([9, 3]), ring([9, 3]), ring([9, 3]),
            ring([3, 3], [10]), ring([6, 3]), ring([6, 3]), ring([6, 3]), ring([0, 3], [7, 8])] },
  // 5 · a ring that turns on its own
  { rings: [ring([0, 3]), ring([5, 3], [10]), ring([9, 3], [], 0.6), ring([2, 3], [7]), ring([7, 3], [], -0.6),
            ring([0, 3], [5, 6]), ring([5, 3]), ring([10, 3], [], 0.7), ring([3, 3], [8, 9]), ring([8, 3]),
            ring([1, 3], [], -0.7), ring([6, 3], [11, 0]), ring([11, 3]), ring([4, 3], [9])] },
  // 6 · two ways down
  { rings: [ring([[0, 2], [6, 2]]), ring([[3, 2], [9, 2]], [6, 0]), ring([1, 3], [5, 9]), ring([[4, 2], [10, 2]], [7, 1]),
            ring([7, 3], [0, 3]), ring([[0, 2], [5, 2]], [8, 9]), ring([9, 3], [3, 4]), ring([[2, 2], [8, 2]], [5, 11]),
            ring([5, 3], [10, 0]), ring([[11, 2], [5, 2]], [2, 8]), ring([2, 3], [7, 8]), ring([8, 3], [1, 2]),
            ring([0, 3], [5]), ring([6, 3], [10, 11])] },
  // 7 · turning rings with teeth
  { rings: [ring([0, 3]), ring([6, 3], [10, 11], 0.7), ring([1, 3], [6]), ring([7, 3], [0, 1], -0.8), ring([2, 3], [8, 9]),
            ring([8, 3], [2], 0.9), ring([3, 3], [8, 9, 10]), ring([3, 3]), ring([3, 3]), ring([9, 3], [3, 4], -0.6),
            ring([4, 3], [9, 10]), ring([10, 3], [4, 5], 0.8), ring([5, 3], [11, 0]), ring([11, 2], [5, 6], -0.9),
            ring([6, 3], [0, 1]), ring([0, 3], [6, 7])] },
  // 8 · tight gaps, more teeth
  { rings: [ring([0, 2]), ring([5, 2], [9, 10]), ring([10, 2], [3, 4]), ring([3, 2], [7, 8, 9]), ring([8, 2], [0, 1]),
            ring([1, 2], [5, 6, 7]), ring([6, 2], [10, 11]), ring([11, 2], [3, 4, 5]), ring([4, 2], [8, 9]),
            ring([9, 2], [1, 2, 3]), ring([9, 2]), ring([9, 2]), ring([2, 2], [6, 7, 8]), ring([7, 2], [11, 0]),
            ring([0, 2], [4, 5, 6]), ring([5, 2], [9, 10, 11])] },
  // 9 · faster turns
  { rings: [ring([0, 3]), ring([6, 3], [11], 1.1), ring([0, 3], [5, 6], -1.0), ring([6, 3], [0, 1], 1.2),
            ring([1, 2], [6, 7]), ring([7, 2], [0, 1, 2], -1.1), ring([2, 3], [8, 9]), ring([8, 2], [2, 3], 1.3),
            ring([3, 3]), ring([3, 3]), ring([3, 3]), ring([9, 2], [3, 4, 5], -1.2), ring([4, 3], [10]),
            ring([10, 2], [4, 5, 6], 1.2), ring([5, 3], [11, 0]), ring([11, 2], [5, 6, 7], -1.3), ring([6, 3], [0, 1]),
            ring([0, 2], [6, 7, 8], 1.0)] },
  // 10 · everything
  { rings: [ring([0, 3]), ring([[5, 2], [11, 2]], [8, 2]), ring([2, 2], [6, 7, 8], 1.0), ring([8, 3], [1, 2]),
            ring([8, 3]), ring([8, 3]), ring([2, 2], [8, 9, 10], -1.1), ring([[6, 2], [0, 2]], [3, 9]),
            ring([9, 2], [2, 3, 4], 1.2), ring([3, 3], [9, 10]), ring([10, 2], [3, 4, 5], -1.2),
            ring([4, 2], [9, 10, 11]), ring([[0, 2], [6, 2]], [3, 4, 9]), ring([7, 2], [0, 1, 2], 1.3),
            ring([1, 3], [7, 8]), ring([1, 3]), ring([1, 3]), ring([7, 2], [1, 2, 3], -1.3), ring([2, 2], [8, 9, 10]),
            ring([8, 2], [1, 2, 3], 1.1)] }
];
export const HAND_COUNT = HAND.length;

/** Fairness: a static ring never has a hazard straight below the gap above it
 *  (nor one segment either side), always keeps a gap, and keeps hazards to a
 *  third of the ring. */
function fair(rings) {
  for (let i = 1; i < rings.length; i++) {
    const up = rings[i - 1], r = rings[i];
    if (!r.segs.includes(1)) r.segs[0] = r.segs[1] = 1;
    if (up.spin || r.spin) continue;
    const off = Math.round((up.rot - r.rot) / STEP);
    for (let k = 0; k < SEG; k++) if (up.segs[k] === 1) {
      for (const dk of [-1, 0, 1]) { const j = ((k + off + dk) % SEG + SEG) % SEG; if (r.segs[j] === 2) r.segs[j] = 0; }
    }
    let h = r.segs.reduce((a, s) => a + (s === 2), 0);
    for (let k = 0; h > 4 && k < SEG; k++) if (r.segs[k] === 2) { r.segs[k] = 0; h--; }
  }
  return rings;
}

function generate(seed, d, count) {
  const r = mulberry32(seed), rings = [];
  let gapAt = Math.floor(r() * SEG);
  for (let i = 0; i < count; i++) {
    const stack = i > 0 && i < count - 2 && r() < 0.12 + d * 0.06;      // a chance to fall three and break one
    if (stack) {
      const prev = rings[i - 1];
      for (let k = 0; k < 2; k++) { const c = ring([gapAt, 3]); rings.push(c); i++; }
      if (i >= count) break;
    }
    const len = r() < 0.55 - d * 0.35 ? 3 : (d > 0.45 && r() < 0.18 ? 1 : 2);
    gapAt = (gapAt + 3 + Math.floor(r() * 7)) % SEG;
    const two = d > 0.2 && r() < 0.2;
    const gaps = two ? [[gapAt, len], [(gapAt + 6) % SEG, len]] : [gapAt, len];
    const nh = Math.min(5, Math.floor(1 + d * 3.5 + r() * 1.5));
    const haz = [];
    for (let k = 0; k < nh; k++) haz.push((gapAt + len + 1 + Math.floor(r() * (SEG - len - 2))) % SEG);
    const spin = i > 0 && r() < 0.12 + d * 0.33 ? (r() < 0.5 ? -1 : 1) * (0.5 + r() * (0.4 + d * 0.9)) : 0;
    rings.push(ring(gaps, i === 0 ? [] : haz, spin));
  }
  return fair(rings.slice(0, count));
}

export function levelDef(n) {
  if (n <= HAND.length) {
    const h = HAND[n - 1];
    return { n, tutorial: !!h.tutorial, rings: h.rings.map(x => ({ segs: x.segs.slice(), spin: x.spin, rot: x.rot })) };
  }
  const d = Math.min(1, (n - HAND.length) / 50);
  const count = Math.min(44, 20 + Math.floor((n - HAND.length) * 0.5));
  return { n, rings: generate(hash(`spiral-level-${n}`), d, count) };
}

export function dailyDef(seed) {
  return { n: 0, daily: true, rings: generate(seed, 0.45, 32) };
}
