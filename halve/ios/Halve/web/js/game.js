import { Store } from './store.js';
import { shapeArea, cutError, perfectParallel } from './geom.js';
import { FIGURES, figureById, makeShape, shapeFor, starTargets, starsFor } from './figures.js';

// Halve — one straight swipe should split the shape into equal areas.
// Every number the game shows is measured from the polygon, never estimated.

const MINT = '#54E39B', RED = '#FF6B8B', WHITE = '#FFFFFF';
export const ACCENT = MINT;

const SHAPES = 10;
const FAMILIES = ['convex', 'blob', 'egg', 'drop', 'bar', 'lobed', 'star', 'fan',
                  'hook', 'pierced', 'ring', 'twin', 'crescent', 'sieve', 'dumbbell'];
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;

/** How long the shape stays visible in Blind, and how long a verdict shows. */
const PEEK = 900, FLASH = 950;

export const GAME = {
  id: 'halve', name: 'Halve',

  modes: [
    { id: 'open', name: 'Open',
      tagline: 'Ten shapes, in view the whole time. Judged to a hundredth of a percent.' },
    { id: 'blind', name: 'Blind',
      tagline: 'The shape shows for a moment, then hides. Cut it from memory.',
      curve: { floor: 0.2, ceil: 0 } },
    { id: 'thirds', name: 'Thirds',
      tagline: 'Cut off exactly one third, not one half. Harder than it sounds.',
      curve: { floor: 0.16, ceil: 0 } },
    { id: 'survival', name: 'Survival',
      tagline: 'Shapes keep coming and the margin keeps shrinking. One bad cut ends it.',
      curve: { floor: 0, ceil: 16 } },
    { id: 'attack', name: 'Time Attack',
      tagline: 'Sixty seconds. Every cut under ten percent counts.',
      curve: { floor: 0, ceil: 30 } }
  ],

  missions: [
    { id: 'halve-perfect', text: 'Land a cut under 0.5%',
      test: (run, g) => g.custom.errors.length > 0 && Math.min(...g.custom.errors) < 0.005 },
    { id: 'halve-mean', text: 'Finish Open with a mean error under 3%',
      test: (run, g) => g.mode === 'open' && run.metric < 0.03 },
    { id: 'halve-five', text: 'Get five cuts under 2% in one run',
      test: (run, g) => g.custom.errors.filter(e => e < 0.02).length >= 5 },
    { id: 'halve-blind', text: 'Finish Blind with a mean error under 8%',
      test: (run, g) => g.mode === 'blind' && run.metric < 0.08 },
    { id: 'halve-thirds', text: 'Finish Thirds with a mean error under 6%',
      test: (run, g) => g.mode === 'thirds' && run.metric < 0.06 },
    { id: 'halve-survive', text: 'Survive ten shapes',
      test: (run, g) => g.mode === 'survival' && g.custom.cleared >= 10 },
    { id: 'halve-stars', text: 'Collect 18 stars across the figures',
      test: () => Store.totalStars() >= 18 },
    { id: 'halve-daily', text: 'Complete a daily set', test: run => !!run.daily }
  ],

  rules: 'One straight swipe should split the shape into two equal halves.',
  hint: 'One swipe per shape',
  metricLabelShort: 'mean error',
  curve: { floor: 0.12, ceil: 0 },           // inverted: a smaller error is better
  countdown: false,

  /* ------------------------------------------------------------- set-up */
  init(g) {
    const C = g.custom;
    C.mode = g.figureId ? 'figure' : g.mode;
    C.i = 0;
    C.errors = [];
    C.cleared = 0;
    C.drag = null;
    C.locked = false;
    C.flash = 0;
    C.lastErr = null;
    C.ratio = C.mode === 'thirds' ? 1 / 3 : 0.5;
    C.blind = C.mode === 'blind';
    C.margin = 0.12;                          // Survival: the error allowed
    C.shownAt = g.now;
    C.showPerfect = Store.settings.perfect !== false;

    if (C.mode === 'figure') {
      C.figure = figureById(g.figureId);
      C.targets = starTargets(C.figure);
      C.shapes = [shapeFor(C.figure)];
      C.best = Store.bestOn(C.figure.id);
      return;
    }
    C.shapes = [this._shape(g, 0)];
  },

  /** A fresh shape for the endless modes; difficulty rises with the index. */
  _shape(g, i) {
    const pool = i < 3 ? FAMILIES.slice(0, 6)
               : i < 7 ? FAMILIES.slice(0, 11)
               : FAMILIES;
    const fam = pool[Math.floor(g.rng() * pool.length)];
    return makeShape(fam, g.rng);
  },

  _current(g) { return g.custom.shapes[g.custom.shapes.length - 1]; },

  /* -------------------------------------------------------------- input */
  down(g, p) {
    const C = g.custom;
    if (C.locked) return;
    C.drag = { a: p, b: p };
    C.swiped = false;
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
    const shape = this._current(g);
    const dir = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const p = { x: (a.x - S.cx) / S.r, y: (a.y - S.cy) / S.r };
    const err = cutError(shape, p, dir, C.ratio);

    C.errors.push(err);
    C.lastErr = err;
    C.locked = true;
    C.flash = g.now;
    C.cut = { a: { ...a }, b: { ...b } };
    C.perfect = { p: perfectParallel(shape, dir, C.ratio), dir };
    g.snd.verdict(err);
    g.buzz(err < 0.02 ? [8, 30, 8] : 10);

    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const good = err < 0.02;
    g.fx.burst(mid.x, mid.y, good ? 26 : 12, good ? MINT : RED, good ? 0.34 : 0.2);
    if (err > 0.06) g.fx.shake(7, 220);

    if (C.mode === 'survival') {
      if (err <= C.margin) { C.cleared++; C.margin = Math.max(0.010, C.margin - 0.007); }
      else { C.dead = true; }
    }
    if (C.mode === 'attack' && err <= 0.10) C.cleared++;

    setTimeout(() => {
      C.drag = null; C.locked = false; C.shownAt = g.now;
      if (C.mode === 'figure' || C.dead) { C.finished = true; return; }
      C.i++;
      if (C.mode === 'open' || C.mode === 'blind' || C.mode === 'thirds') {
        if (C.errors.length >= SHAPES) { C.finished = true; return; }
      }
      C.shapes.push(this._shape(g, C.i));
    }, FLASH);
  },

  _fit(g) {
    const r = Math.min(g.w, g.h) * 0.42;
    return { cx: g.w / 2, cy: g.h / 2, r };
  },

  /* ------------------------------------------------------------- render */
  draw(g, c) {
    const C = g.custom;
    const shape = this._current(g);
    if (!shape) return;
    const S = this._fit(g);
    const X = q => S.cx + q.x * S.r, Y = q => S.cy + q.y * S.r;
    const flashing = C.flash && g.now - C.flash < FLASH;
    const hidden = C.blind && !flashing && (g.now - C.shownAt) > PEEK;

    const outline = () => {
      c.beginPath();
      shape.outer.forEach((q, i) => i ? c.lineTo(X(q), Y(q)) : c.moveTo(X(q), Y(q)));
      c.closePath();
      for (const h of shape.holes) {
        c.moveTo(X(h[0]), Y(h[0]));
        h.forEach((q, i) => i && c.lineTo(X(q), Y(q)));
        c.closePath();
      }
    };

    outline();
    c.save();
    c.clip('evenodd');
    if (flashing && C.cut) {
      // the two halves the player actually made, so the number has a picture
      const { a, b } = C.cut;
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      [[1, 'rgba(84,227,155,.34)'], [-1, 'rgba(84,227,155,.12)']].forEach(([sgn, fill]) => {
        c.beginPath();
        c.moveTo(a.x - dx * 9, a.y - dy * 9);
        c.lineTo(b.x + dx * 9, b.y + dy * 9);
        c.lineTo(b.x + dx * 9 + nx * sgn * 3000, b.y + dy * 9 + ny * sgn * 3000);
        c.lineTo(a.x - dx * 9 + nx * sgn * 3000, a.y - dy * 9 + ny * sgn * 3000);
        c.closePath();
        c.fillStyle = fill; c.fill();
      });
    } else {
      c.fillStyle = hidden ? 'rgba(84,227,155,.04)' : 'rgba(84,227,155,.15)';
      c.fillRect(0, 0, g.w, g.h);
    }
    c.restore();

    outline();
    c.strokeStyle = hidden ? 'rgba(84,227,155,.14)' : MINT;
    c.lineWidth = hidden ? 1.2 : 2.4;
    if (hidden) c.setLineDash([5, 7]);
    c.stroke();
    c.setLineDash([]);

    // the aiming line, drawn infinite so the angle is readable before release
    if (C.drag) {
      const { a, b } = C.drag;
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const ux = dx / L * 2400, uy = dy / L * 2400;
      c.setLineDash([8, 7]);
      c.lineDashOffset = -(g.now / 28) % 15;
      c.strokeStyle = 'rgba(255,255,255,.78)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(a.x - ux, a.y - uy); c.lineTo(a.x + ux, a.y + uy); c.stroke();
      c.setLineDash([]);
    }

    if (flashing && C.cut) {
      const alpha = Math.max(0, 1 - (g.now - C.flash) / FLASH);
      // the perfect cut at the same angle: every angle has exactly one
      if (C.showPerfect && C.perfect) {
        const pp = C.perfect.p, d = C.perfect.dir;
        c.save();
        c.globalAlpha = alpha * 0.85;
        c.strokeStyle = WHITE; c.lineWidth = 1.6; c.setLineDash([7, 6]);
        c.beginPath();
        c.moveTo(X(pp) - d.x * 2400, Y(pp) - d.y * 2400);
        c.lineTo(X(pp) + d.x * 2400, Y(pp) + d.y * 2400);
        c.stroke();
        c.restore();
      }
      const { a, b } = C.cut;
      const dx = b.x - a.x, dy = b.y - a.y;
      c.strokeStyle = C.lastErr < 0.02 ? MINT : RED;
      c.lineWidth = 2.6; c.globalAlpha = alpha;
      c.beginPath();
      c.moveTo(a.x - dx * 9, a.y - dy * 9); c.lineTo(b.x + dx * 9, b.y + dy * 9);
      c.stroke(); c.globalAlpha = 1;
      c.fillStyle = C.lastErr < 0.02 ? MINT : (C.lastErr < 0.05 ? WHITE : RED);
      c.font = '800 36px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(`${(C.lastErr * 100).toFixed(2)}%`, g.w / 2, S.cy + S.r + 56);
    } else if (!C.drag) {
      c.fillStyle = '#A9B4DC'; c.font = '700 13px Inter, sans-serif'; c.textAlign = 'center';
      c.fillText(hidden ? 'Cut it from memory'
               : C.ratio !== 0.5 ? 'Swipe to cut off one third' : 'Swipe to cut',
               g.w / 2, S.cy + S.r + 52);
    }
  },

  /* ---------------------------------------------------------------- HUD */
  hud(g) {
    const C = g.custom;
    const m = C.errors.length ? mean(C.errors) : null;
    const last = C.lastErr != null ? `${(C.lastErr * 100).toFixed(2)}%` : '—';
    if (C.mode === 'survival') {
      return [{ v: C.cleared, k: 'CLEARED' }, { v: last, k: 'LAST' },
              { v: `${(C.margin * 100).toFixed(1)}%`, k: 'ALLOWED' }];
    }
    if (C.mode === 'attack') {
      const left = Math.max(0, Math.ceil((60000 - (g.now - g.t0)) / 1000));
      return [{ v: left, k: 'SECONDS LEFT' }, { v: C.cleared, k: 'COUNTED' },
              { v: last, k: 'LAST' }];
    }
    if (C.mode === 'figure') {
      return [{ v: C.figure.n, k: 'FIGURE' }, { v: last, k: 'YOUR CUT' },
              { v: C.best != null ? `${(C.best * 100).toFixed(2)}%` : '—', k: 'BEST' }];
    }
    return [{ v: `${Math.min(C.errors.length + 1, SHAPES)}/${SHAPES}`, k: 'SHAPE' },
            { v: last, k: 'LAST' },
            { v: m != null ? `${(m * 100).toFixed(2)}%` : '—', k: 'MEAN' }];
  },
  progress(g) {
    const C = g.custom;
    if (C.mode === 'attack') return (g.now - g.t0) / 60000;
    if (C.mode === 'survival') return Math.min(1, C.cleared / 16);
    if (C.mode === 'figure') return C.errors.length;
    return C.errors.length / SHAPES;
  },
  done(g) {
    const C = g.custom;
    if (C.mode === 'attack') return (g.now - g.t0) >= 60000 && !C.locked;
    return !!C.finished;
  },

  /* ------------------------------------------------------------ scoring */
  metric(g) {
    const C = g.custom;
    if (C.mode === 'survival' || C.mode === 'attack') return C.cleared;
    return mean(C.errors);
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.mode === 'survival') return `${C.cleared} shape${C.cleared === 1 ? '' : 's'} survived`;
    if (C.mode === 'attack') return `${C.cleared} cut${C.cleared === 1 ? '' : 's'} counted`;
    if (C.mode === 'figure') return `${((C.errors[0] || 0) * 100).toFixed(2)}% off an even cut`;
    return `${(mean(C.errors) * 100).toFixed(2)}% mean error`;
  },
  breakdown(g) {
    const C = g.custom, e = C.errors;
    if (!e.length) return [];
    if (C.mode === 'survival' || C.mode === 'attack') {
      return [
        { name: C.mode === 'survival' ? 'Shapes survived' : 'Cuts counted',
          value: C.cleared, frac: Math.min(1, C.cleared / 14) },
        { name: 'Mean error', value: `${(mean(e) * 100).toFixed(2)}%`,
          frac: Math.max(0, 1 - mean(e) / 0.12) },
        { name: 'Best cut', value: `${(Math.min(...e) * 100).toFixed(2)}%`,
          frac: Math.max(0, 1 - Math.min(...e) / 0.12) }
      ];
    }
    const best = Math.min(...e), worst = Math.max(...e);
    const under2 = e.filter(x => x < 0.02).length;
    return [
      { name: 'Best cut', value: `${(best * 100).toFixed(2)}%`, frac: Math.max(0, 1 - best / 0.12) },
      { name: 'Worst cut', value: `${(worst * 100).toFixed(2)}%`, frac: Math.max(0, 1 - worst / 0.12) },
      { name: 'Under 2%', value: `${under2}/${e.length}`, frac: under2 / e.length }
    ];
  },

  /** Stars for a figure, saved once the run is scored. */
  finishFigure(g) {
    const C = g.custom;
    if (C.mode !== 'figure' || !C.errors.length) return null;
    const err = C.errors[0];
    const stars = starsFor(err, C.targets);
    const res = Store.recordFigure(C.figure.id, err, stars);
    return { ...res, stars, error: err, targets: C.targets, figure: C.figure };
  },

  /** Rewarded: every cut, worst first. */
  rewardDetail(g) {
    const rows = g.custom.errors
      .map((e, i) => ({ e, i }))
      .sort((a, b) => b.e - a.e)
      .map(r => `<div class="bar-t"><span>Shape ${r.i + 1}</span>
                 <span>${(r.e * 100).toFixed(2)}%</span></div>`).join('');
    return `<div class="card-h">Every cut, worst first</div>
            <div style="margin-top:10px">${rows}</div>`;
  },

  /** A shape being cut, over and over. */
  homeArt(c, w, h, t) {
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.34;
    const cycle = (t / 2600) % 1;
    const open = cycle > 0.45 ? Math.min(1, (cycle - 0.45) / 0.3) : 0;
    const ang = Math.PI * 0.14;
    const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);

    const poly = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      poly.push({ x: Math.cos(a) * r * (0.92 + 0.1 * Math.sin(i * 2.3)),
                  y: Math.sin(a) * r * (0.92 + 0.1 * Math.cos(i * 1.7)) });
    }
    const L = r * 4;
    const path = () => {
      c.beginPath();
      poly.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
      c.closePath();
    };

    [1, -1].forEach(side => {
      c.save();
      c.translate(cx + nx * side * open * 13, cy + ny * side * open * 13);
      c.save();
      path(); c.clip();
      c.beginPath();
      c.moveTo(-Math.cos(ang) * L, -Math.sin(ang) * L);
      c.lineTo(Math.cos(ang) * L, Math.sin(ang) * L);
      c.lineTo(Math.cos(ang) * L + nx * side * L, Math.sin(ang) * L + ny * side * L);
      c.lineTo(-Math.cos(ang) * L + nx * side * L, -Math.sin(ang) * L + ny * side * L);
      c.closePath();
      c.fillStyle = side > 0 ? 'rgba(84,227,155,.34)' : 'rgba(84,227,155,.13)';
      c.fill();
      c.restore();
      c.save();
      path(); c.clip(); path();
      c.strokeStyle = MINT; c.lineWidth = 4; c.stroke();
      c.restore();
      c.restore();
    });

    if (cycle > 0.33 && cycle < 0.5) {
      c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.globalAlpha = 1 - Math.abs(cycle - 0.415) / 0.085;
      c.beginPath();
      c.moveTo(cx - Math.cos(ang) * r * 1.4, cy - Math.sin(ang) * r * 1.4);
      c.lineTo(cx + Math.cos(ang) * r * 1.4, cy + Math.sin(ang) * r * 1.4);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
};
