// Grain — the sand: a falling-sand grid, the bucket loop it drains into, and
// the level generator.
//
// Fairness. A level's buckets are not dealt at random. Before a level is
// shown, a careful player is simulated on the same picture with one belt slot
// fewer than the real player gets: whenever a slot is free it adds the bucket
// whose colour is most exposed along the bottom of the frame. The order in
// which that player asked for buckets is the level's bucket order, and the
// supply columns are dealt so that each column keeps that order. So the next
// bucket that careful player wanted is always at the front of some column,
// and the real player has a spare slot on top.
import { mulberry32, hash } from './rng.js';
import { PICTURES, SANDS, grid } from './pictures.js';

/* ---------------------------------------------------------------- sand grid */
export function makeSand(pic, G, rnd) {
  const g = grid(pic), n = g.length, w = n * G, h = n * G;
  const keys = [...new Set(g.flat())];
  const cells = new Uint8Array(w * h), shade = new Uint8Array(w * h);
  const count = new Array(keys.length).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ci = keys.indexOf(g[Math.floor(y / G)][Math.floor(x / G)]);
    cells[y * w + x] = ci + 1; shade[y * w + x] = Math.floor(rnd() * 256); count[ci]++;
  }
  return { w, h, cells, shade, keys, count, left: w * h, moving: 0, flip: 0 };
}
/** One gravity tick. Grains fall straight down, or slide one cell diagonally
 *  when the cell beside and below is open. */
export function stepSand(S, rnd) {
  const { w, h, cells, shade } = S;
  let moving = 0;
  S.flip ^= 1;
  for (let y = h - 2; y >= 0; y--) {
    const dir = (y + S.flip) & 1 ? 1 : -1;
    for (let k = 0; k < w; k++) {
      const x = dir > 0 ? k : w - 1 - k, i = y * w + x, v = cells[i];
      if (!v) continue;
      const b = i + w;
      if (!cells[b]) { cells[b] = v; shade[b] = shade[i]; cells[i] = 0; moving++; continue; }
      const d = rnd() < 0.5 ? -1 : 1;
      for (const dd of [d, -d]) {
        const nx = x + dd;
        if (nx < 0 || nx >= w) continue;
        if (!cells[b + dd] && !cells[i + dd]) { cells[b + dd] = v; shade[b + dd] = shade[i]; cells[i] = 0; moving++; break; }
      }
    }
  }
  S.moving = moving;
  return moving;
}
export function bottomCounts(S) {
  const out = new Array(S.keys.length).fill(0), row = (S.h - 1) * S.w;
  for (let x = 0; x < S.w; x++) { const v = S.cells[row + x]; if (v) out[v - 1]++; }
  return out;
}
/** Takes up to `max` grains of colour `ci` from the bottom row between
 *  columns a..b; returns the columns they came from. */
export function drain(S, a, b, ci, max, rnd) {
  const row = (S.h - 1) * S.w, got = [];
  a = Math.max(0, a); b = Math.min(S.w - 1, b);
  const span = b - a + 1; if (span <= 0) return got;
  const start = Math.floor(rnd() * span);
  for (let k = 0; k < span && got.length < max; k++) {
    const x = a + (start + k) % span;
    if (S.cells[row + x] === ci + 1) { S.cells[row + x] = 0; S.left--; got.push(x); }
  }
  return got;
}

/* ---------------------------------------------------------------- the loop */
// Board geometry shared by the simulation and the drawing (390x700 board).
export const FRAME = { x: 45, y: 18, w: 300, h: 300 };
export const LOOP = { x: 22, y: 376, w: 346, h: 132, r: 36 };
export const SPEED = 92;                    // belt, board px per second
export const BUCKET_W = 42, PER_TICK = 3;
const segs = (() => {
  const { x, y, w, h, r } = LOOP, a = w - 2 * r, b = h - 2 * r, q = Math.PI * r / 2;
  return [
    { t: 'l', len: a, x0: x + r, y0: y, dx: 1, dy: 0 },
    { t: 'a', len: q, cx: x + w - r, cy: y + r, a0: -Math.PI / 2 },
    { t: 'l', len: b, x0: x + w, y0: y + r, dx: 0, dy: 1 },
    { t: 'a', len: q, cx: x + w - r, cy: y + h - r, a0: 0 },
    { t: 'l', len: a, x0: x + w - r, y0: y + h, dx: -1, dy: 0 },
    { t: 'a', len: q, cx: x + r, cy: y + h - r, a0: Math.PI / 2 },
    { t: 'l', len: b, x0: x, y0: y + h - r, dx: 0, dy: -1 },
    { t: 'a', len: q, cx: x + r, cy: y + r, a0: Math.PI }
  ];
})();
export const LEN = segs.reduce((a, s) => a + s.len, 0);
export const TOP_LEN = LOOP.w - 2 * LOOP.r;
export function at(s) {
  s = ((s % LEN) + LEN) % LEN;
  for (const g of segs) {
    if (s <= g.len) {
      if (g.t === 'l') return { x: g.x0 + g.dx * s, y: g.y0 + g.dy * s, top: g === segs[0] };
      const a = g.a0 + s / LOOP.r;
      return { x: g.cx + Math.cos(a) * LOOP.r, y: g.cy + Math.sin(a) * LOOP.r, top: false };
    }
    s -= g.len;
  }
  return { x: LOOP.x + LOOP.r, y: LOOP.y, top: true };
}
export const LOAD_S = TOP_LEN + Math.PI * LOOP.r / 2 + (LOOP.h - 2 * LOOP.r) + Math.PI * LOOP.r / 2 + TOP_LEN / 2;
/** Grain columns under a bucket sitting at belt position s, or null. */
export function colsUnder(S, s) {
  const p = at(s);
  if (!p.top) return null;
  const gs = FRAME.w / S.w;
  const a = Math.floor((p.x - BUCKET_W / 2 + 6 - FRAME.x) / gs), b = Math.floor((p.x + BUCKET_W / 2 - 6 - FRAME.x) / gs);
  if (b < 0 || a >= S.w) return null;
  return [a, b];
}
/** Index of the free slot that will reach the loading point first. */
export function nearestFree(slots, off, sp) {
  let best = -1, bd = 1e9;
  slots.forEach((sl, i) => {
    if (sl.b) return;
    const s = (i * sp + off) % LEN;
    const d = ((LOAD_S - s) % LEN + LEN) % LEN;
    const dd = Math.min(d, LEN - d);
    if (dd < bd) { bd = dd; best = i; }
  });
  return best;
}

/* ---------------------------------------------------------------- the careful player */
function oracle(pic, p, seed) {
  const rnd = mulberry32(seed);
  const S = makeSand(pic, p.G, rnd);
  const K = p.K - 1, sp = LEN / K;
  const slots = Array.from({ length: K }, () => ({ b: null }));
  const unassigned = S.count.slice();
  const seq = [];
  let off = 0, cool = 0, lastDrain = 0;
  const dt = 1 / 60;
  for (let tick = 0; tick < 60 * 900; tick++) {
    off = (off + SPEED * dt) % LEN;
    cool -= dt;
    slots.forEach((sl, i) => {
      const b = sl.b; if (!b) return;
      const span = colsUnder(S, (i * sp + off) % LEN);
      if (span) { const got = drain(S, span[0], span[1], b.c, Math.min(PER_TICK, b.cap - b.fill), rnd).length; if (got) { b.fill += got; lastDrain = tick; } }
      if (b.fill >= b.cap) { sl.b = null; b.rec.done = tick; }
    });
    if (cool <= 0 && unassigned.some(x => x > 0)) {
      const free = nearestFree(slots, off, sp);
      if (free >= 0) {
        const bc = bottomCounts(S);
        const onBelt = new Array(S.keys.length).fill(0);
        slots.forEach(sl => { if (sl.b) onBelt[sl.b.c] += sl.b.cap - sl.b.fill; });
        let best = -1, bv = -1e9;
        for (let c = 0; c < S.keys.length; c++) {
          if (!unassigned[c]) continue;
          const v = bc[c] * 4 - onBelt[c] * 0.25 + unassigned[c] * 0.01;
          if (v > bv) { bv = v; best = c; }
        }
        const busy = slots.some(sl => sl.b);
        if (best >= 0 && (bc[best] > 0 || !busy)) {
          const cap = Math.min(p.cap, unassigned[best]);
          unassigned[best] -= cap;
          const rec = { c: best, cap, add: tick, done: Infinity };
          slots[free].b = { c: best, cap, fill: 0, rec };
          seq.push(rec);
          cool = 0.6;
        }
      }
    }
    stepSand(S, rnd);
    if (tick - lastDrain > 60 * 30 && slots.every(sl => sl.b)) return null;
    if (S.left === 0) return { seq, keys: S.keys, count: S.count, seconds: tick / 60 };
  }
  return null;
}

/* ---------------------------------------------------------------- levels */
const HAND = [
  null,
  { pic: 'sunset', G: 3, K: 5, cap: 260, cols: 2 },
  { pic: 'apple', G: 3, K: 5, cap: 220, cols: 2 },
  { pic: 'boat', G: 3, K: 4, cap: 200, cols: 3 },
  { pic: 'house', G: 3, K: 4, cap: 190, cols: 3, hidden: 0.45 },
  { pic: 'cactus', G: 3, K: 4, cap: 180, cols: 3, hidden: 0.25 },
  { pic: 'fish', G: 3, K: 4, cap: 170, cols: 3, twin: 0.25, twinIntro: true },
  { pic: 'mushroom', G: 3, K: 4, cap: 160, cols: 3, hidden: 0.25, twin: 0.2 },
  { pic: 'tree', G: 3, K: 3, cap: 170, cols: 3, hidden: 0.3 },
  { pic: 'tea', G: 3, K: 4, cap: 150, cols: 4, hidden: 0.3, twin: 0.25 },
  { pic: 'tulip', G: 3, K: 3, cap: 150, cols: 3, hidden: 0.3, twin: 0.2 }
];
function curve(n, rnd) {
  const t = n - 10, breather = n % 5 === 0;
  const pool = PICTURES.filter(p => p.id !== 'sunset');
  const pic = pool[(hash('grain-pic-' + n) + n) % pool.length].id;
  const fine = t > 15 && rnd() < 0.35;
  return {
    pic, G: fine ? 4 : 3, mirror: rnd() < 0.5,
    K: breather ? 4 : (rnd() < Math.min(0.75, 0.3 + t * 0.015) ? 3 : 4),
    cap: Math.max(90, Math.round((fine ? 210 : 150) - t * 1.2 - rnd() * 20)),
    cols: rnd() < 0.5 ? 3 : 4,
    hidden: rnd() < 0.7 ? 0.2 + rnd() * 0.25 : 0, twin: rnd() < 0.5 ? 0.08 + rnd() * 0.1 : 0
  };
}
const cache = new Map();
function make(tag, n, p) {
  const ck = tag + n;
  if (cache.has(ck)) return cache.get(ck);
  let pic = PICTURES.find(x => x.id === p.pic);
  if (p.mirror) pic = { ...pic, rows: pic.rows.map(r => [...r].reverse().join('')) };
  const seed = hash(`grain-${ck}`);
  let o = null, K = p.K;
  for (let tries = 0; tries < 4 && !o; tries++) {
    o = oracle(pic, { ...p, K }, seed + tries);
    if (!o) K++;
  }
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  // deal the careful player's order into columns, each column keeping it
  const cols = Array.from({ length: p.cols }, () => []);
  const items = o.seq.map(b => ({ c: b.c, cap: b.cap, hidden: false, twin: false, add: b.add, done: b.done }));
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    let ci;
    const lens = cols.map(c => c.length), min = Math.min(...lens);
    const pool = cols.map((c, k) => k).filter(k => lens[k] <= min + 1);
    ci = pool[Math.floor(rnd() * pool.length)];
    // tie two buckets only where the careful player had both on the belt at once
    const nx = items[i + 1];
    const eligible = p.twin && nx && i > 1 && nx.add < it.done && nx.add - it.add < 60 * 3;
    // the level that introduces tied buckets shows one early
    const force = eligible && p.twinIntro && !items.slice(0, i).some(b => b.twin) && i >= 3;
    if (eligible && (force || rnd() < p.twin)) {
      it.twin = true; cols[ci].push(it, items[i + 1]); i++; continue;
    }
    cols[ci].push(it);
  }
  items.forEach(b => { delete b.add; delete b.done; });
  if (p.hidden) cols.forEach(col => col.forEach((b, k) => { if (k > 0 && rnd() < p.hidden) b.hidden = true; }));
  const L = { n, tag, pic, G: p.G, K, cap: p.cap, cols, keys: o.keys, count: o.count, seed,
              seconds: o.seconds, buckets: items.length };
  cache.set(ck, L);
  return L;
}
export function level(n) { return make('L', n, HAND[n] || curve(n, mulberry32(hash('grain-curve-' + n)))); }
export function daily(seed) {
  const rnd = mulberry32(seed);
  const p = curve(20 + Math.floor(rnd() * 10), rnd);
  p.pic = PICTURES.filter(x => x.id !== 'sunset')[seed % (PICTURES.length - 1)].id;
  return make('D', seed, p);
}
export function pictureFor(n) { return level(n).pic; }
export const TWISTS = {
  4: { id: 'hidden', title: 'Covered buckets', text: 'The cloth comes off when a bucket reaches the front.' },
  6: { id: 'twin', title: 'Tied buckets', text: 'Two buckets roped together go on the belt together.' }
};
export { SANDS };

/** The picture a level shows, without simulating the level (for the gallery). */
export function picOf(n) {
  const p = HAND[n] || curve(n, mulberry32(hash('grain-curve-' + n)));
  const pic = PICTURES.find(x => x.id === p.pic);
  return p.mirror ? { ...pic, rows: pic.rows.map(r => [...r].reverse().join('')) } : pic;
}
