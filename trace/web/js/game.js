import { Store } from './store.js';
import { buildPath, pathLength, SHAPE_NAMES } from './path.js';
import { courseById, starTargets, starsFor } from './courses.js';
import { mulberry32 } from './rng.js';

// Trace — follow the line without leaving it.
// Leaving never ends the run; it costs time. That is the whole design.

const CYAN = '#45E0FF', VIOLET = '#9A7CFF', RED = '#FF6B8B', DIM = '#2C3A6B';
export const ACCENT = CYAN;

/** Random shapes for the modes that are not a fixed course. */
const FREE_SHAPES = SHAPE_NAMES.filter(s => s !== 'lissajous');

function box(g, inset = 46) {
  return { x: inset, y: inset, w: Math.max(40, g.w - inset * 2), h: Math.max(40, g.h - inset * 2) };
}

function segDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = dx * dx + dy * dy;
  let t = L ? ((px - a.x) * dx + (py - a.y) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}

/** Lays out one path and resets everything that is per-path. */
function newPath(g, spec) {
  const C = g.custom;
  const rng = mulberry32(spec.seed >>> 0);
  C.lane = spec.lane;
  C.shape = spec.shape;
  const area = box(g, Math.max(40, spec.lane + 24));
  C.poly = buildPath(spec.shape, spec.d, rng, area, 6, (2.4 + spec.d * 1.8) * area.h);
  C.len = pathLength(C.poly);
  C.cur = 0;
  C.pathStart = 0;
  C.spec = spec;
  if (C.mode === 'course') C.targets = starTargets(C.course, C.len, C.lane);
}

export const GAME = {
  id: 'trace', name: 'Trace',

  modes: [
    { id: 'classic', name: 'Classic',
      tagline: 'One path. The clock runs, and drifting is added to it.' },
    { id: 'precision', name: 'Precision',
      tagline: 'The narrowest lane and no clock. Only the drift is scored.',
      curve: { floor: 9000, ceil: 0 } },
    { id: 'attack', name: 'Time Attack',
      tagline: 'Forty-five seconds. Finish as many short paths as you can.',
      curve: { floor: 0, ceil: 9 } },
    { id: 'endless', name: 'Endless',
      tagline: 'Paths keep coming and narrow as they go. Drift too far and it is over.',
      curve: { floor: 0, ceil: 12 } }
  ],

  missions: [
    { id: 'trace-clean', text: 'Finish a path without leaving the line once',
      test: (run, g) => g.custom.offTime === 0 && !g.custom.voided && g.custom.cleared > 0 },
    { id: 'trace-fast', text: 'Finish Classic under 20 seconds effective',
      test: (run, g) => g.mode === 'classic' && !g.custom.voided && run.metric < 20000 },
    { id: 'trace-precision', text: 'Score 600 in Precision',
      test: (run, g) => g.mode === 'precision' && run.score >= 600 },
    { id: 'trace-attack', text: 'Clear six paths in Time Attack',
      test: (run, g) => g.mode === 'attack' && g.custom.cleared >= 6 },
    { id: 'trace-endless', text: 'Reach eight paths in Endless',
      test: (run, g) => g.mode === 'endless' && g.custom.cleared >= 8 },
    { id: 'trace-stars', text: 'Collect 18 stars across the courses',
      test: () => Store.totalStars() >= 18 },
    { id: 'trace-chapter', text: 'Earn three stars on every course in First Steps',
      test: () => ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].every(id => Store.starsIn(id) === 3) },
    { id: 'trace-daily', text: 'Complete a daily challenge', test: run => !!run.daily }
  ],

  rules: 'Drag from the ring to the end without leaving the line. Drifting costs time — it never ends the run.',
  hint: 'Stay on the line',
  metricLabelShort: 'effective time',
  curve: { floor: 42000, ceil: 11000 },      // inverted: lower effective time is better
  useAccuracy: false,

  /* ------------------------------------------------------------- set-up */
  init(g) {
    const C = g.custom;
    C.mode = g.courseId ? 'course' : g.mode;
    C.cleared = 0;
    C.offTime = 0;
    C.drift = 0;
    C.active = false;
    C.finished = false;
    C.voided = false;
    C.samples = [];
    C.lastSample = 0;
    C.budget = 2500;                    // Endless: milliseconds of drift allowed

    if (C.mode === 'course') {
      C.course = courseById(g.courseId);
      newPath(g, { seed: C.course.seed, shape: C.course.shape, d: C.course.d, lane: C.course.lane });
      const ghost = Store.ghost(g.courseId);
      C.ghost = (Store.settings.ghost !== false && ghost && ghost.length > 3) ? ghost : null;
      C.ghostBest = Store.bestOn(g.courseId);
      return;
    }

    const pick = () => FREE_SHAPES[Math.floor(g.rng() * FREE_SHAPES.length)];
    if (C.mode === 'precision') {
      newPath(g, { seed: g.seed, shape: pick(), d: 0.9, lane: 14 });
    } else if (C.mode === 'attack') {
      newPath(g, { seed: g.seed, shape: pick(), d: 0.25, lane: 32 });
    } else if (C.mode === 'endless') {
      newPath(g, { seed: g.seed, shape: pick(), d: 0.2, lane: 34 });
    } else {
      // Classic: difficulty follows the player's rank, as the spec asks.
      const best = Store.best('classic');
      const d = Math.max(0.3, Math.min(0.95, 0.3 + best / 1000 * 0.6));
      newPath(g, { seed: g.seed, shape: pick(), d, lane: 36 - 20 * d });
    }
  },

  resized(g) {
    const C = g.custom;
    if (!C.active && C.spec) newPath(g, C.spec);
  },

  /* ------------------------------------------------------------- input */
  down(g, p) {
    const C = g.custom, s = C.poly[0];
    if (!C.active && Math.hypot(p.x - s.x, p.y - s.y) < 48) {
      C.active = true;
      C.startAt = g.now;
      C.pathStart = g.now;
      C.mark = 0;
      g.snd.startHum();
      g.fx.burst(s.x, s.y, 12, g.fx.ACCENT, 0.2);
    }
  },
  up(g) { if (g.custom.active && !g.custom.finished) { g.custom.lift = g.now; g.snd.setHum(1); } },
  move(g) { if (g.custom.active) g.custom.lift = 0; },

  /* ------------------------------------------------------------ the run */
  update(g, dt) {
    const C = g.custom;
    if (!C.active || C.finished) return;

    // Lifting the finger is a pause, then the run is over. In the timed modes
    // it only ends the current path, not the run — otherwise one slip on path
    // seven throws away the whole minute.
    if (C.lift && g.now - C.lift > 300) {
      if (C.mode === 'attack' || C.mode === 'endless') {
        C.lift = 0; C.active = false; C.offTime += 400;
        this._next(g);
        return;
      }
      C.finished = true; C.voided = true; g.snd.stopHum(); g.snd.miss(); g.fx.shake(10, 300);
      return;
    }
    if (!g.pointer.down) return;

    const poly = C.poly;
    let bd = Infinity, bi = C.cur;
    for (let i = Math.max(0, C.cur - 6); i < Math.min(poly.length - 1, C.cur + 44); i++) {
      const d = segDist(g.pointer.x, g.pointer.y, poly[i], poly[i + 1]);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi > C.cur) C.cur = bi;
    const half = C.lane / 2;
    const off = Math.max(0, (bd - half) / half);
    if (bd > half) {
      C.offTime += dt;
      C.drift += (bd - half) * dt;
      if (C.mode === 'endless') C.budget -= dt;
      if (g.now - (C.lastSpray || 0) > 60) {
        C.lastSpray = g.now;
        g.fx.spray(g.pointer.x, g.pointer.y, 0, 1, 3, g.fx.BAD);
      }
    }
    g.snd.setHum(off);
    C.lastDist = bd;

    // Record the ghost: where the finger was, every 50 ms.
    if (g.now - C.lastSample > 50) {
      C.lastSample = g.now;
      C.samples.push({ t: Math.round(g.now - C.pathStart), f: C.cur / Math.max(1, poly.length - 3) });
      if (C.samples.length > 1500) C.samples.shift();
    }

    if (C.mode === 'endless' && C.budget <= 0) {
      C.finished = true; g.snd.stopHum(); g.snd.miss(); g.fx.shake(12, 320);
      return;
    }

    // A quiet marker every quarter of the path: progress you can hear.
    const frac = C.cur / Math.max(1, poly.length - 3);
    if (frac >= (C.mark + 1) * 0.25 && C.mark < 3) {
      C.mark++;
      g.snd.checkpoint();
    }

    if (C.cur >= poly.length - 3) {
      C.cleared++;
      g.fx.burst(poly[poly.length - 1].x, poly[poly.length - 1].y, 24, g.fx.ACCENT, 0.3);
      if (C.mode === 'attack' || C.mode === 'endless') {
        g.snd.checkpoint(); this._next(g);
      } else {
        C.finished = true; g.snd.stopHum();
      }
    }
  },

  /** Next path in the chained modes: a little harder, a little narrower.
   *  In Endless the lane keeps closing and the drift allowance shrinks with
   *  every path, so a run always ends — a mode a perfect player could play
   *  forever is not a mode, it is a screensaver. */
  _next(g) {
    const C = g.custom;
    const n = C.cleared;
    if (C.mode === 'endless') {
      C.budget = Math.max(500, C.budget - 110);
      if (n >= 25) { C.finished = true; g.snd.stopHum(); return; }
    }
    const d = Math.min(0.95, (C.mode === 'attack' ? 0.25 : 0.2) + n * 0.07);
    const lane = Math.max(C.mode === 'endless' ? 8 : 14,
                          (C.mode === 'attack' ? 32 : 34) - n * 2);
    newPath(g, { seed: (g.seed + n * 7919) >>> 0, shape: FREE_SHAPES[(n + 1) % FREE_SHAPES.length], d, lane });
    C.active = false;
    C.mark = 0;
    g.snd.setHum(0);
  },

  /* ------------------------------------------------------------- render */
  draw(g, c) {
    const C = g.custom, poly = C.poly;
    const trace = p => { c.beginPath(); poly.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); };

    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = DIM; c.lineWidth = C.lane; trace();
    c.strokeStyle = '#141B3C'; c.lineWidth = Math.max(1, C.lane - 3); trace();

    // the ghost of the best run, as a soft dot moving along the same path
    if (C.ghost && C.active) {
      const t = g.now - C.pathStart;
      let f = 0;
      for (let i = 1; i < C.ghost.length; i++) {
        if (C.ghost[i].t >= t) {
          const a = C.ghost[i - 1], b = C.ghost[i];
          const k = (t - a.t) / Math.max(1, b.t - a.t);
          f = a.f + (b.f - a.f) * k; break;
        }
        f = C.ghost[i].f;
      }
      const gi = Math.min(poly.length - 1, Math.round(f * (poly.length - 3)));
      const gp = poly[gi];
      if (gp) {
        c.save(); c.globalAlpha = 0.55;
        c.fillStyle = VIOLET;
        c.beginPath(); c.arc(gp.x, gp.y, 10, 0, 7); c.fill();
        c.globalAlpha = 0.22;
        c.beginPath(); c.arc(gp.x, gp.y, 19, 0, 7); c.fill();
        c.restore();
      }
    }

    if (C.cur > 0) {
      c.save();
      c.shadowColor = CYAN; c.shadowBlur = 18;
      c.strokeStyle = CYAN; c.lineWidth = Math.max(1, C.lane - 6); c.globalAlpha = 0.52;
      c.beginPath();
      for (let i = 0; i <= C.cur; i++) i ? c.lineTo(poly[i].x, poly[i].y) : c.moveTo(poly[i].x, poly[i].y);
      c.stroke(); c.globalAlpha = 1;
      c.restore();
    }

    const s = poly[0], e = poly[poly.length - 1];
    const pulse = 1 + Math.sin(g.now / 320) * 0.12;
    c.strokeStyle = C.active ? DIM : CYAN; c.lineWidth = 3;
    c.beginPath(); c.arc(s.x, s.y, 24, 0, 7); c.stroke();
    c.strokeStyle = CYAN; c.lineWidth = 3;
    c.beginPath(); c.arc(e.x, e.y, 20 * pulse, 0, 7); c.stroke();
    c.globalAlpha = 0.25;
    c.beginPath(); c.arc(e.x, e.y, 30 * pulse, 0, 7); c.stroke();
    c.globalAlpha = 1;

    if (!C.active) {
      c.fillStyle = '#A9B4DC'; c.font = '700 13px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(C.cleared ? 'NEXT PATH — START HERE' : 'START HERE', s.x, s.y + 46);
    }
    if (g.pointer.down && C.active) {
      c.fillStyle = C.lastDist > C.lane / 2 ? RED : CYAN;
      c.beginPath(); c.arc(g.pointer.x, g.pointer.y, 9, 0, 7); c.fill();
    }
  },

  /* ---------------------------------------------------------------- HUD */
  hud(g) {
    const C = g.custom;
    const t = C.active ? (g.now - C.startAt) : (C.startAt ? g.now - C.startAt : 0);
    if (C.mode === 'attack') {
      return [{ v: Math.max(0, Math.ceil((45000 - t) / 1000)), k: 'SECONDS LEFT' },
              { v: C.cleared, k: 'PATHS' },
              { v: (C.offTime / 1000).toFixed(1), k: 'OFF LINE' }];
    }
    if (C.mode === 'endless') {
      return [{ v: C.cleared, k: 'PATHS' },
              { v: (Math.max(0, C.budget) / 1000).toFixed(1), k: 'DRIFT LEFT' },
              { v: (t / 1000).toFixed(0), k: 'SECONDS' }];
    }
    return [{ v: (t / 1000).toFixed(1), k: 'SECONDS' },
            { v: (C.offTime / 1000).toFixed(1), k: 'OFF LINE' },
            { v: Math.round((C.cur / Math.max(1, C.poly.length - 3)) * 100) + '%', k: 'DONE' }];
  },
  progress(g) {
    const C = g.custom;
    if (C.mode === 'attack') return C.active || C.startAt ? (g.now - C.startAt) / 45000 : 0;
    if (C.mode === 'endless') return 1 - Math.max(0, C.budget) / 2500;
    return C.cur / Math.max(1, C.poly.length - 3);
  },
  done(g) {
    const C = g.custom;
    if (C.mode === 'attack') return C.startAt ? (g.now - C.startAt) >= 45000 : false;
    return !!C.finished;
  },

  /* ------------------------------------------------------------ scoring */
  metric(g) {
    const C = g.custom;
    if (C.mode === 'attack' || C.mode === 'endless') {
      return C.cleared + Math.min(0.9, (C.cur / Math.max(1, C.poly.length - 3)));
    }
    if (C.voided || !C.active) return 1e9;
    const penalty = C.offTime * 2 + C.drift * 0.5;
    if (C.mode === 'precision') return penalty;
    return (g.now - C.startAt) + penalty;
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.mode === 'attack' || C.mode === 'endless') {
      return `${C.cleared} path${C.cleared === 1 ? '' : 's'} cleared`;
    }
    if (C.voided) return 'Run voided — finger lifted';
    if (C.mode === 'precision') return `${(C.offTime / 1000).toFixed(2)} s off the line`;
    return `${(this.metric(g) / 1000).toFixed(2)} s effective`;
  },
  breakdown(g) {
    const C = g.custom;
    const total = Math.max(1, g.now - (C.startAt || g.now));
    const clean = Math.max(0, 1 - C.offTime / total);
    if (C.mode === 'attack' || C.mode === 'endless') {
      return [
        { name: 'Paths cleared', value: C.cleared, frac: Math.min(1, C.cleared / 10) },
        { name: 'Clean', value: `${Math.round(clean * 100)}%`, frac: clean },
        { name: 'Time off the line', value: `${(C.offTime / 1000).toFixed(1)} s`,
          frac: Math.max(0, 1 - C.offTime / 8000) }
      ];
    }
    return [
      { name: 'Raw time', value: `${(total / 1000).toFixed(2)} s`,
        frac: Math.max(0, Math.min(1, (40000 - total) / 30000)) },
      { name: 'Clean', value: `${Math.round(clean * 100)}%`, frac: clean },
      { name: 'Drift penalty', value: `${(C.drift / 1000).toFixed(1)}`,
        frac: Math.max(0, 1 - C.drift / 9000) }
    ];
  },

  /** Stars and ghost are saved by the shell once the run is scored. */
  finishCourse(g) {
    const C = g.custom;
    if (C.mode !== 'course' || C.voided) return null;
    const eff = this.metric(g);
    const stars = starsFor(eff, C.targets);
    const res = Store.recordCourse(C.course.id, eff, stars);
    if (res.improvedTime) Store.setGhost(C.course.id, C.samples);
    return { ...res, stars, effective: eff, targets: C.targets, course: C.course };
  },

  rewardDetail(g) {
    const C = g.custom;
    const total = Math.max(1, g.now - (C.startAt || g.now));
    const clean = Math.max(0, 1 - C.offTime / total);
    return `<div class="card-h">Where the time went</div>
      <p class="hint-line" style="margin:8px 0 0">
        You held the line for ${(clean * 100).toFixed(1)}% of the run.
        Time spent off it: ${(C.offTime / 1000).toFixed(2)} s, which cost
        ${((C.offTime * 2 + C.drift * 0.5) / 1000).toFixed(2)} s once the penalty is applied.
        Raw time was ${(total / 1000).toFixed(2)} s — the same run without a single
        wobble would have scored as ${(total / 1000).toFixed(2)} s effective.</p>`;
  },

  /** A line being traced, with the finger running along it. */
  homeArt(c, w, h, t) {
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const x = 14 + (w - 28) * i / 90;
      const y = h / 2 + Math.sin(i / 90 * Math.PI * 2.3) * (h * 0.26)
                      + Math.sin(i / 90 * Math.PI * 5.1 + 1.2) * (h * 0.09);
      pts.push({ x, y });
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = DIM; c.lineWidth = 20;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.strokeStyle = '#141B3C'; c.lineWidth = 17;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();

    const k = (t / 3400) % 1;
    const n = Math.max(0, Math.min(pts.length - 1, Math.floor(k * pts.length)));
    c.save(); c.shadowColor = CYAN; c.shadowBlur = 14;
    c.strokeStyle = CYAN; c.lineWidth = 13; c.globalAlpha = 0.6;
    c.beginPath();
    for (let i = 0; i <= n; i++) i ? c.lineTo(pts[i].x, pts[i].y) : c.moveTo(pts[i].x, pts[i].y);
    c.stroke(); c.restore(); c.globalAlpha = 1;
    const p = pts[Math.min(n, pts.length - 1)];
    c.fillStyle = CYAN; c.beginPath(); c.arc(p.x, p.y, 7, 0, 7); c.fill();
  }
};
