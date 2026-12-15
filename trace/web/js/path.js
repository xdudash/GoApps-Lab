// Path shapes for Trace.
//
// Every shape is written in a unit square and then mapped into the play area,
// so the same course is the same course on any screen, and a thumbnail is the
// same code drawn into a small box. Paths are resampled to equal spacing,
// which keeps progress, drift and ghost replays honest: a step along the path
// is the same distance everywhere.

const TAU = Math.PI * 2;

/* ------------------------------------------------------------ the shapes */
/* Each returns points in [0,1] x [0,1]. `j` is a jitter function returning
   roughly -1..1, so a course can be recognisable yet never pixel-identical. */

const SHAPES = {
  /** Up and down the screen in lanes — the plain one, and the widest test. */
  serpentine(d, j) {
    const rows = 4 + Math.round(d * 3), cols = 3, pts = [];
    for (let r = 0; r < rows; r++) {
      const idx = [...Array(cols).keys()];
      if (r % 2) idx.reverse();
      for (const c of idx) {
        pts.push([(c + 0.5) / cols + j() * 0.07, (r + 0.5) / rows + j() * 0.05]);
      }
    }
    return pts.reverse();
  },

  /** Wound inwards. The turn gets tighter the further you go. */
  spiral(d, j) {
    const turns = 2 + d * 1.6, n = 150, pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = t * TAU * turns, r = 0.47 * (1 - t * 0.82);
      pts.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r * 1.5]);
    }
    return pts;
  },

  /** A Lissajous figure — the family that gives eights, knots and ribbons. */
  lissajous(d, j, a = 3, b = 2, delta = Math.PI / 2) {
    const n = 220, pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n * TAU;
      pts.push([0.5 + 0.44 * Math.sin(a * t + delta), 0.5 + 0.46 * Math.sin(b * t)]);
    }
    return pts;
  },

  /** Hard corners. Smoothing rounds them, but barely. */
  zigzag(d, j) {
    const n = 7 + Math.round(d * 4), pts = [];
    for (let i = 0; i <= n; i++) {
      pts.push([i % 2 ? 0.80 + j() * 0.05 : 0.20 + j() * 0.05, 1 - i / n * 0.94 - 0.03]);
    }
    return pts;
  },

  /** A sine that tightens as it climbs. */
  wave(d, j) {
    const n = 140, f = 2.2 + d * 2.4, pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([0.5 + Math.sin(t * Math.PI * f) * (0.20 + t * 0.22), 1 - t * 0.94 - 0.03]);
    }
    return pts;
  },

  /** Right angles, climbing. Each corner is a place to overshoot. */
  stair(d, j) {
    const steps = 4 + Math.round(d * 3), pts = [];
    let x = 0.14, y = 0.94;
    pts.push([x, y]);
    for (let i = 0; i < steps; i++) {
      x += (0.72 / steps) * (i % 2 ? -1 : 1) * 1.6;
      x = Math.max(0.12, Math.min(0.88, x));
      pts.push([x, y]);
      y -= 0.9 / steps;
      pts.push([x, y]);
    }
    return pts;
  },

  /** Half-circles stacked up the screen, each turning the other way. */
  arcs(d, j) {
    const n = 3 + Math.round(d * 2), pts = [];
    const span = 0.92 / n;
    for (let k = 0; k < n; k++) {
      const cy = 0.96 - k * span - span / 2;
      const r = span / 2;
      const side = k % 2 ? 1 : -1;
      for (let i = 0; i <= 44; i++) {
        const a = Math.PI / 2 - Math.PI * (i / 44) * side;
        pts.push([0.5 + Math.cos(a) * r * 2.2 * side, cy - Math.sin(a) * r]);
      }
    }
    return pts;
  },

  /** A long loop with a crossing — the finger has to pass its own trail. */
  knot(d, j) { return SHAPES.lissajous(d, j, 3, 4, Math.PI / 2); },
  ribbon(d, j) { return SHAPES.lissajous(d, j, 5, 4, Math.PI / 3); },
  eight(d, j) { return SHAPES.lissajous(d, j, 1, 2, Math.PI / 2); },
  orbit(d, j) {
    const n = 180, pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = t * TAU, wob = 1 + Math.sin(a * (3 + Math.round(d * 3))) * (0.06 + d * 0.10);
      pts.push([0.5 + Math.cos(a) * 0.42 * wob, 0.5 + Math.sin(a) * 0.45 * wob]);
    }
    return pts;
  }
};

export const SHAPE_NAMES = Object.keys(SHAPES);

/* ------------------------------------------------------- smooth + sample */

/** Catmull-Rom through the waypoints, so corners are turns rather than kinks. */
function smooth(pts, steps) {
  if (pts.length < 3) return pts.map(p => ({ x: p[0], y: p[1] }));
  const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
             (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
             (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
             (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
             (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      });
    }
  }
  const last = pts[pts.length - 1];
  out.push({ x: last[0], y: last[1] });
  return out;
}

/** Equal spacing, so one step along the path is one distance everywhere. */
function resample(poly, step) {
  if (poly.length < 2) return poly;
  const out = [poly[0]];
  let acc = 0, a = poly[0];
  for (let i = 1; i < poly.length; i++) {
    const b = poly[i];
    let d = Math.hypot(b.x - a.x, b.y - a.y);
    // walk from a towards b, dropping a point every `step` of real distance
    while (acc + d >= step) {
      const t = (step - acc) / d;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      out.push(p);
      a = p;
      d = Math.hypot(b.x - a.x, b.y - a.y);
      acc = 0;
    }
    acc += d;
    a = b;
  }
  const last = poly[poly.length - 1];
  if (Math.hypot(last.x - out[out.length - 1].x, last.y - out[out.length - 1].y) > step * 0.4) {
    out.push(last);
  }
  return out;
}

/** Cuts a path down to a target length, so no course is a marathon. */
function trim(poly, maxLen) {
  let L = 0;
  for (let i = 1; i < poly.length; i++) {
    L += Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y);
    if (L > maxLen) return poly.slice(0, i + 1);
  }
  return poly;
}

/** Total length of a polyline, in the units it is drawn in. */
export function pathLength(poly) {
  let L = 0;
  for (let i = 1; i < poly.length; i++) L += Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y);
  return L;
}

/**
 * Build a playable path.
 * @param shape one of SHAPE_NAMES
 * @param d     difficulty 0..1 — more waypoints, tighter turns
 * @param rng   seeded random, so a course is the same course every time
 * @param box   {x, y, w, h} the area the path must fit inside
 * @param step   spacing between samples, in pixels
 * @param maxLen cut the path here. A path should be a few screens long, never
 *               a marathon: the looping shapes (orbits, knots) would otherwise
 *               run several times longer than the ones that do not, and no
 *               single star target could fairly cover both. The caller decides,
 *               because the cap belongs to the play area — a thumbnail drawn in
 *               a 150x60 box must show the whole shape, not a third of it.
 */
export function buildPath(shape, d, rng, box, step = 6, maxLen = Infinity) {
  const j = () => (rng() - 0.5) * 2;
  const raw = (SHAPES[shape] || SHAPES.serpentine)(d, j);

  // fit the unit shape to the box, keeping its proportions sane
  const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sx = (x1 - x0) < 1e-6 ? 1 : box.w / (x1 - x0);
  const sy = (y1 - y0) < 1e-6 ? 1 : box.h / (y1 - y0);
  const mapped = raw.map(p => [box.x + (p[0] - x0) * sx, box.y + (p[1] - y0) * sy]);

  return trim(resample(smooth(mapped, 16), step), maxLen);
}
