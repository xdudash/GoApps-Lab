const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
// Halve — one straight swipe should split the shape into equal areas.
// All geometry is polygons: shoelace area, Sutherland-Hodgman clipping.

const ACC = '#FFB23E', RED = '#FF5C5C';
const SHAPES = 10;

const area = ring => {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
};

/** Keep the half-plane where side(p) >= 0. */
function clip(ring, side) {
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

function makeShape(rng, i) {
  const family = i < 3 ? 'convex' : i < 7 ? 'lobed' : 'pierced';
  const n = 9 + Math.floor(rng() * 7);
  const outer = [];
  const lobes = family === 'lobed' ? 2 + Math.floor(rng() * 2) : 0;
  const phase = rng() * 7;
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2;
    let r = 0.62 + rng() * 0.12;
    if (lobes) r *= 0.74 + 0.34 * Math.abs(Math.sin(a * lobes / 2 + phase));
    outer.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  const holes = [];
  if (family === 'pierced') {
    const hx = (rng() - 0.5) * 0.5, hy = (rng() - 0.5) * 0.5, hr = 0.14 + rng() * 0.1;
    const hn = 8;
    const hole = [];
    for (let k = 0; k < hn; k++) {
      const a = k / hn * Math.PI * 2;
      hole.push({ x: hx + Math.cos(a) * hr, y: hy + Math.sin(a) * hr });
    }
    holes.push(hole.reverse());
  }
  return { family, outer, holes };
}

function cutError(shape, p, dir) {
  const side = s => q => s * ((q.x - p.x) * dir.y - (q.y - p.y) * dir.x);
  let left = area(clip(shape.outer, side(1)));
  let right = area(clip(shape.outer, side(-1)));
  for (const h of shape.holes) {
    left -= area(clip(h, side(1)));
    right -= area(clip(h, side(-1)));
  }
  left = Math.max(0, left); right = Math.max(0, right);
  const tot = left + right;
  return tot > 0 ? Math.abs(left - right) / tot : 1;
}

export const GAME = {
  id: 'halve', name: 'Halve',
  rules: 'One straight swipe should split the shape into two equal halves. Ten shapes, no retries.',
  hint: 'One swipe per shape',
  metricLabelShort: 'mean error',
  curve: { floor: 0.12, ceil: 0 },           // inverted: a smaller error is better
  useAccuracy: false,
  countdown: false,

  init(g) {
    g.custom.i = 0;
    g.custom.errors = [];
    g.custom.shapes = Array.from({ length: SHAPES }, (_, i) => makeShape(g.rng, i));
    g.custom.drag = null;
    g.custom.flash = 0;
  },

  down(g, p) {
    if (g.custom.locked) return;
    g.custom.drag = { a: p, b: p };
    g.custom.swiped = false;
  },
  move(g, p) {
    const C = g.custom;
    if (!C.drag || C.locked) return;
    C.drag.b = p;
    if (!C.swiped && Math.hypot(p.x - C.drag.a.x, p.y - C.drag.a.y) > 30) {
      C.swiped = true;
      g.snd.swipe();
    }
  },
  up(g) {
    const C = g.custom;
    if (!C.drag || C.locked) return;
    const { a, b } = C.drag;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 26) { C.drag = null; return; }       // a tap is not a cut

    const S = this._fit(g);
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const p = { x: (a.x - S.cx) / S.r, y: (a.y - S.cy) / S.r };
    const err = cutError(C.shapes[C.i], p, dir);
    C.errors.push(err);
    C.lastErr = err;
    C.locked = true;
    C.flash = g.now;
    C.cut = { a: { ...a }, b: { ...b } };
    g.snd.verdict(err);
    g.buzz(err < 0.02 ? [8, 30, 8] : 10);

    // The cut itself gets the feedback: sparks along the line, a shake when the
    // judgement was badly off, and the number thrown where the blade passed.
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const good = err < 0.02;
    g.fx.burst(mid.x, mid.y, good ? 26 : 12, good ? ACC : RED, good ? 0.34 : 0.2);
    g.fx.float(mid.x, mid.y - 26, `${(err * 100).toFixed(2)}%`, good ? ACC : '#fff');
    if (err > 0.06) g.fx.shake(7, 220);
    setTimeout(() => {
      C.i++; C.drag = null; C.locked = false;
    }, 850);
  },

  _fit(g) {
    const r = Math.min(g.w, g.h) * 0.40;
    return { cx: g.w / 2, cy: g.h / 2, r };
  },

  draw(g, c) {
    const C = g.custom;
    const shape = C.shapes[Math.min(C.i, SHAPES - 1)];
    if (!shape) return;
    const S = this._fit(g);
    const X = q => S.cx + q.x * S.r, Y = q => S.cy + q.y * S.r;

    c.beginPath();
    shape.outer.forEach((q, i) => i ? c.lineTo(X(q), Y(q)) : c.moveTo(X(q), Y(q)));
    c.closePath();
    for (const h of shape.holes) {
      c.moveTo(X(h[0]), Y(h[0]));
      h.forEach((q, i) => i && c.lineTo(X(q), Y(q)));
      c.closePath();
    }
    const flashing = C.flash && g.now - C.flash < 850;
    c.save();
    c.clip('evenodd');
    if (flashing && C.cut) {
      // Split the shape visually along the cut so the player sees the two
      // halves they actually made, not just a number.
      const { a, b } = C.cut;
      const dx = b.x - a.x, dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      [[1, 'rgba(255,178,62,.34)'], [-1, 'rgba(255,178,62,.12)']].forEach(([sgn, fill]) => {
        c.beginPath();
        c.moveTo(a.x - dx * 9, a.y - dy * 9);
        c.lineTo(b.x + dx * 9, b.y + dy * 9);
        c.lineTo(b.x + dx * 9 + nx * sgn * 3000, b.y + dy * 9 + ny * sgn * 3000);
        c.lineTo(a.x - dx * 9 + nx * sgn * 3000, a.y - dy * 9 + ny * sgn * 3000);
        c.closePath();
        c.fillStyle = fill; c.fill();
      });
    } else {
      c.fillStyle = 'rgba(255,178,62,.16)';
      c.fillRect(0, 0, g.w, g.h);
    }
    c.restore();
    c.strokeStyle = ACC; c.lineWidth = 2.4; c.stroke();

    if (C.drag) {
      const { a, b } = C.drag;
      const dx = b.x - a.x, dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1;
      const ux = dx / L * 2000, uy = dy / L * 2000;
      c.setLineDash([8, 7]);
      c.lineDashOffset = -(g.now / 28) % 15;
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(a.x - ux, a.y - uy); c.lineTo(a.x + ux, a.y + uy); c.stroke();
      c.setLineDash([]);
    }
    if (flashing && C.cut) {
      const { a, b } = C.cut;
      c.strokeStyle = C.lastErr < 0.02 ? ACC : '#fff';
      c.lineWidth = 2.5; c.globalAlpha = Math.max(0, 1 - (g.now - C.flash) / 850);
      const dx = b.x - a.x, dy = b.y - a.y;
      c.beginPath();
      c.moveTo(a.x - dx * 9, a.y - dy * 9); c.lineTo(b.x + dx * 9, b.y + dy * 9);
      c.stroke(); c.globalAlpha = 1;
      c.fillStyle = C.lastErr < 0.02 ? ACC : (C.lastErr < 0.05 ? '#fff' : RED);
      c.font = '800 34px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(`${(C.lastErr * 100).toFixed(2)}%`, g.w / 2, S.cy + S.r + 54);
    } else if (!C.drag) {
      c.fillStyle = '#8A8F98'; c.font = '600 13px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText('Swipe to cut', g.w / 2, S.cy + S.r + 50);
    }
  },

  hud(g) {
    const C = g.custom;
    const m = C.errors.length ? mean(C.errors) : 0;
    return [
      { v: `${Math.min(C.i + 1, SHAPES)}/${SHAPES}`, k: 'SHAPE' },
      { v: C.lastErr != null ? `${(C.lastErr * 100).toFixed(2)}%` : '—', k: 'LAST' },
      { v: C.errors.length ? `${(m * 100).toFixed(2)}%` : '—', k: 'MEAN' }
    ];
  },
  progress(g) { return g.custom.errors.length / SHAPES; },
  done(g) { return g.custom.errors.length >= SHAPES && !g.custom.locked; },
  metric(g) { return mean(g.custom.errors); },
  metricLabel(g) { return `${(mean(g.custom.errors) * 100).toFixed(2)}% mean error`; },
  breakdown(g) {
    const e = g.custom.errors;
    const best = Math.min(...e), worst = Math.max(...e);
    const under2 = e.filter(x => x < 0.02).length;
    return [
      { name: 'Best cut', value: `${(best * 100).toFixed(2)}%`, frac: 1 - best / 0.12 },
      { name: 'Worst cut', value: `${(worst * 100).toFixed(2)}%`, frac: Math.max(0, 1 - worst / 0.12) },
      { name: 'Under 2%', value: `${under2}/${SHAPES}`, frac: under2 / SHAPES }
    ];
  },

  /** Rewarded: every cut, worst first. */
  rewardDetail(g) {
    const rows = g.custom.errors
      .map((e, i) => ({ e, i }))
      .sort((a, b) => b.e - a.e)
      .map(r => `<div class="bar-t"><span>Shape ${r.i + 1}</span>
                 <span>${(r.e * 100).toFixed(2)}%</span></div>`).join('');
    return `<div class="label">EVERY CUT, WORST FIRST</div>
            <div style="margin-top:12px">${rows}</div>`;
  },
};
