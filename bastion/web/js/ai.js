// Keepfall — the opposing lord. It aims the way you do: it traces shots
// through the real field with the real wind and picks the one that lands
// closest to what it wants to hit. Then its hand shakes by the lord's error,
// which is what the campaign turns down level by level.
import { COLS, unitById } from './data.js';
import { trace, keepCenter, launcher, at } from './world.js';
import { gauss } from './rng.js';

const DEG = Math.PI / 180;

/** Best (angle, power) for a side and unit to land nearest a target. */
export function solve(f, side, unitId, target) {
  let best = null;
  const own = side === 0 ? c => c <= 8 : c => c >= COLS - 9;
  const evalShot = (a, p) => {
    const t = trace(f, side, unitId, a, p, 6);
    let d = Math.hypot(t.x - target.x, t.y - target.y);
    if (t.out) d += 40;
    else if (own(t.c) && unitId !== 'mason') d += 30;      // never shell your own walls
    if (!best || d < best.d) best = { a, p, d, t };
  };
  for (let a = 12; a <= 82; a += 2.5) for (let p = 0.32; p <= 1.001; p += 0.034) evalShot(a * DEG, p);
  const a0 = best.a, p0 = best.p;
  for (let da = -2.5; da <= 2.5; da += 0.5) for (let dp = -0.034; dp <= 0.034; dp += 0.006) {
    const p = p0 + dp; if (p < 0.15 || p > 1) continue;
    evalShot(a0 + da * DEG, p);
  }
  return best;
}

/** What the lord wants to hit with a given unit. */
function targetFor(f, side, unitId) {
  const foe = 1 - side;
  const k = keepCenter(f, foe);
  if (unitId === 'mason') {
    // a wall two to three columns in front of its own keep
    const mine = keepCenter(f, side) || launcher(f, side);
    const col = side === 0 ? Math.floor(mine.x) + 3 : Math.floor(mine.x) - 3;
    let r = 0; while (r < 60 && !at(f, col, r)) r++;
    return { x: col + 0.5, y: r - 0.5 };
  }
  if (!k) return { x: side === 0 ? COLS - 4 : 4, y: 30 };
  if (unitId === 'bomb') return { x: k.x + (side === 0 ? -1.2 : 1.2), y: k.y };
  return k;
}

/** How exposed is a keep: blocks standing between it and the enemy. */
function cover(f, side) {
  const k = keepCenter(f, side); if (!k) return 0;
  const dir = side === 0 ? 1 : -1;
  let n = 0;
  for (let dc = 1; dc <= 5; dc++) for (let dr = -3; dr <= 1; dr++) if (at(f, Math.floor(k.x) + dc * dir, Math.floor(k.y) + dr)) n++;
  return n;
}
function woodNear(f, side) {
  const k = keepCenter(f, side); if (!k) return 0;
  let n = 0;
  for (let dc = -3; dc <= 3; dc++) for (let dr = -3; dr <= 3; dr++) {
    const c = at(f, Math.floor(k.x) + dc, Math.floor(k.y) + dr);
    if (c && c.m === 'wood') n++;
  }
  return n;
}

/** Pick a unit from the ready ones, then a shot with the lord's error. */
export function decide(f, side, ready, err, rng, smart = 1) {
  const foe = 1 - side;
  const scores = ready.map(id => {
    let s = 1 + rng() * 0.6;
    if (id === 'mason') s = cover(f, side) < 6 && f.keeps[side].hp < f.keeps[side].max ? 2.4 : 0.15;
    if (id === 'firepot') s = woodNear(f, foe) >= 4 ? 2.2 : 0.5;
    if (id === 'bomb') s = 2.0;
    if (id === 'ram') s = cover(f, foe) >= 5 ? 2.1 : 1.1;
    if (id === 'cluster') s = 1.7;
    if (id === 'volley') s = woodNear(f, foe) >= 5 ? 1.4 : 0.7;
    if (id === 'catapult') s = 1.2;
    return { id, s: s * (0.5 + smart * 0.5) + rng() * (1 - smart) };
  }).sort((a, b) => b.s - a.s);
  const unitId = scores[0].id;
  const best = solve(f, side, unitId, targetFor(f, side, unitId));
  const a = best.a + gauss(rng) * err * DEG;
  const p = Math.max(0.2, Math.min(1, best.p + gauss(rng) * err * 0.0045));
  return { unitId, angle: a, power: p, ideal: best };
}

export { unitById };
