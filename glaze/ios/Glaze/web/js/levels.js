// Glaze — boards: the hand-made opening, the seeded generator and the solver.
//
// A board is a grid of cells: WALL, FLOOR or PIN (a floor tile with a stud that
// stops the bead). A swipe sends the bead sliding until the next cell is a wall
// or the edge, or until it rolls onto a pin. Every tile it crosses is glazed.
// A board is finished when every floor tile is glazed.
//
// Nothing reaches the player unless solve() has found a solution for it: the
// generator throws away every board the breadth-first search cannot clear, or
// clears in fewer moves than the level's difficulty asks for.
import { mulberry32, hash } from './rng.js';

export const WALL = 0, FLOOR = 1, PIN = 2;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left
export const DIR_NAMES = ['up', 'right', 'down', 'left'];

/* --------------------------------------------------------------- parsing */
function parse(rows) {
  const h = rows.length, w = rows[0].length;
  const cells = new Uint8Array(w * h);
  let start = -1;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const i = y * w + x;
    if (ch === '#') cells[i] = WALL;
    else if (ch === 'o') cells[i] = PIN;
    else cells[i] = FLOOR;
    if (ch === 'S') start = i;
  }));
  return { w, h, cells, start };
}

/** One slide from `pos` in direction `d`: where it stops and what it crosses. */
export function slide(b, pos, d) {
  const [dx, dy] = DIRS[d];
  let x = pos % b.w, y = (pos / b.w) | 0;
  const path = [pos];
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) break;
    const ni = ny * b.w + nx;
    if (b.cells[ni] === WALL) break;
    x = nx; y = ny; path.push(ni);
    if (b.cells[ni] === PIN) break;
  }
  return path;
}

/* ---------------------------------------------------------------- solver */
/**
 * Breadth-first search over (bead position, set of glazed tiles). Returns the
 * shortest list of directions that glazes every floor tile, null when there
 * is none, or undefined when the search grows past `cap` states (the
 * generator discards such a board).
 */
export function solve(b, cap = 60000, from = null) {
  const bit = new Int32Array(b.cells.length).fill(-1);
  let n = 0;
  for (let i = 0; i < b.cells.length; i++) if (b.cells[i] !== WALL) bit[i] = n++;
  if (n > 96) return null;
  // the glazed set is three 32-bit words; every move from every tile is
  // precomputed once as the words it ORs in
  const full = [0, 0, 0];
  for (let k = 0; k < n; k++) full[k >> 5] |= 1 << (k & 31);
  const moves = new Array(b.cells.length);
  for (let i = 0; i < b.cells.length; i++) {
    if (bit[i] < 0) continue;
    moves[i] = [];
    for (let d = 0; d < 4; d++) {
      const p = slide(b, i, d);
      if (p.length < 2) continue;
      const m = [0, 0, 0];
      for (const c of p) m[bit[c] >> 5] |= 1 << (bit[c] & 31);
      moves[i].push({ d, to: p[p.length - 1], m0: m[0], m1: m[1], m2: m[2] });
    }
  }
  // `from` resumes a board in progress: { pos, glazed: [cell indices] }
  const startPos = from ? from.pos : b.start;
  const st = [0, 0, 0];
  for (const c of (from ? from.glazed : [b.start])) st[bit[c] >> 5] |= 1 << (bit[c] & 31);
  if (st[0] === full[0] && st[1] === full[1] && st[2] === full[2]) return [];
  // flat arrays: position, three mask words, parent index, direction
  let size = 1024;
  let P = new Int32Array(size), A = new Int32Array(size), B = new Int32Array(size),
      C = new Int32Array(size), PAR = new Int32Array(size), D = new Int8Array(size);
  const grow = () => {
    size *= 2;
    const g = (arr, T) => { const x = new T(size); x.set(arr); return x; };
    P = g(P, Int32Array); A = g(A, Int32Array); B = g(B, Int32Array); C = g(C, Int32Array);
    PAR = g(PAR, Int32Array); D = g(D, Int8Array);
  };
  const seen = new Set();
  P[0] = startPos; A[0] = st[0]; B[0] = st[1]; C[0] = st[2]; PAR[0] = -1; D[0] = -1;
  seen.add(startPos + ',' + st[0] + ',' + st[1] + ',' + st[2]);
  let head = 0, tail = 1;
  while (head < tail) {
    const s = head++;
    const list = moves[P[s]];
    for (let j = 0; j < list.length; j++) {
      const mv = list[j];
      const a = A[s] | mv.m0, bb = B[s] | mv.m1, c = C[s] | mv.m2;
      const k = mv.to + ',' + a + ',' + bb + ',' + c;
      if (seen.has(k)) continue;
      seen.add(k);
      if (tail >= size) grow();
      P[tail] = mv.to; A[tail] = a; B[tail] = bb; C[tail] = c; PAR[tail] = s; D[tail] = mv.d;
      if (a === full[0] && bb === full[1] && c === full[2]) {
        const out = [];
        for (let x = tail; PAR[x] >= 0; x = PAR[x]) out.push(D[x]);
        return out.reverse();
      }
      tail++;
      if (tail > cap) return undefined;
    }
  }
  return null;
}

/* ------------------------------------------------------ hand-made opening */
// Each one teaches something: a turn, a loop, a dead end you must back out of,
// the order of corridors, and at 8 the pin that stops the bead mid-floor.
const HAND = [
  ['######',
   '#S...#',
   '####.#',
   '####.#',
   '#....#',
   '######'],

  ['#######',
   '#S....#',
   '#.###.#',
   '#.....#',
   '#.#####',
   '#.#####',
   '#######'],

  ['#######',
   '#.....#',
   '#.###.#',
   '#.#S..#',
   '#.###.#',
   '#.....#',
   '#######'],

  ['########',
   '#......#',
   '#.####.#',
   '#.#..#.#',
   '#.#..#.#',
   '#S#....#',
   '########'],

  ['########',
   '#S.....#',
   '###.##.#',
   '#...##.#',
   '#.####.#',
   '#......#',
   '#.######',
   '########'],

  ['#########',
   '#...#...#',
   '#.#.#.#.#',
   '#.#...#.#',
   '#.#####.#',
   '#...S...#',
   '#########'],

  ['#########',
   '#...#S###',
   '#.#.#.###',
   '#.......#',
   '###.#.###',
   '###.....#',
   '#####.#.#',
   '#####...#',
   '#########'],

  ['########',
   '#......#',
   '#...S#.#',
   '#.####.#',
   '#...##.#',
   '###o...#',
   '###..###',
   '###..###',
   '########'],

  ['##########',
   '###......#',
   '###.#..#.#',
   '###.#.o..#',
   '#.....####',
   '#o.......#',
   '###.####.#',
   '###.####.#',
   '###.####S#',
   '##########'],

  ['##########',
   '#o.......#',
   '#.####.###',
   '#.##..o..#',
   '#.##.#.###',
   '#....#.###',
   '#.####.###',
   '#S.....###',
   '##########']
];
export const HAND_COUNT = HAND.length;

/* -------------------------------------------------------------- generator */
/** How much a level asks of the player. Level numbers start at 1. */
export function difficulty(level) {
  const k = Math.max(0, level - HAND_COUNT);
  return {
    w: Math.min(11, 9 + Math.floor(k / 16)),
    h: Math.min(15, 10 + Math.floor(k / 9)),
    minMoves: Math.min(20, 10 + Math.floor(k / 5)),
    pins: k % 3 === 0 ? 0 : Math.min(3, 1 + Math.floor(k / 20)),
    fill: Math.min(0.58, 0.44 + k * 0.003)
  };
}

/**
 * Carves a board out of solid wall by sliding a virtual bead around it. Each
 * slide is carved only if the bead would really stop where it is meant to: the
 * cell beyond its end is kept as wall for good, or the end becomes a pin. Later
 * carving never opens a kept wall and never puts a pin on a tile an earlier
 * slide crossed, so the recorded slides always clear the board — and the solver
 * then confirms it and measures the true shortest route.
 */
function carve(rng, w, h, fill, pins) {
  const N = w * h;
  const cells = new Uint8Array(N);          // all wall
  const keep = new Uint8Array(N);           // walls that must stay walls
  const crossed = new Uint8Array(N);        // tiles some slide passed through
  // a one-cell border is part of the wall, so the board reads as a framed tile
  for (let x = 0; x < w; x++) { keep[x] = 1; keep[(h - 1) * w + x] = 1; }
  for (let y = 0; y < h; y++) { keep[y * w] = 1; keep[y * w + w - 1] = 1; }
  const sx = 1 + Math.floor(rng() * (w - 2)), sy = 1 + Math.floor(rng() * (h - 2));
  let pos = sy * w + sx;
  const start = pos;
  cells[pos] = FLOOR; crossed[pos] = 1;
  const inner = (w - 2) * (h - 2);
  let floor = 1, pinsLeft = pins, lastD = -1, fails = 0, steps = 0;
  const plan = [];
  while (floor < inner * fill && fails < 400 && steps++ < 3000) {
    const d = Math.floor(rng() * 4);
    if (d === ((lastD + 2) % 4) && rng() < 0.7) { fails++; continue; }
    const [dx, dy] = DIRS[d];
    const want = 1 + Math.floor(rng() * Math.max(2, Math.min(w, h) - 2));
    let x = pos % w, y = (pos / w) | 0;
    const path = [];
    let stoppedOnPin = false;
    for (let s = 0; s < want; s++) {
      const nx = x + dx, ny = y + dy, ni = ny * w + nx;
      if (keep[ni]) break;
      x = nx; y = ny; path.push(ni);
      if (cells[ni] === PIN) { stoppedOnPin = true; break; }
    }
    if (!path.length) { fails++; continue; }
    const end = path[path.length - 1];
    const bx = x + dx, by = y + dy, bi = by * w + bx;
    let makePin = false;
    if (!stoppedOnPin) {
      if (keep[bi]) { /* stops against a kept wall */ }
      else if (cells[bi] === WALL) { /* will be kept below */ }
      else {
        // the bead would roll on: only a fresh pin can stop it here
        if (pinsLeft > 0 && !crossed[end] && cells[end] === WALL && rng() < 0.8) makePin = true;
        else { fails++; continue; }
      }
      if (!makePin && pinsLeft > 0 && !crossed[end] && cells[end] === WALL && rng() < 0.12) makePin = true;
    }
    // carve
    for (const c of path) {
      if (cells[c] === WALL) floor++;
      if (cells[c] !== PIN) cells[c] = FLOOR;
      crossed[c] = 1;
    }
    if (makePin) { cells[end] = PIN; pinsLeft--; }
    else if (!stoppedOnPin && cells[bi] === WALL) keep[bi] = 1;
    plan.push(d);
    pos = end; lastD = d; fails = 0;
  }
  return { w, h, cells, start, plan };
}

const cache = new Map();

/** Level n (1-based). Hand-made up to HAND_COUNT, then generated from n alone. */
export function level(n) {
  if (cache.has(n)) return cache.get(n);
  let b;
  if (n <= HAND_COUNT) {
    b = parse(HAND[n - 1]);
    b.solution = solve(b);
  } else {
    b = generate(hash(`glaze-level-${n}`), difficulty(n));
  }
  b.level = n;
  b.par = b.solution.length;
  b.pattern = n * 7 + 3;
  cache.set(n, b);
  return b;
}

/** A generated board for the given seed and difficulty; always solvable. */
export function generate(seed, diff) {
  const rng = mulberry32(seed);
  let need = diff.minMoves;
  for (let attempt = 0; attempt < 400; attempt++) {
    // after many tries, accept a slightly shorter route rather than loop on
    if (attempt && attempt % 80 === 0) need = Math.max(5, need - 1);
    const b = carve(rng, diff.w, diff.h, diff.fill, diff.pins);
    let floor = 0;
    for (const c of b.cells) if (c !== WALL) floor++;
    if (floor < (diff.w - 2) * (diff.h - 2) * diff.fill * 0.85) continue;
    if (diff.pins && ![...b.cells].includes(PIN)) continue;
    // the carved route is a solution, so the shortest one is never longer
    if (b.plan.length < need) continue;
    const sol = solve(b, 30000);
    if (!sol || sol.length < need) continue;
    b.solution = sol;
    b.seed = seed;
    return trim(b);
  }
  // Unreachable in practice (see tools/check-levels); the hand-made last board
  // is the safety net so a level can never fail to load.
  const fb = parse(HAND[HAND_COUNT - 1]);
  fb.solution = solve(fb);
  return fb;
}

/** Drops all-wall rows and columns beyond a one-cell frame. */
function trim(b) {
  let x0 = b.w, x1 = -1, y0 = b.h, y1 = -1;
  for (let i = 0; i < b.cells.length; i++) if (b.cells[i] !== WALL) {
    const x = i % b.w, y = (i / b.w) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  x0--; y0--; x1++; y1++;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const cells = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    cells[y * w + x] = b.cells[(y + y0) * b.w + (x + x0)];
  const sx = b.start % b.w - x0, sy = ((b.start / b.w) | 0) - y0;
  return { w, h, cells, start: sy * w + sx, solution: b.solution, seed: b.seed };
}

/** The day's board: mid-game difficulty, same seed for everyone. */
export function daily(seed) {
  const b = generate(seed, { w: 9, h: 12, minMoves: 11, pins: 1, fill: 0.5 });
  b.par = b.solution.length;
  b.pattern = seed % 997;
  b.level = 0;
  return b;
}

export function floorCount(b) {
  let n = 0;
  for (const c of b.cells) if (c !== WALL) n++;
  return n;
}
