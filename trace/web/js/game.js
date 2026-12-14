// Trace — follow the line without leaving it.
// Leaving never ends the run; it costs time. That is the whole design.
import { boot } from '../../../shared/web/core/shell.js';

const LIME = '#D8FA3A', RED = '#FF4D4D', DIM = '#2A2F37';

/** Catmull-Rom through the waypoints, sampled into a dense polyline. */
function buildPath(g, d) {
  const m = 40 + 26 * (1 - d);
  const w = g.w - m * 2, h = g.h - m * 2;
  const n = 7 + Math.floor(d * 7);
  const pts = [];
  let x = m + w * 0.12, y = m + h * 0.88;
  pts.push({ x, y });
  for (let i = 1; i <= n; i++) {
    for (let tries = 0; tries < 24; tries++) {
      const a = (g.rng() * 2 - 1) * Math.PI;
      const step = (0.18 + g.rng() * 0.26) * Math.min(w, h);
      const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
      if (nx < m || nx > m + w || ny < m || ny > m + h) continue;
      let ok = true;
      for (const p of pts.slice(0, -1)) if (Math.hypot(p.x - nx, p.y - ny) < step * 0.75) { ok = false; break; }
      if (!ok) continue;
      x = nx; y = ny; pts.push({ x, y }); break;
    }
  }
  const poly = [];
  const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const steps = 26;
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

boot({
  id: 'trace', name: 'Trace',
  rules: 'Drag from the ring to the end without leaving the line. Drifting costs time, it never ends the run.',
  hint: 'Stay on the line',
  metricLabelShort: 'effective time',
  curve: { floor: 42000, ceil: 11000 },      // inverted: lower effective time is better
  useAccuracy: false,

  init(g) {
    g.custom.d = 0.55;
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
    }
  },
  up(g) { if (g.custom.active && !g.custom.finished) g.custom.lift = g.now; },
  move(g) { if (g.custom.active) g.custom.lift = 0; },

  update(g, dt) {
    const C = g.custom;
    if (!C.active || C.finished) return;
    if (C.lift && g.now - C.lift > 300) { C.finished = true; C.voided = true; return; }
    if (!g.pointer.down) return;

    const poly = C.poly;
    let best = { d: Infinity, i: C.cur };
    for (let i = Math.max(0, C.cur - 6); i < Math.min(poly.length - 1, C.cur + 46); i++) {
      const r = segDist(g.pointer.x, g.pointer.y, poly[i], poly[i + 1]);
      if (r.d < best.d) best = { d: r.d, i };
    }
    if (best.i > C.cur) C.cur = best.i;
    const half = C.lane / 2;
    if (best.d > half) { C.offTime += dt; C.drift += (best.d - half) * dt; }
    C.lastDist = best.d;
    if (C.cur >= poly.length - 3) C.finished = true;
  },

  draw(g, c) {
    const C = g.custom, poly = C.poly;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = DIM; c.lineWidth = C.lane;
    c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.strokeStyle = '#0E1013'; c.lineWidth = C.lane - 3;
    c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();

    if (C.cur > 0) {
      c.strokeStyle = LIME; c.lineWidth = C.lane - 6; c.globalAlpha = 0.45;
      c.beginPath();
      for (let i = 0; i <= C.cur; i++) i ? c.lineTo(poly[i].x, poly[i].y) : c.moveTo(poly[i].x, poly[i].y);
      c.stroke(); c.globalAlpha = 1;
    }
    const s = poly[0], e = poly[poly.length - 1];
    c.strokeStyle = C.active ? DIM : LIME; c.lineWidth = 3;
    c.beginPath(); c.arc(s.x, s.y, 24, 0, 7); c.stroke();
    c.strokeStyle = LIME; c.lineWidth = 3;
    c.beginPath(); c.arc(e.x, e.y, 20, 0, 7); c.stroke();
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
    const total = g.now - C.startAt;
    return total + C.offTime * 2 + C.drift * 0.5;
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.voided) return 'Run voided — finger lifted';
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
  }
});
