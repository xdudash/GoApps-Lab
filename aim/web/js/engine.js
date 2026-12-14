// Play-area engine: target lifecycle, input timing, rendering, effects.
// Input is read on pointerdown and timestamped with the event's own clock so
// the measured reaction excludes any rendering latency we add afterwards.
import { mulberry32 } from './rng.js';
import * as Snd from './audio.js';

const LIME = '#D8FA3A';
const RED = '#FF4D4D';
const DIM = '#5C6B22';

export class Engine {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 0; this.h = 0;
    this.targets = [];
    this.fx = [];
    this.running = false;
    this.pointer = { x: -999, y: -999, down: false };
    this.sizeScale = 1;
    this.haptics = true;

    this._onDown = e => this._pointerDown(e);
    this._onMove = e => this._pointerMove(e);
    this._onUp = () => { this.pointer.down = false; };
    canvas.addEventListener('pointerdown', this._onDown, { passive: false });
    canvas.addEventListener('pointermove', this._onMove, { passive: false });
    window.addEventListener('pointerup', this._onUp);
    window.addEventListener('pointercancel', this._onUp);

    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(canvas.parentElement || canvas);
  }

  resize() {
    // Measure the canvas itself: the wrapper includes a border, and a 2 px
    // mismatch between the drawing space and the element shifts every hit test.
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.w = r.width; this.h = r.height;
    this.cv.width = Math.round(r.width * this.dpr);
    this.cv.height = Math.round(r.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // ---------------------------------------------------------------- lifecycle
  start(mode, seed, handlers = {}) {
    this.resize();
    this.mode = mode;
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.handlers = handlers;

    this.targets.length = 0;
    this.fx.length = 0;
    this.hits = 0;
    this.shots = 0;
    this.misses = 0;
    this.penalties = 0;
    this.reactions = [];
    this.distances = [];
    this.combo = 0;
    this.maxCombo = 0;
    this.onTargetMs = 0;
    this.lastKill = null;
    this.custom = {};

    this.t0 = performance.now();
    this.now = this.t0;
    this.elapsed = 0;
    this.running = true;

    mode.init(this);
    this._lastFrame = this.t0;
    this._frame = requestAnimationFrame(ts => this._loop(ts));
  }

  stop() {
    this.running = false;
    if (this._frame) cancelAnimationFrame(this._frame);
    this._frame = null;
  }

  destroy() {
    this.stop();
    this._ro.disconnect();
    this.cv.removeEventListener('pointerdown', this._onDown);
    this.cv.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('pointercancel', this._onUp);
  }

  _loop(ts) {
    if (!this.running) return;
    const dt = Math.min(ts - this._lastFrame, 50);
    this._lastFrame = ts;
    this.now = ts;
    this.elapsed = ts - this.t0;

    this.mode.update(this, dt);
    this._updateFx(dt);
    this._draw();

    if (this.handlers.onTick) this.handlers.onTick(this);

    if (this.mode.done(this)) {
      this.stop();
      if (this.handlers.onEnd) this.handlers.onEnd(this);
      return;
    }
    this._frame = requestAnimationFrame(t => this._loop(t));
  }

  // ------------------------------------------------------------------- input
  _local(e) {
    const r = this.cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _pointerMove(e) {
    e.preventDefault();
    const p = this._local(e);
    this.pointer.x = p.x; this.pointer.y = p.y;
  }

  _pointerDown(e) {
    e.preventDefault();
    if (!this.running) return;
    const p = this._local(e);
    this.pointer.x = p.x; this.pointer.y = p.y; this.pointer.down = true;
    // event.timeStamp shares an origin with performance.now() in every browser
    // we support, so this is the press instant, not the frame instant.
    const at = (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
    this.mode.onDown(this, { x: p.x, y: p.y, at });
  }

  // ----------------------------------------------------------------- targets
  bounds(r) {
    // Extra padding keeps a target clear of the stage's rounded corners.
    const pad = r + 18;
    return { x0: pad, y0: pad, x1: this.w - pad, y1: this.h - pad };
  }

  /** Random placement that avoids existing targets and the last kill point. */
  place(r, minGapFactor = 2.9) {
    const b = this.bounds(r);
    const gap = r * minGapFactor;
    for (let i = 0; i < 40; i++) {
      const x = b.x0 + this.rng() * (b.x1 - b.x0);
      const y = b.y0 + this.rng() * (b.y1 - b.y0);
      let ok = true;
      for (const t of this.targets) {
        if (Math.hypot(t.x - x, t.y - y) < gap) { ok = false; break; }
      }
      if (ok && this.lastKill && Math.hypot(this.lastKill.x - x, this.lastKill.y - y) < r * 1.6) ok = false;
      if (ok) return { x, y };
    }
    return { x: b.x0 + this.rng() * (b.x1 - b.x0), y: b.y0 + this.rng() * (b.y1 - b.y0) };
  }

  radius(base = 26) {
    const k = Math.min(this.w, this.h) / 360;
    return Math.max(14, base * k * this.sizeScale);
  }

  spawn(opts = {}) {
    const r = opts.r || this.radius();
    const pos = (opts.x != null) ? { x: opts.x, y: opts.y } : this.place(r);
    const t = {
      id: Math.random(), x: pos.x, y: pos.y, r,
      kind: opts.kind || 'good',
      born: this.now,
      life: opts.life || 0,
      active: opts.active !== false,
      from: this.lastKill ? { ...this.lastKill } : null
    };
    this.targets.push(t);
    return t;
  }

  remove(t) {
    const i = this.targets.indexOf(t);
    if (i >= 0) this.targets.splice(i, 1);
  }

  topAt(x, y) {
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (Math.hypot(t.x - x, t.y - y) <= t.r) return t;
    }
    return null;
  }

  // ------------------------------------------------------------------ events
  registerHit(t, at, { silent = false } = {}) {
    const rt = Math.round(Math.max(1, at - t.born));
    this.reactions.push(rt);
    if (t.from) this.distances.push(Math.hypot(t.from.x - t.x, t.from.y - t.y));
    this.hits++; this.shots++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.lastKill = { x: t.x, y: t.y };
    this.burst(t.x, t.y, t.r, LIME, Math.round(rt));
    if (!silent) { Snd.hit(this.combo); this.buzz(8); }
    this.remove(t);
    return rt;
  }

  registerMiss(x, y) {
    this.misses++; this.shots++;
    this.combo = 0;
    this.ripple(x, y, RED);
    Snd.miss(); this.buzz(18);
  }

  registerPenalty(t) {
    this.penalties++; this.shots++;
    this.combo = 0;
    this.burst(t.x, t.y, t.r, RED, null);
    Snd.penalty(); this.buzz([14, 40, 14]);
    this.remove(t);
  }

  buzz(p) {
    if (this.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} }
  }

  // ----------------------------------------------------------------- effects
  burst(x, y, r, color, ms) {
    this.fx.push({ type: 'burst', x, y, r, color, ms, t: 0, dur: 340 });
  }
  ripple(x, y, color) {
    this.fx.push({ type: 'ripple', x, y, color, t: 0, dur: 300 });
  }
  _updateFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      if (f.t >= f.dur) this.fx.splice(i, 1);
    }
  }

  // --------------------------------------------------------------- rendering
  _draw() {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);

    // combo glow: the screen itself reacts to a streak
    if (this.combo > 2) {
      const a = Math.min(0.16, 0.02 * this.combo);
      const g = c.createRadialGradient(this.w / 2, this.h / 2, this.h * 0.2,
                                       this.w / 2, this.h / 2, this.h * 0.75);
      g.addColorStop(0, 'rgba(216,250,58,0)');
      g.addColorStop(1, `rgba(216,250,58,${a})`);
      c.fillStyle = g;
      c.fillRect(0, 0, this.w, this.h);
    }

    this._grid(c);
    for (const t of this.targets) this._target(c, t);
    for (const f of this.fx) this._fx(c, f);
  }

  _grid(c) {
    c.strokeStyle = '#15181C';
    c.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const x = Math.round(this.w * i / 4) + 0.5;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, this.h); c.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const y = Math.round(this.h * i / 6) + 0.5;
      c.beginPath(); c.moveTo(0, y); c.lineTo(this.w, y); c.stroke();
    }
  }

  _target(c, t) {
    const age = this.now - t.born;
    // spawn pop: 0.45 -> 1 with a slight overshoot, settled within 130 ms
    let s = 1;
    if (age < 130) {
      const p = age / 130;
      s = 0.45 + 0.55 * (1 - Math.pow(1 - p, 3)) + Math.sin(p * Math.PI) * 0.12;
    }
    // expiring targets shrink so the deadline is readable without a timer
    if (t.life) {
      const left = 1 - age / t.life;
      if (left < 0.35) s *= 0.72 + 0.28 * (left / 0.35);
    }
    const r = t.r * s;
    const color = t.kind === 'bad' ? RED : (t.active ? LIME : DIM);

    c.globalAlpha = 0.07; c.fillStyle = color;
    c.beginPath(); c.arc(t.x, t.y, r * 2.1, 0, 7); c.fill();
    c.globalAlpha = 0.13;
    c.beginPath(); c.arc(t.x, t.y, r * 1.45, 0, 7); c.fill();
    c.globalAlpha = t.active ? 0.96 : 0.6;
    c.beginPath(); c.arc(t.x, t.y, r, 0, 7); c.fill();
    c.globalAlpha = 0.55; c.fillStyle = '#0D0E10';
    c.beginPath(); c.arc(t.x, t.y, r * 0.42, 0, 7); c.fill();
    c.globalAlpha = 1;
  }

  _fx(c, f) {
    const p = f.t / f.dur;
    const ease = 1 - Math.pow(1 - p, 3);
    if (f.type === 'burst') {
      c.globalAlpha = (1 - p) * 0.55;
      c.strokeStyle = f.color; c.lineWidth = 2;
      c.beginPath(); c.arc(f.x, f.y, f.r * (1 + ease * 1.5), 0, 7); c.stroke();
      c.globalAlpha = (1 - p) * 0.22; c.lineWidth = 1.2;
      c.beginPath(); c.arc(f.x, f.y, f.r * (1 + ease * 2.4), 0, 7); c.stroke();
      if (f.ms != null) {
        c.globalAlpha = Math.max(0, 1 - p * 1.4);
        c.fillStyle = f.color;
        c.font = '700 12px Inter, sans-serif';
        c.textAlign = 'center';
        c.fillText(`${f.ms} ms`, f.x, f.y - f.r - 14 - ease * 14);
      }
      c.globalAlpha = 1;
    } else if (f.type === 'ripple') {
      c.globalAlpha = (1 - p) * 0.6;
      c.strokeStyle = f.color; c.lineWidth = 2;
      const s = 10 + ease * 26;
      c.beginPath();
      c.moveTo(f.x - s, f.y - s); c.lineTo(f.x + s, f.y + s);
      c.moveTo(f.x + s, f.y - s); c.lineTo(f.x - s, f.y + s);
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ result
  get accuracy() { return this.shots ? this.hits / this.shots : 0; }
}
