// Tally — the track: rows of numbered blocks, loose balls, lane walls.
//
// Units are lanes: the track is 5 lanes wide and y grows up the screen. A block
// is one lane square. Every row is built around a planned route: the generator
// carries `safe`, the length a player following that route would have, and
// makes sure the route's block in every row costs less than that — so a run is
// always survivable — while the other lanes are free to be anything.
import { mulberry32, hash } from './rng.js';

export const LANES = 5;
export const START_LEN = 5;

const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

/** Difficulty for a level (1-based). The first ten are tuned by hand. */
const HAND = [
  // rows, gap between rows, max block value, wall chance, full-row chance, balls per gap, lone blocks per gap, speed
  { rows: 8,  gap: 4.4, maxV: 3,  walls: 0,    full: 0.0,  balls: 3, lone: 0, speed: 3.3 },
  { rows: 10, gap: 4.2, maxV: 5,  walls: 0,    full: 0.35, balls: 3, lone: 1, speed: 3.4 },
  { rows: 12, gap: 4.0, maxV: 7,  walls: 0.2,  full: 0.5,  balls: 3, lone: 1, speed: 3.5 },
  { rows: 13, gap: 4.0, maxV: 9,  walls: 0.45, full: 0.5,  balls: 3, lone: 1, speed: 3.6 },
  { rows: 14, gap: 3.9, maxV: 11, walls: 0.5,  full: 0.55, balls: 4, lone: 1, speed: 3.7 },
  { rows: 15, gap: 3.8, maxV: 13, walls: 0.55, full: 0.6,  balls: 4, lone: 2, speed: 3.8 },
  { rows: 16, gap: 3.8, maxV: 15, walls: 0.6,  full: 0.6,  balls: 4, lone: 2, speed: 3.9 },
  { rows: 17, gap: 3.7, maxV: 17, walls: 0.6,  full: 0.65, balls: 4, lone: 2, speed: 4.0 },
  { rows: 18, gap: 3.6, maxV: 19, walls: 0.65, full: 0.65, balls: 4, lone: 2, speed: 4.1 },
  { rows: 20, gap: 3.6, maxV: 21, walls: 0.7,  full: 0.7,  balls: 4, lone: 2, speed: 4.2 }
];
export const HAND_COUNT = HAND.length;

export function levelParams(n) {
  if (n <= HAND.length) return HAND[n - 1];
  const k = n - HAND.length;
  return {
    rows: Math.min(45, 20 + Math.floor(k * 0.6)),
    gap: Math.max(3.0, 3.6 - k * 0.02),
    maxV: Math.min(60, 21 + Math.floor(k * 1.2)),
    walls: Math.min(0.85, 0.7 + k * 0.005),
    full: Math.min(0.8, 0.7 + k * 0.004),
    balls: 4, lone: k > 20 ? 3 : 2,
    speed: Math.min(5.4, 4.2 + k * 0.03)
  };
}

/** Endless: difficulty grows with distance instead of level number. */
export function endlessParams(dist) {
  const k = dist / 40;
  return {
    gap: Math.max(3.0, 4.2 - k * 0.08),
    maxV: Math.min(99, Math.round(6 + k * 4)),
    walls: Math.min(0.85, 0.3 + k * 0.06),
    full: Math.min(0.85, 0.45 + k * 0.04),
    balls: k > 8 ? 3 : 4, lone: k > 3 ? 2 : 1,
    ballMax: 5,
    // the route's block takes a growing share of what you have: endless ends
    minFrac: Math.min(0.85, 0.3 + k * 0.035), share: Math.min(0.92, 0.65 + k * 0.02),
    speed: Math.min(5.8, 3.5 + k * 0.08)
  };
}

/**
 * A row generator. Each call to next(lenNow) appends one row plus the balls and
 * walls in the gap before it. `lenNow` lets endless runs plan around the
 * player's real length; fixed tracks pass nothing and plan around the route.
 */
export function createBuilder(seed, paramsAt) {
  const rng = mulberry32(seed);
  const B = { rows: [], balls: [], walls: [], y: 4, route: 2, safe: START_LEN, rng };

  B.next = (lenNow = null) => {
    const P = paramsAt(B);
    if (lenNow != null) B.safe = Math.min(B.safe, lenNow);
    const gap = P.gap + rng() * 1.2;
    const y0 = B.y, y1 = B.y + gap;            // the open stretch before the row
    // walls from the previous row up to shortly before this one, so there is
    // always room to change lane before the next blocks arrive
    const prevRow = B.rows[B.rows.length - 1];
    if (prevRow && rng() < P.walls) {
      const n = rng() < 0.4 ? 2 : 1;
      const used = new Set();
      for (let k = 0; k < n; k++) {
        const x = ri(rng, 1, LANES - 1);
        if (used.has(x)) continue;
        used.add(x);
        B.walls.push({ x, y0: prevRow.y + 1, y1: y1 - 2.0 - rng() * 0.6 });
      }
    }
    // the route may move one or two lanes; the walls end before the row
    const oldRoute = B.route;
    if (rng() < 0.6) B.route = Math.max(0, Math.min(LANES - 1, B.route + ri(rng, -2, 2)));
    // loose balls in the stretch; one on the route's corridor when the plan runs low
    const corridorLane = oldRoute;
    const nb = ri(rng, Math.max(0, P.balls - 2), P.balls);
    const placed = [];
    if (B.safe < 4) {
      // running low on the plan: a guaranteed ball in the corridor
      const by = y0 + 1.2 + rng() * Math.max(0.5, gap - 3.4), n = ri(rng, 3, 5);
      placed.push({ lane: corridorLane, y: by });
      B.balls.push({ x: corridorLane + 0.5, y: by, n, taken: false, onRoute: true });
      B.safe += n;
    }
    for (let k = 0; k < nb; k++) {
      const lane = k === 0 && B.safe < 8 ? corridorLane : ri(rng, 0, LANES - 1);
      const by = y0 + 1.2 + rng() * Math.max(0.5, gap - 3.4);
      if (placed.some(p => p.lane === lane && Math.abs(p.y - by) < 1.1)) continue;
      const n = ri(rng, 1, Math.min(P.ballMax || 99, 3 + Math.floor(P.maxV / 9)) + (B.safe < 6 ? 2 : 0));
      placed.push({ lane, y: by });
      B.balls.push({ x: lane + 0.5, y: by, n, taken: false, onRoute: lane === corridorLane });
      if (lane === corridorLane) B.safe += n;
    }
    // lone blocks in the stretch, never in the route's corridor
    const lone = [];
    const nl = P.lone ? ri(rng, 0, P.lone) : 0;
    for (let k = 0; k < nl && gap > 4.2; k++) {
      const lane = ri(rng, 0, LANES - 1);
      if (lane === corridorLane) continue;
      const ly = y0 + 1.1 + rng() * (gap - 4.2);   // top stays 2.1 below the row
      if (placed.some(p => p.lane === lane && Math.abs(p.y - ly - 0.5) < 1.4)) continue;
      if (lone.some(l => Math.abs(l.y - ly) < 1.2)) continue;
      const v = ri(rng, 1, Math.max(2, Math.round(P.maxV * 0.7)));
      lone.push({ y: ly, blocks: [{ lane, v, v0: v, hit: 0, dead: false }], route: -1, lone: true });
    }
    // the row
    const ry = y1;
    const full = B.rows.length > 0 && rng() < P.full;
    const lanes = [];
    if (full) for (let l = 0; l < LANES; l++) lanes.push(l);
    else {
      const count = ri(rng, 1, 3);
      const pool = [0, 1, 2, 3, 4];
      for (let k = 0; k < count; k++) lanes.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    }
    // never ask the route for its last ball: an empty lane instead
    if (B.safe <= 1 && lanes.includes(B.route)) lanes.splice(lanes.indexOf(B.route), 1);
    const blocks = [];
    const cap = Math.max(1, Math.min(P.maxV, B.safe - 1, Math.floor(B.safe * (P.share || 0.6))));
    for (const lane of lanes) {
      let v;
      if (lane === B.route) v = ri(rng, Math.max(1, Math.ceil(cap * (P.minFrac || 0))), cap);
      else v = ri(rng, 1, P.maxV);
      blocks.push({ lane, v, v0: v, hit: 0, dead: false });
    }
    // a full row's route block is affordable; others may be cheaper too
    const routeBlock = blocks.find(b => b.lane === B.route);
    if (routeBlock) B.safe -= routeBlock.v;
    blocks.sort((a, b) => a.lane - b.lane);
    lone.sort((a, b) => a.y - b.y);
    for (const l of lone) B.rows.push(l);
    B.rows.push({ y: ry, blocks, route: B.route });
    B.y = ry + 1;
    return B.rows[B.rows.length - 1];
  };
  return B;
}

/** A complete fixed track: a level, or the day's track. */
export function buildTrack(seed, P) {
  const B = createBuilder(seed, () => P);
  for (let i = 0; i < P.rows; i++) B.next();
  return { rows: B.rows, balls: B.balls, walls: B.walls, finish: B.y + 4, plannedLen: B.safe, speed: P.speed };
}

export function level(n) {
  const P = levelParams(n);
  const t = buildTrack(hash(`tally-level-${n}`), P);
  t.level = n;
  // level 1 is a pure lesson: steer around two lone blocks, pick balls up
  if (n === 1) {
    t.rows.forEach((r, i) => r.blocks.forEach(b => { b.v = b.v0 = Math.min(b.v, i < 2 ? 1 : 3); }));
    t.plannedLen = planned(t);
  }
  return t;
}

export function dailyTrack(seed) {
  const P = { rows: 30, gap: 4.6, maxV: 24, walls: 0.65, full: 0.65, balls: 3, speed: 4.0 };
  const t = buildTrack(seed, P);
  t.level = 0;
  return t;
}

/** Length at the finish for a player who follows the planned route. */
export function planned(t) {
  let len = START_LEN;
  const ev = [];
  for (const b of t.balls) if (b.onRoute) ev.push([b.y, b.n]);
  for (const r of t.rows) { const blk = r.blocks.find(b => b.lane === r.route); if (blk) ev.push([r.y, -blk.v0]); }
  ev.sort((a, b) => a[0] - b[0]);
  for (const [, d] of ev) { len += d; if (len <= 0) return 0; }
  return len;
}

/** Stars for finishing a level with `len` balls left. */
export function starsFor(len, planned) {
  const ref = Math.max(3, planned);
  if (len >= ref) return 3;
  if (len >= Math.ceil(ref / 2)) return 2;
  return 1;
}
