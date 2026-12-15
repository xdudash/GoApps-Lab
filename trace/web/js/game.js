import { Store } from './store.js';
// Trace — follow the line without leaving it.
// Leaving never ends the run; it costs time. That is the whole design.

const LIME = '#4DE2FF', RED = '#FF5C7A', DIM = '#3C4A78';

/** Waypoints on a serpentine grid, jittered, then smoothed with Catmull-Rom.
 *  A free random walk kept folding back on itself and left the path bunched in
 *  one corner; a serpentine guarantees the path crosses the whole play area. */
function buildPath(g, d) {
  const m = 44;
  const cols = 3, rows = 4 + Math.round(d * 2);
  const cw = (g.w - m * 2) / cols, ch = (g.h - m * 2) / rows;
  const pts = [];
  for (let r = 0; r < rows; r++) {
    const idx = [...Array(cols).keys()];
    if (r % 2) idx.reverse();
    for (const ci of idx) {
      pts.push({
        x: m + cw * (ci + 0.5) + (g.rng() - 0.5) * cw * 0.55,
        y: m + ch * (r + 0.5) + (g.rng() - 0.5) * ch * 0.45
      });
    }
  }
  pts.reverse();                       // start at the bottom of the screen

  const poly = [];
  const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const steps = 30;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      poly.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
      });
    }
  }
  poly.push(pts[pts.length - 1]);
  return poly;
}

function segDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = dx * dx + dy * dy;
  let t = L ? ((px - a.x) * dx + (py - a.y) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t)), t };
}

export const GAME = {
  id: 'trace', name: 'Trace',

  modes: [
    { id: 'classic', name: 'Classic',
      tagline: 'Follow the line to the end. Drifting costs time.' },
    { id: 'precision', name: 'Precision',
      tagline: 'A much narrower line and no clock. Only the drift is scored.',
      curve: { floor: 9000, ceil: 0 } }
  ],

  missions: [
    { id: 'trace-clean', text: 'Finish a run without leaving the line once',
      test: (run, g) => g.custom.offTime === 0 && !g.custom.voided },
    { id: 'trace-fast', text: 'Finish Classic under 20 seconds effective',
      test: (run, g) => g.mode === 'classic' && !g.custom.voided && run.metric < 20000 },
    { id: 'trace-precision', text: 'Score 600 in Precision',
      test: (run, g) => g.mode === 'precision' && run.score >= 600 },
    { id: 'trace-daily', text: 'Complete a daily challenge', test: run => !!run.daily }
  ],

  rules: 'Drag from the ring to the end without leaving the line. Drifting costs time, it never ends the run.',
  hint: 'Stay on the line',
  metricLabelShort: 'effective time',
  curve: { floor: 42000, ceil: 11000 },      // inverted: lower effective time is better
  useAccuracy: false,

  init(g) {
    // Difficulty follows the player's rank: the line narrows and lengthens as
    // they get better, which is the progression the specification asks for.
    const best = Store.best(g.mode);
    g.custom.d = g.mode === 'precision'
      ? 0.95                                   // the narrowest lane, always
      : Math.max(0.35, Math.min(0.95, 0.35 + best / 1000 * 0.6));
    g.custom.lane = 34 - 20 * g.custom.d;
    g.custom.poly = buildPath(g, g.custom.d);
    g.custom.cur = 0;
    g.custom.offTime = 0;
    g.custom.drift = 0;
    g.custom.active = false;
    g.custom.finished = false;
  },
  resized(g) { if (!g.custom.active && g.custom.poly) g.custom.poly = buildPath(g, g.custom.d); },

  down(g, p) {
    const s = g.custom.poly[0];
    if (!g.custom.active && Math.hypot(p.x - s.x, p.y - s.y) < 46) {
      g.custom.active = true;
      g.custom.startAt = g.now;
      g.custom.mark = 0;
      g.snd.startHum();
      g.fx.burst(s.x, s.y, 12, g.fx.ACCENT, 0.2);
    }
  },
  up(g) { if (g.custom.active && !g.custom.finished) { g.custom.lift = g.now; g.snd.setHum(1); } },
  move(g) { if (g.custom.active) g.custom.lift = 0; },

  update(g, dt) {
    const C = g.custom;
    if (!C.active || C.finished) return;
    if (C.lift && g.now - C.lift > 300) {
      C.finished = true; C.voided = true; g.snd.stopHum(); g.snd.miss(); g.fx.shake(10, 300);
      return;
    }
    if (!g.pointer.down) return;

    const poly = C.poly;
    let best = { d: Infinity, i: C.cur };
    for (let i = Math.max(0, C.cur - 6); i < Math.min(poly.length - 1, C.cur + 46); i++) {
      const r = segDist(g.pointer.x, g.pointer.y, poly[i], poly[i + 1]);
      if (r.d < best.d) best = { d: r.d, i };
    }
    if (best.i > C.cur) C.cur = best.i;
    const half = C.lane / 2;
    const off = Math.max(0, (best.d - half) / half);
    if (best.d > half) {
      C.offTime += dt;
      C.drift += (best.d - half) * dt;
      if (g.now - (C.lastSpray || 0) > 60) {
        C.lastSpray = g.now;
        g.fx.spray(g.pointer.x, g.pointer.y, 0, 1, 3, g.fx.BAD);
      }
    }
    g.snd.setHum(off);
    C.lastDist = best.d;

    // A quiet marker every quarter of the path: progress you can hear.
    const frac = C.cur / Math.max(1, poly.length - 3);
    if (frac >= (C.mark + 1) * 0.25 && C.mark < 3) {
      C.mark++;
      g.snd.checkpoint();
      g.fx.float(g.pointer.x, g.pointer.y - 22, `${C.mark * 25}%`);
    }
    if (C.cur >= poly.length - 3) {
      C.finished = true;
      g.snd.stopHum();
      g.fx.burst(poly[poly.length - 1].x, poly[poly.length - 1].y, 24, g.fx.ACCENT, 0.3);
    }
  },

  draw(g, c) {
    const C = g.custom, poly = C.poly;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = DIM; c.lineWidth = C.lane;
    c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.strokeStyle = '#171E39'; c.lineWidth = C.lane - 3;
    c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();

    if (C.cur > 0) {
      c.save();
      c.shadowColor = LIME; c.shadowBlur = 18;
      c.strokeStyle = LIME; c.lineWidth = C.lane - 6; c.globalAlpha = 0.5;
      c.beginPath();
      for (let i = 0; i <= C.cur; i++) i ? c.lineTo(poly[i].x, poly[i].y) : c.moveTo(poly[i].x, poly[i].y);
      c.stroke(); c.globalAlpha = 1;
      c.restore();
    }
    const s = poly[0], e = poly[poly.length - 1];
    const pulse = 1 + Math.sin(g.now / 320) * 0.12;
    c.strokeStyle = C.active ? DIM : LIME; c.lineWidth = 3;
    c.beginPath(); c.arc(s.x, s.y, 24, 0, 7); c.stroke();
    c.strokeStyle = LIME; c.lineWidth = 3;
    c.beginPath(); c.arc(e.x, e.y, 20 * pulse, 0, 7); c.stroke();
    c.globalAlpha = 0.25;
    c.beginPath(); c.arc(e.x, e.y, 30 * pulse, 0, 7); c.stroke();
    c.globalAlpha = 1;
    if (!C.active) {
      c.fillStyle = '#8A8F98'; c.font = '600 13px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText('START HERE', s.x, s.y + 46);
    }
    if (g.pointer.down && C.active) {
      const off = C.lastDist > C.lane / 2;
      c.fillStyle = off ? RED : LIME;
      c.beginPath(); c.arc(g.pointer.x, g.pointer.y, 9, 0, 7); c.fill();
    }
  },

  hud(g) {
    const C = g.custom;
    const t = C.active ? (g.now - C.startAt) : 0;
    return [
      { v: (t / 1000).toFixed(1), k: 'SECONDS' },
      { v: (C.offTime / 1000).toFixed(1), k: 'OFF LINE' },
      { v: Math.round((C.cur / Math.max(1, C.poly.length - 3)) * 100) + '%', k: 'DONE' }
    ];
  },
  progress(g) { return g.custom.cur / Math.max(1, g.custom.poly.length - 3); },
  done(g) { return !!g.custom.finished; },
  metric(g) {
    const C = g.custom;
    if (C.voided || !C.active) return 1e9;
    const penalty = C.offTime * 2 + C.drift * 0.5;
    // Precision ignores the clock entirely: only the drift counts.
    if (g.mode === 'precision') return penalty;
    return (g.now - C.startAt) + penalty;
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.voided) return 'Run voided — finger lifted';
    if (g.mode === 'precision') {
      return `${(C.offTime / 1000).toFixed(2)} s off the line`;
    }
    return `${(this.metric(g) / 1000).toFixed(2)} s effective`;
  },
  breakdown(g) {
    const C = g.custom;
    const total = Math.max(1, g.now - C.startAt);
    const clean = 1 - C.offTime / total;
    return [
      { name: 'Raw time', value: `${(total / 1000).toFixed(2)} s`,
        frac: Math.max(0, Math.min(1, (40000 - total) / 30000)) },
      { name: 'Clean', value: `${Math.round(clean * 100)}%`, frac: Math.max(0, clean) },
      { name: 'Drift penalty', value: `${(C.drift / 1000).toFixed(1)}`,
        frac: Math.max(0, 1 - C.drift / 9000) }
    ];
  },

  /** Rewarded: where the run actually leaked time. */
  rewardDetail(g) {
    const C = g.custom;
    const total = Math.max(1, g.now - C.startAt);
    const clean = Math.max(0, 1 - C.offTime / total);
    return `<div class="label">DRIFT REPLAY</div>
      <p class="small muted" style="margin:10px 0 0">
        You held the line for ${(clean * 100).toFixed(1)}% of the run.
        Time lost to drifting: ${(C.offTime / 1000).toFixed(2)} s, which cost
        ${((C.offTime * 2 + C.drift * 0.5) / 1000).toFixed(2)} s once the penalty is applied.
        Raw time was ${(total / 1000).toFixed(2)} s — a clean run at the same speed
        would have scored as ${(total / 1000).toFixed(2)} s effective.</p>`;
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
    c.strokeStyle = '#3C4A78'; c.lineWidth = 20;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.strokeStyle = '#171E39'; c.lineWidth = 17;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();

    const k = (t / 3400) % 1;
    const n = Math.max(0, Math.min(pts.length - 1, Math.floor(k * pts.length)));
    c.save(); c.shadowColor = LIME; c.shadowBlur = 14;
    c.strokeStyle = LIME; c.lineWidth = 13; c.globalAlpha = 0.6;
    c.beginPath();
    for (let i = 0; i <= n; i++) i ? c.lineTo(pts[i].x, pts[i].y) : c.moveTo(pts[i].x, pts[i].y);
    c.stroke(); c.restore(); c.globalAlpha = 1;
    const p = pts[Math.min(n, pts.length - 1)];
    c.fillStyle = LIME; c.beginPath(); c.arc(p.x, p.y, 7, 0, 7); c.fill();
  },
};
