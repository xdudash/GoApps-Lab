// Tumble — levels: the puzzle model, a solver, and the seeded generator.
//
// The model is deliberately timing-free. Whatever order marbles pass the docks
// in, a docked jar ends up holding every matching marble the belt can give it,
// and the box refills the belt whenever it has room. So the state after the
// belt settles depends only on which jars the player docked and in what order,
// and a depth-first search over those choices decides whether a level can be
// cleared. Every generated level is checked by that search before it is used.
import { mulberry32, hash, shuffle } from './rng.js';

export const CAP = 3;                       // marbles per jar
export const MAX_SHOWN_COLS = 5;

/* ------------------------------------------------------------ solver */
function mkState(L) {
  const docks = L.D + (L.lock ? 1 : 0);
  return {
    p: 0, belt: new Array(8).fill(0), beltN: 0,
    dc: new Array(docks).fill(-1), dn: new Array(docks).fill(0),
    tops: L.cols.map(() => 0), cleared: 0, unlocked: !L.lock
  };
}
const clone = s => ({ p: s.p, belt: s.belt.slice(), beltN: s.beltN, dc: s.dc.slice(), dn: s.dn.slice(),
                      tops: s.tops.slice(), cleared: s.cleared, unlocked: s.unlocked });

export function settle(L, s) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let d = 0; d < s.dc.length; d++) {
      const c = s.dc[d]; if (c < 0) continue;
      const take = Math.min(CAP - s.dn[d], s.belt[c]);
      if (take > 0) { s.dn[d] += take; s.belt[c] -= take; s.beltN -= take; changed = true; }
      if (s.dn[d] === CAP) {
        s.dc[d] = -1; s.dn[d] = 0; s.cleared++;
        if (L.lock && !s.unlocked && s.cleared >= L.lock.need) s.unlocked = true;
        changed = true;
      }
    }
    while (s.beltN < L.B && s.p < L.box.length) { s.belt[L.box[s.p++]]++; s.beltN++; changed = true; }
  }
  return s;
}
const freeDock = (L, s) => {
  for (let d = 0; d < s.dc.length; d++) {
    if (s.dc[d] >= 0) continue;
    if (L.lock && d === s.dc.length - 1 && !s.unlocked) continue;
    return d;
  }
  return -1;
};
export function moves(L, s) {
  if (freeDock(L, s) < 0) return [];
  const out = [];
  for (let i = 0; i < L.cols.length; i++) if (s.tops[i] < L.cols[i].length) out.push(i);
  return out;
}
export function apply(L, s, col) {
  const n = clone(s), d = freeDock(L, n);
  n.dc[d] = L.cols[col][n.tops[col]].c; n.dn[d] = 0; n.tops[col]++;
  return settle(L, n);
}
export const won = (L, s) => s.p >= L.box.length && s.beltN === 0 && s.dc.every(c => c < 0) &&
                             s.tops.every((t, i) => t >= L.cols[i].length);
const keyOf = s => s.p + '|' + s.belt.join('') + '|' +
  s.dc.map((c, i) => c < 0 ? '-' : c + ':' + s.dn[i]).sort().join(',') + '|' + s.tops.join('.') + (s.unlocked ? 'u' : '');

/** Orders moves so the search tries the obviously good jar first. */
function ranked(L, s) {
  const ms = moves(L, s);
  const look = L.box.slice(s.p, s.p + 8);
  return ms.map(i => {
    const c = L.cols[i][s.tops[i]].c;
    return { i, v: s.belt[c] * 10 + look.filter(x => x === c).length - (s.tops[i] < L.cols[i].length - 1 ? 0 : 0.5) };
  }).sort((a, b) => b.v - a.v).map(m => m.i);
}

/** Depth-first search. Returns the list of column taps that clears the level,
 *  or null if none was found inside the node budget. */
export function solve(L, start, budget = 6000) {
  const seen = new Set(); let nodes = 0;
  const path = [];
  const dfs = s => {
    if (won(L, s)) return true;
    if (++nodes > budget) return false;
    const k = keyOf(s); if (seen.has(k)) return false; seen.add(k);
    for (const m of ranked(L, s)) {
      path.push(m);
      if (dfs(apply(L, s, m))) return true;
      path.pop();
      if (nodes > budget) return false;
    }
    return false;
  };
  const s0 = start ? clone(start) : settle(L, mkState(L));
  return dfs(s0) ? path.slice() : null;
}
export function initialState(L) { return settle(L, mkState(L)); }

/** How often a player tapping at random jams: the difficulty measure. */
export function failRate(L, rnd, tries = 24) {
  let fail = 0;
  for (let t = 0; t < tries; t++) {
    let s = settle(L, mkState(L));
    for (let guard = 0; guard < 400; guard++) {
      if (won(L, s)) break;
      const ms = moves(L, s);
      if (!ms.length) { fail++; break; }
      // a half-sensible player: usually picks a jar whose colour is on the belt
      const good = ms.filter(i => s.belt[L.cols[i][s.tops[i]].c] > 0);
      const pool = good.length && rnd() < 0.55 ? good : ms;
      s = apply(L, s, pool[Math.floor(rnd() * pool.length)]);
    }
  }
  return fail / tries;
}

/* ------------------------------------------------------------ generator */
export function build(seed, p) {
  const rnd = mulberry32(seed);
  const palette = p.palette || shuffle([0, 1, 2, 3, 4, 5, 6, 7], rnd).slice(0, p.K);
  // box order: colours drawn with some clumping so runs of one colour appear
  const left = {}; palette.forEach(c => left[c] = p.J * CAP);
  const box = []; let prev = -1;
  while (box.length < p.K * p.J * CAP) {
    let c;
    if (prev >= 0 && left[prev] > 0 && rnd() < p.clump) c = prev;
    else {
      const pool = palette.filter(x => left[x] > 0);
      const tot = pool.reduce((a, x) => a + left[x], 0);
      let r = rnd() * tot; c = pool[0];
      for (const x of pool) { r -= left[x]; if (r <= 0) { c = x; break; } }
    }
    box.push(c); left[c]--; prev = c;
  }
  // jars: ordered loosely by when their colour first turns up in the box
  const jars = [];
  palette.forEach(c => {
    const idx = []; box.forEach((x, i) => { if (x === c) idx.push(i); });
    for (let j = 0; j < p.J; j++) jars.push({ c, key: idx[j * CAP] + (rnd() - 0.5) * p.noise });
  });
  jars.sort((a, b) => a.key - b.key);
  const cols = Array.from({ length: p.cols }, () => []);
  jars.forEach((j, i) => {
    // deal round-robin with occasional swaps so columns differ in character
    let ci = i % p.cols; if (rnd() < 0.3) ci = Math.floor(rnd() * p.cols);
    cols[ci].push({ c: j.c, wrap: false });
  });
  for (let i = 0; i < cols.length; i++) if (!cols[i].length) cols[i].push(cols[(i + 1) % cols.length].pop() || cols.find(c => c.length > 1).pop());
  if (p.wrap) cols.forEach(col => col.forEach((j, i) => { if (i > 0 && rnd() < p.wrap) j.wrap = true; }));
  const mystery = box.map((_, i) => !!p.mystery && i >= 6 && rnd() < p.mystery);
  return { K: p.K, D: p.D, B: p.B, lock: p.lock || null, box, mystery, cols, palette };
}

/** Hand-tuned parameters for the first ten levels; the rest come from curve().
 *  `band` is the share of half-sensible random players who would jam; the
 *  generator tries belt sizes from roomy to tight and keeps the level whose
 *  jam rate sits inside it. */
const HAND = [
  null,
  { K: 2, J: 2, D: 4, Bs: [14], cols: 2, clump: 0.6, noise: 0, palette: [0, 1], band: [0, 1] },
  { K: 3, J: 2, D: 4, Bs: [12, 10], cols: 3, clump: 0.5, noise: 4, palette: [0, 1, 2], band: [0, 0.2] },
  { K: 3, J: 3, D: 3, Bs: [10, 9, 8, 7], cols: 3, clump: 0.4, noise: 6, palette: [2, 3, 0], band: [0.05, 0.3] },
  { K: 4, J: 2, D: 4, Bs: [10, 9, 8, 7], cols: 3, clump: 0.35, noise: 6, wrap: 0.5, band: [0.1, 0.35] },
  { K: 4, J: 3, D: 3, Bs: [10, 9, 8, 7, 6], cols: 3, clump: 0.3, noise: 8, wrap: 0.3, band: [0.15, 0.4] },
  { K: 5, J: 3, D: 4, Bs: [12, 11, 10, 9, 8], cols: 4, clump: 0.25, noise: 8, mystery: 0.3, band: [0.2, 0.45] },
  { K: 5, J: 2, D: 3, Bs: [11, 10, 9, 8], cols: 4, clump: 0.25, noise: 8, wrap: 0.3, mystery: 0.15, band: [0.25, 0.5] },
  { K: 5, J: 3, D: 3, Bs: [11, 10, 9, 8], cols: 4, clump: 0.25, noise: 8, lock: { need: 2 }, band: [0.25, 0.5] },
  { K: 6, J: 3, D: 4, Bs: [14, 13, 12, 11, 10], cols: 4, clump: 0.2, noise: 10, wrap: 0.3, mystery: 0.2, band: [0.3, 0.55] },
  { K: 6, J: 3, D: 3, Bs: [14, 13, 12, 11, 10], cols: 4, clump: 0.2, noise: 10, wrap: 0.35, mystery: 0.2, lock: { need: 3 }, band: [0.3, 0.6] }
];

/** Difficulty curve past level 10. Every fifth level is a breather. */
function curve(n, rnd) {
  const t = n - 10, breather = n % 5 === 0;
  const K = Math.max(4, Math.min(8, 5 + Math.floor(t / 12) + (rnd() < 0.35 ? 1 : 0) - (breather ? 1 : 0)));
  const J = Math.min(4, 3 + (t > 25 && rnd() < 0.4 ? 1 : 0));
  const lock = t > 2 && rnd() < 0.3 ? { need: 2 + Math.floor(rnd() * 3) } : null;
  const hard = Math.min(0.75, 0.45 + t * 0.006) - (breather ? 0.2 : 0);
  const Bs = []; for (let b = Math.min(28, 3 * K + 2); b >= K + 1; b--) Bs.push(b);
  return {
    K, J, D: lock || rnd() < 0.45 ? 3 : 4, Bs,
    cols: Math.min(5, 3 + Math.floor(rnd() * 2) + (K >= 7 ? 1 : 0)),
    clump: 0.12 + rnd() * 0.2, noise: 8 + t * 0.2,
    wrap: rnd() < 0.7 ? 0.2 + rnd() * 0.3 : 0, mystery: rnd() < 0.6 ? 0.1 + rnd() * 0.2 : 0,
    lock, band: [Math.max(0.05, hard - 0.12), hard + 0.12]
  };
}

const cache = new Map();
function make(tag, n, p0) {
  const ck = tag + n;
  if (cache.has(ck)) return cache.get(ck);
  const prm = mulberry32(hash('tumble-params-' + ck));
  const p = p0 || curve(n, prm);
  const rnd = mulberry32(hash('tumble-rate-' + ck));
  let best = null, bestGap = 9, attempt = 0;
  outer:
  for (const B of p.Bs) {
    for (let k = 0; k < 4; k++) {
      const L = build(hash(`tumble-${ck}-${attempt++}`), { ...p, B });
      const sol = solve(L, null, 5000);
      if (!sol) continue;
      const fr = n === 1 && tag === 'L' ? 0 : failRate(L, rnd);
      const gap = fr < p.band[0] ? p.band[0] - fr : fr > p.band[1] ? fr - p.band[1] : 0;
      if (gap < bestGap) { best = { ...L, sol, fail: fr }; bestGap = gap; }
      if (bestGap === 0) break outer;
      if (fr > p.band[1]) break;            // tighter belts only get harder
    }
  }
  if (!best) {                                // a belt that holds every marble always clears
    const L = build(hash(`tumble-${ck}-safe`), { ...p, B: p.K * p.J * CAP, lock: null });
    best = { ...L, sol: solve(L, null, 20000) || [], fail: 0 };
  }
  best.n = n; best.tag = tag;
  cache.set(ck, best);
  return best;
}

export function level(n) { return make('L', n, HAND[n] || null); }
export function daily(seed) {
  const rnd = mulberry32(seed);
  const p = curve(22 + Math.floor(rnd() * 8), rnd);
  return make('D', seed, p);
}
/** Which twist a level introduces, for the one-line "new" card. */
export const TWISTS = {
  4: { id: 'wrap', title: 'Wrapped jars', text: 'They unwrap when they reach the front.' },
  6: { id: 'mystery', title: 'Mystery marbles', text: 'Grey marbles show their colour on the belt.' },
  8: { id: 'lock', title: 'Locked dock', text: 'Fill jars to open the extra dock.' }
};
