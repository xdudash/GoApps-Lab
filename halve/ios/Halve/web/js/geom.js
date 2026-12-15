// Halve — the geometry. Polygons only: shoelace area and Sutherland-Hodgman
// clipping. Everything the game claims about a cut is measured here.

/** Signed-area magnitude of a ring. */
export function area(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

/** Keeps the half-plane where side(p) >= 0. */
export function clip(ring, side) {
  const out = [];
  for (let i = 0, n = ring.length; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const da = side(a), db = side(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

/** Total area of a shape, holes removed. */
export function shapeArea(shape) {
  let a = area(shape.outer);
  for (const h of shape.holes) a -= area(h);
  return Math.max(0, a);
}

/** The two areas a line through p in direction dir leaves behind. */
export function split(shape, p, dir) {
  const side = s => q => s * ((q.x - p.x) * dir.y - (q.y - p.y) * dir.x);
  let left = area(clip(shape.outer, side(1)));
  let right = area(clip(shape.outer, side(-1)));
  for (const h of shape.holes) {
    left -= area(clip(h, side(1)));
    right -= area(clip(h, side(-1)));
  }
  return { left: Math.max(0, left), right: Math.max(0, right) };
}

/** How far from an even split a cut landed, as a fraction of the whole: 0 is
 *  perfect, 1 is everything on one side. */
export function cutError(shape, p, dir, ratio = 0.5) {
  const { left, right } = split(shape, p, dir);
  const tot = left + right;
  if (tot <= 0) return 1;
  return Math.abs(left / tot - ratio) / Math.max(ratio, 1 - ratio);
}

/**
 * The line parallel to the player's cut that would have been perfect.
 * For any direction there is exactly one such line, so this is a fair thing to
 * show afterwards: it answers "how far off was I", not "what was the one right
 * answer", because every angle has a right answer.
 *
 * Returns the point the perfect line passes through.
 */
export function perfectParallel(shape, dir, ratio = 0.5) {
  const n = { x: -dir.y, y: dir.x };                 // the cut's normal
  let lo = -2, hi = 2;                               // shapes live inside r = 1
  const fracAt = d => {
    const p = { x: n.x * d, y: n.y * d };
    const { left, right } = split(shape, p, dir);
    const tot = left + right;
    return tot > 0 ? left / tot : 0;
  };
  const target = ratio;
  const up = fracAt(hi) > fracAt(lo);
  for (let i = 0; i < 40; i++) {                     // 40 halvings: ~1e-12
    const mid = (lo + hi) / 2;
    const f = fracAt(mid);
    if ((f < target) === up) lo = mid; else hi = mid;
  }
  const d = (lo + hi) / 2;
  return { x: n.x * d, y: n.y * d };
}
