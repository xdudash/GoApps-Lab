// Spiral — one tower.
//
// The world is measured in rings: ring i's top surface sits at height i + 1
// (down is positive) and the tower crown at 0. The ball only moves up and
// down, always at the front of the tower; the player turns the tower under it.
// Drawing is a projected cylinder: every ring is an annulus seen from above
// at a tilt, painted bottom to top so nearer, higher rings cover lower ones.
import { SEG } from './levels.js';
import * as A from './audio.js';

const STEP = Math.PI * 2 / SEG, TAU = Math.PI * 2, FRONT = Math.PI / 2;
const G = 24, BOUNCE = Math.sqrt(2 * G * 0.6), VMAX = 13;
const K = 0.36;                      // tilt: how flat the ellipses are
const FIRE_AT = 3;                   // rings in a row that set the ball alight
const FONT = '"Avenir Next", "Futura", "Trebuchet MS", system-ui, sans-serif';

const norm = a => ((a % TAU) + TAU) % TAU;
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(h, f) {
  const [r, g, b] = rgb(h);
  if (f <= 1) return `rgb(${r * f | 0},${g * f | 0},${b * f | 0})`;
  const k = f - 1;
  return `rgb(${r + (255 - r) * k | 0},${g + (255 - g) * k | 0},${b + (255 - b) * k | 0})`;
}
const light = a => 0.84 + 0.16 * Math.cos(a - 2.5);   // key light from the front left

export class Tower {
  constructor(def, opts = {}) {
    this.def = def;
    this.rings = def.rings.map(r => ({ ...r, segs: r.segs.slice(), splats: [], broken: false }));
    this.count = this.rings.length;
    this.ball = opts.ball; this.theme = opts.theme;
    this.demo = !!opts.demo; this.onEnd = opts.onEnd || (() => {}); this.haptic = opts.haptic || (() => {});
    this.theta = 0; this.time = 0;
    this.y = 1; this.vy = -BOUNCE * 0.6;            // ball bottom, in rings
    this.camY = 0.55;
    this.combo = 0; this.fire = false; this.score = 0; this.passed = 0; this.smashes = 0; this.bounces = 0; this.bestCombo = 0;
    this.over = false; this.result = null; this.endAt = 0; this.dead = false;
    this.squash = 0; this.trail = []; this.parts = []; this.shards = []; this.floats = []; this.ripples = [];
    this.shakeT = 0; this.shakeM = 0; this.flash = 0; this.flashC = '#fff';
    this.turned = 0; this.tut = def.tutorial ? 0 : -1;
    this.started = this.demo;
    this.sens = 0.012;
    this.bokeh = Array.from({ length: 14 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, r: 10 + (i * 37 % 40), p: 0.15 + (i % 4) * 0.08 }));
  }

  /** Turn the tower by a horizontal finger move of dx css pixels. */
  drag(dx) {
    if (this.over) return;
    this.theta -= dx * this.sens;
    this.turned += Math.abs(dx * this.sens);
    if (!this.started && this.turned > 0.05) this.started = true;
  }

  ringY(i) { return i + 1; }
  segAt(r) { return Math.floor(norm(FRONT - this.theta - r.rot) / STEP) % SEG; }

  update(dtReal) {
    const dt = Math.min(0.033, dtReal);
    this.time += dt;
    for (const r of this.rings) if (r.spin) r.rot += r.spin * dt;
    this.updateFx(dt);
    if (this.endAt) { this.endAt -= dt; if (this.endAt <= 0 && !this._ended) { this._ended = true; this.onEnd(this.result); } }
    if (this.demo) this.autopilot(dt);
    if (this.dead) return;
    if (this.tut === 0 && this.turned > 0.6) this.tut = 1;
    this.squash = Math.max(0, this.squash - dt * 5);
    // the ball
    const prev = this.y;
    this.vy = Math.min(VMAX, this.vy + G * dt);
    let ny = this.y + this.vy * dt;
    if (this.vy > 0 && !this.over) {
      for (let L = Math.floor(prev + 1e-6) + 1; L <= ny + 1e-9; L++) {
        const i = L - 1;
        if (i >= this.count) { ny = L; this.land(L); break; }
        if (i < 0) continue;
        const r = this.rings[i];
        if (r.broken) continue;
        const s = r.segs[this.segAt(r)];
        if (s === 1) { this.pass(r, i); continue; }
        if (this.fire) { this.smash(r, i); continue; }
        if (s === 2 && !this.demo) { ny = L; this.die(r, i); break; }
        ny = L; this.bounce(r, i); break;
      }
    } else if (this.over && this.result && this.result.won) {
      if (ny >= this.count + 1) { ny = this.count + 1; this.vy = -BOUNCE * 0.55; }
    }
    this.y = ny;
    this.trail.push({ y: this.y, t: this.time });
    while (this.trail.length && this.time - this.trail[0].t > 0.3) this.trail.shift();
    // the camera only ever goes down
    const want = this.y - 0.32;
    if (want > this.camY) this.camY += (want - this.camY) * (1 - Math.exp(-dt * 14));
  }

  bounce(r, i) {
    this.vy = -BOUNCE;
    this.combo = 0; this.bounces++;
    this.squash = 1;
    const a = FRONT - this.theta - r.rot;
    r.splats.push({ a, t: this.time });
    if (r.splats.length > 5) r.splats.shift();
    this.ripples.push({ y: i + 1, t: this.time });
    if (!this.demo) { A.bounce(); this.haptic(8); }
    for (let k = 0; k < 6; k++) this.part(0, (i + 1), (Math.random() - 0.5) * 160, -60 - Math.random() * 120, this.ball.c1, 0.4, 2 + Math.random() * 2);
  }
  pass(r, i) {
    this.combo++; this.passed++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const pts = 10 * this.combo; this.score += pts;
    if (!this.demo) {
      A.pass(this.combo);
      this.float(`+${pts}`, this.combo >= 2 ? '#FFE08A' : '#FFFFFF', i + 1);
      if (this.tut === 1) this.tut = this.passed >= 2 ? 2 : 1;
    }
    if (this.combo >= FIRE_AT && !this.fire) {
      this.fire = true;
      if (!this.demo) { A.fire(); this.haptic(14); }
    }
  }
  smash(r, i) {
    r.broken = true; this.smashes++; this.passed++;
    this.combo = 1; this.fire = false;
    const pts = 50; this.score += pts;
    const y = i + 1, base = this.theta + r.rot;
    for (let j = 0; j < SEG; j++) {
      if (r.segs[j] === 1) continue;
      const mid = base + (j + 0.5) * STEP, sp = 260 + Math.random() * 220;
      this.shards.push({ a0: base + j * STEP, a1: base + (j + 1) * STEP, y, type: r.segs[j],
        dx: 0, dy: 0, vx: Math.cos(mid) * sp, vy: Math.sin(mid) * sp * K - 220 - Math.random() * 160, life: 0.8, age: 0, spin: (Math.random() - 0.5) * 3 });
    }
    for (let k = 0; k < 22; k++) this.part((Math.random() - 0.5) * 220, y, (Math.random() - 0.5) * 520, -Math.random() * 380, k % 2 ? this.theme.stone : '#FFB347', 0.7, 2 + Math.random() * 3);
    if (!this.demo) { A.smash(); this.haptic([16, 24, 16]); this.shake(9, 0.28); this.flash = 0.16; this.flashC = '#FFD9A0'; this.float('SMASH +50', '#FFB347', y, true); }
  }
  die(r, i) {
    this.dead = true; this.over = true;
    A.crack(); this.haptic([40, 50, 90]);
    this.shake(14, 0.42); this.flash = 0.3; this.flashC = this.theme.glow;
    for (let k = 0; k < 30; k++) this.part((Math.random() - 0.5) * 20, i + 1 - 0.1, (Math.random() - 0.5) * 520, -Math.random() * 460, k % 3 ? this.ball.c1 : this.ball.c2, 0.9, 2 + Math.random() * 4);
    this.finish(false, 'hazard');
  }
  land(L) {
    this.over = true; this.vy = -BOUNCE * 0.8; this.squash = 1;
    if (this.demo) { this.reset(); return; }
    A.clear(); this.haptic([20, 40, 20, 40, 60]);
    this.shake(5, 0.2);
    for (let k = 0; k < 60; k++) {
      const cols = this.theme.goal.concat([this.ball.c1, '#FFFFFF']);
      this.part((Math.random() - 0.5) * 300, L - 0.2, (Math.random() - 0.5) * 700, -200 - Math.random() * 600, cols[k % cols.length], 1.4, 2 + Math.random() * 3.5, true);
    }
    this.score += 100;
    this.float('+100', '#FFE08A', L, true);
    this.finish(true, 'goal');
  }
  finish(won, why) {
    const ratio = this.bounces / Math.max(1, this.count);
    const stars = won ? (ratio <= 0.45 ? 3 : ratio <= 0.9 ? 2 : 1) : 0;
    this.result = { won, why, score: this.score, pct: Math.round(this.passed / this.count * 100), rings: this.passed, of: this.count,
      smashes: this.smashes, bestCombo: this.bestCombo, bounces: this.bounces, secs: this.time, stars };
    this.endAt = won ? 1.3 : 1.0;
  }
  reset() {
    for (const r of this.rings) { r.broken = false; r.splats = []; }
    this.y = 1; this.vy = -BOUNCE; this.camY = 0.55; this.over = false; this.combo = 0; this.fire = false;
  }

  /** The home screen tower plays itself: it aims the nearest gap of the next ring. */
  autopilot(dt) {
    const r = this.nextRing();
    if (!r) return;
    const t = this.aimFor(r);
    let d = norm(t - this.theta + Math.PI) - Math.PI;
    const max = 5 * dt;
    this.theta += Math.max(-max, Math.min(max, d));
  }
  nextRing() {
    for (let i = Math.max(0, Math.ceil(this.y - 1e-6) - 1); i < this.count; i++) {
      const r = this.rings[i];
      if (!r.broken && this.ringY(i) >= this.y - 1e-6) return r;
    }
    return null;
  }
  /** The tower angle that puts the middle of the closest gap of ring r under the ball. */
  aimFor(r) {
    let best = this.theta, bd = 9;
    for (let j = 0; j < SEG; j++) {
      if (r.segs[j] !== 1) continue;
      const t = FRONT - r.rot - (j + 0.5) * STEP;
      const d = Math.abs(norm(t - this.theta + Math.PI) - Math.PI);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  // ---------- fx ----------
  part(x, y, vx, vy, color, life, r, confetti = false) { this.parts.push({ x, y, vx, vy, color, life, age: 0, r, confetti, rot: Math.random() * 6 }); }
  float(text, color, y, big = false) { this.floats.push({ text, color, y, big, age: 0, life: 1 }); }
  shake(m, t) { if (m >= this.shakeM || this.shakeT <= 0) { this.shakeM = m; this.shakeT = t; } }
  updateFx(dt) {
    this.shakeT = Math.max(0, this.shakeT - dt); this.flash = Math.max(0, this.flash - dt);
    const S = this.S || 120;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.age += dt;
      if (p.age >= p.life) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt / S; p.vy += 900 * dt; p.vx *= 0.99; p.rot += dt * 8;
    }
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i]; s.age += dt;
      if (s.age >= s.life) { this.shards.splice(i, 1); continue; }
      s.dx += s.vx * dt; s.dy += s.vy * dt; s.vy += 1100 * dt;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.age += dt; if (f.age >= f.life) this.floats.splice(i, 1); }
    while (this.ripples.length && this.time - this.ripples[0].t > 0.45) this.ripples.shift();
    if (this.fire && !this.dead) for (let k = 0; k < 2; k++) this.part((Math.random() - 0.5) * 14, this.y - 0.08, (Math.random() - 0.5) * 60, -140 - Math.random() * 100, Math.random() < 0.5 ? '#FFB347' : '#FF6A2A', 0.35, 2 + Math.random() * 3);
    if (this.ball && this.ball.trail === 'sparks' && !this.dead && this.vy > 2) this.part((Math.random() - 0.5) * 16, this.y - 0.1, (Math.random() - 0.5) * 80, -90, this.ball.c0, 0.4, 1.5 + Math.random() * 1.5);
  }

  // ---------- drawing ----------
  draw(c, W, H) {
    const th = this.theme;
    const R1 = Math.min(W * 0.4, H * 0.21, 190), R0 = R1 * 0.3, T = R1 * 0.13, S = R1 * 0.86;
    const rb = R1 * 0.105, rB = R0 + (R1 - R0) * 0.5;
    this.S = S; this.R1 = R1;
    this.sens = (TAU * 1.1) / W;
    const cx = W / 2, H0 = H * (this.demo ? 0.3 : 0.4);
    const Y = y => (y - this.camY) * S + H0;
    // sky
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.55, th.sky[1]); g.addColorStop(1, th.sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = th.bokeh;
    for (const b of this.bokeh) {
      const yy = ((b.y * H - this.camY * S * b.p) % (H + 80) + H + 80) % (H + 80) - 40;
      c.beginPath(); c.arc(b.x * W, yy, b.r, 0, TAU); c.fill();
    }
    let ox = 0, oy = 0;
    if (this.shakeT > 0) { const k = this.shakeT / 0.3 * this.shakeM; ox = (Math.random() - 0.5) * k; oy = (Math.random() - 0.5) * k; }
    c.save(); c.translate(ox, oy);
    const top = Math.max(-1, Math.floor(this.camY - H0 / S) - 1), bot = Math.min(this.count, Math.ceil(this.camY + (H - H0) / S) + 1);
    const ballI = Math.ceil(this.y - 1e-6) - 1;    // the ring the ball is above or resting on
    const geo = { cx, R0, R1, T, rB, rb, S };
    for (let i = bot; i >= top; i--) {
      if (i >= 0) {
        if (i === this.count) this.drawGoal(c, Y(i + 1), geo);
        else if (!this.rings[i].broken) this.drawRing(c, this.rings[i], Y(i + 1), geo, i);
      }
      // the pillar between this ring and the one above it
      const yA = i <= 0 ? Math.max(0, this.camY - H0 / S - 1) : i, yB = i + 1;
      if (i >= 0 && i <= this.count) this.drawPillar(c, Y(Math.max(0, yA)), Y(yB), geo, i === 0);
      if (i === ballI || (i === top && ballI < top)) this.drawBall(c, Y(this.y), geo);
    }
    this.drawShards(c, Y, geo);
    // particles live in tower space
    for (const p of this.parts) {
      const k = 1 - p.age / p.life, px = cx + p.x, py = Y(p.y) + rB * K;
      c.globalAlpha = Math.min(1, k * 2); c.fillStyle = p.color;
      if (p.confetti) { c.save(); c.translate(px, py); c.rotate(p.rot); c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); c.restore(); }
      else { c.beginPath(); c.arc(px, py, p.r * (0.5 + k * 0.5), 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
    for (const f of this.floats) {
      const k = f.age / f.life, e = 1 - Math.pow(1 - Math.min(1, k * 2.5), 3);
      c.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      c.font = `800 ${f.big ? 26 : 18}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (f.sy == null) {   // pinned to the screen where it appeared, stacked under any still showing
        f.sy = Math.max(H * 0.24, Math.min(H * 0.8, Y(f.y) - 20));
        for (const o of this.floats) if (o !== f && o.sy != null && o.big === f.big && Math.abs(o.sy - f.sy) < 30) f.sy = o.sy + 34;
      }
      const x = f.big ? cx : cx + R1 * 0.82, y = f.sy - e * 46;
      c.lineWidth = 4; c.strokeStyle = 'rgba(20,8,30,.45)'; c.strokeText(f.text, x, y);
      c.fillStyle = f.color; c.fillText(f.text, x, y);
    }
    c.globalAlpha = 1;
    if (this.tut >= 0 && this.tut < 2 && !this.over) this.drawTutorial(c, W, H, Y, geo);
    c.restore();
    if (this.fire) {
      const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      v.addColorStop(0, 'rgba(255,120,40,0)'); v.addColorStop(1, `rgba(255,120,40,${0.22 + 0.06 * Math.sin(this.time * 20)})`);
      c.fillStyle = v; c.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) { c.globalAlpha = this.flash * 1.6; c.fillStyle = this.flashC; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }

  /** Points of the annulus edge at angle a, radius r, height sy. */
  drawRing(c, r, sy, G, idx) {
    const { cx, R0, R1, T } = G, th = this.theme, base = this.theta + r.rot;
    const segs = r.segs;
    const walls = [], rims = [], tops = [];
    for (let j = 0; j < SEG; j++) {
      const s = segs[j]; if (s === 1) continue;
      const a0 = base + j * STEP, a1 = a0 + STEP;
      if (segs[(j + 1) % SEG] === 1 && Math.cos(a1) > 0) walls.push({ a: a1, s });
      if (segs[(j + SEG - 1) % SEG] === 1 && Math.cos(a0) < 0) walls.push({ a: a0, s });
      // the outer rim is only seen on the front half
      const n0 = norm(a0), n1 = n0 + STEP;
      for (const [lo, hi] of [[0, Math.PI], [TAU, TAU + Math.PI]]) {
        const s0 = Math.max(n0, lo), s1 = Math.min(n1, hi);
        if (s1 > s0) rims.push({ s0, s1, s });
      }
      tops.push({ a0, a1, s, j });
    }
    // walls at the edges of gaps
    for (const w of walls) {
      const ca = Math.cos(w.a), sa = Math.sin(w.a);
      c.beginPath();
      c.moveTo(cx + R0 * ca, sy + R0 * sa * K); c.lineTo(cx + R1 * ca, sy + R1 * sa * K);
      c.lineTo(cx + R1 * ca, sy + R1 * sa * K + T); c.lineTo(cx + R0 * ca, sy + R0 * sa * K + T); c.closePath();
      c.fillStyle = w.s === 2 ? shade(th.hazard, 0.7) : shade(th.rim, 0.62 + 0.12 * Math.abs(ca)); c.fill();
    }
    for (const m of rims) {
      c.beginPath();
      c.ellipse(cx, sy, R1, R1 * K, 0, m.s0, m.s1, false);
      c.ellipse(cx, sy + T, R1, R1 * K, 0, m.s1, m.s0, true);
      c.closePath();
      const mid = (m.s0 + m.s1) / 2;
      c.fillStyle = m.s === 2 ? shade(th.hazard, 0.85) : shade(th.rim, 0.7 + 0.3 * light(mid));
      c.fill();
      if (m.s === 2) {
        c.strokeStyle = th.glow; c.globalAlpha = 0.55 + 0.35 * Math.sin(this.time * 6 + idx); c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(cx, sy + T * 0.5, R1, R1 * K, 0, m.s0, m.s1); c.stroke(); c.globalAlpha = 1;
      }
    }
    for (const t of tops) {
      c.beginPath();
      c.ellipse(cx, sy, R1, R1 * K, 0, t.a0, t.a1, false);
      c.ellipse(cx, sy, R0, R0 * K, 0, t.a1, t.a0, true);
      c.closePath();
      const mid = (t.a0 + t.a1) / 2;
      if (t.s === 2) {
        c.fillStyle = shade(th.hazard, 0.9 + 0.25 * light(mid)); c.fill();
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 6 + idx * 0.7);
        c.save(); c.clip();
        c.strokeStyle = th.glow; c.lineWidth = 2.2; c.globalAlpha = 0.5 + pulse * 0.5;
        const Rm = (R0 + R1) / 2;
        c.setLineDash([6, 7]); c.lineDashOffset = -this.time * 30;
        c.beginPath(); c.ellipse(cx, sy, Rm, Rm * K, 0, t.a0, t.a1); c.stroke();
        c.setLineDash([]);
        c.lineWidth = 3; c.globalAlpha = 0.35 + pulse * 0.4;
        c.beginPath(); c.ellipse(cx, sy, R1 - 2, (R1 - 2) * K, 0, t.a0, t.a1); c.stroke();
        c.restore(); c.globalAlpha = 1;
      } else {
        c.fillStyle = shade(th.stone, 0.8 + 0.2 * light(mid)); c.fill();
        // a fine bevel on the outer edge catches the light
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(cx, sy, R1 - 1.5, (R1 - 1.5) * K, 0, t.a0 + 0.02, t.a1 - 0.02); c.stroke();
      }
      c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 1;
      const ca = Math.cos(t.a0), sa = Math.sin(t.a0);
      c.beginPath(); c.moveTo(cx + R0 * ca, sy + R0 * sa * K); c.lineTo(cx + R1 * ca, sy + R1 * sa * K); c.stroke();
    }
    // paint marks where the ball has bounced
    for (const sp of r.splats) {
      const a = sp.a + this.theta + r.rot, rr = G.rB;
      const x = cx + rr * Math.cos(a), y = sy + rr * Math.sin(a) * K;
      const age = Math.min(1, (this.time - sp.t) * 6);
      c.globalAlpha = 0.45; c.fillStyle = this.ball.c1;
      c.beginPath(); c.ellipse(x, y, G.rb * (0.5 + age * 0.5), G.rb * (0.5 + age * 0.5) * K, 0, 0, TAU); c.fill();
      c.globalAlpha = 1;
    }
    for (const rp of this.ripples) {
      if (rp.y !== idx + 1) continue;
      const k = (this.time - rp.t) / 0.45, rr = G.rb * (1 + k * 3);
      c.globalAlpha = (1 - k) * 0.7; c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(cx, sy + G.rB * K, rr, rr * K, 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
    }
  }

  drawGoal(c, sy, G) {
    const { cx, R0, R1, T } = G, [g0, g1] = this.theme.goal;
    c.beginPath(); c.ellipse(cx, sy, R1, R1 * K, 0, 0, Math.PI); c.ellipse(cx, sy + T * 1.4, R1, R1 * K, 0, Math.PI, 0, true); c.closePath();
    c.fillStyle = shade(g1, 0.75); c.fill();
    for (let j = 0; j < SEG; j++) {
      const a0 = this.theta + j * STEP, a1 = a0 + STEP;
      c.beginPath(); c.ellipse(cx, sy, R1, R1 * K, 0, a0, a1); c.ellipse(cx, sy, R0, R0 * K, 0, a1, a0, true); c.closePath();
      c.fillStyle = shade(j % 2 ? g0 : g1, 0.85 + 0.2 * light((a0 + a1) / 2)); c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx, sy, R1 - 2, (R1 - 2) * K, 0, 0, TAU); c.stroke();
    const glow = 0.25 + 0.15 * Math.sin(this.time * 4);
    const gg = c.createRadialGradient(cx, sy, R0, cx, sy, R1 * 1.6);
    gg.addColorStop(0, `rgba(255,240,180,${glow})`); gg.addColorStop(1, 'rgba(255,240,180,0)');
    c.fillStyle = gg; c.beginPath(); c.ellipse(cx, sy, R1 * 1.6, R1 * 1.6 * K, 0, 0, TAU); c.fill();
  }

  drawPillar(c, yTop, yBot, G, crown) {
    const { cx, R0 } = G, th = this.theme;
    if (yBot < -50 || yTop > 4000) return;
    const gr = c.createLinearGradient(cx - R0, 0, cx + R0, 0);
    gr.addColorStop(0, shade(th.pillar, 0.6)); gr.addColorStop(0.32, shade(th.pillar, 1.08));
    gr.addColorStop(0.6, shade(th.pillar, 0.92)); gr.addColorStop(1, shade(th.pillar, 0.5));
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(cx - R0, yTop); c.lineTo(cx - R0, yBot);
    c.ellipse(cx, yBot, R0, R0 * K, 0, Math.PI, 0, true);
    c.lineTo(cx + R0, yTop); c.closePath(); c.fill();
    // grooves turn with the tower
    for (let k = 0; k < 8; k++) {
      const a = this.theta + k * TAU / 8, sa = Math.sin(a);
      if (sa < 0.08) continue;
      const x = cx + R0 * Math.cos(a);
      c.strokeStyle = `rgba(0,0,0,${0.12 * sa})`; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, yTop + R0 * sa * K); c.lineTo(x, yBot + R0 * sa * K); c.stroke();
    }
    if (crown) {
      c.fillStyle = shade(th.pillar, 1.1);
      c.beginPath(); c.ellipse(cx, yTop, R0, R0 * K, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1.5; c.stroke();
    }
  }

  drawBall(c, sy, G) {
    if (this.dead) return;
    const { cx, rB, rb } = G, B = this.ball;
    const by = sy + rB * K - rb;
    // trail
    const tr = this.trail, n = tr.length;
    if (n > 2 && this.vy > 0.5) {
      const Y = y => sy + (y - this.y) * G.S + rB * K - rb;
      const col = B.rainbow ? `hsl(${(this.time * 200) % 360},90%,70%)` : B.c1;
      if (B.trail === 'ribbon' || B.trail === 'comet') {
        const y0 = Y(tr[0].y), lg = c.createLinearGradient(0, y0, 0, by);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, B.trail === 'comet' ? B.c0 : col);
        c.fillStyle = lg; const w = rb * (B.trail === 'comet' ? 1 : 0.8);
        c.beginPath(); c.moveTo(cx - w * 0.2, y0); c.lineTo(cx + w * 0.2, y0); c.lineTo(cx + w, by); c.lineTo(cx - w, by); c.closePath(); c.fill();
      } else {
        for (let k = 0; k < n; k += 2) {
          const t = k / n, y = Y(tr[k].y);
          c.globalAlpha = t * 0.6;
          if (B.trail === 'rings') { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(cx, y, rb * (0.4 + t * 0.6), 0, TAU); c.stroke(); }
          else { c.fillStyle = col; c.beginPath(); c.arc(cx, y, rb * (0.25 + t * 0.6), 0, TAU); c.fill(); }
        }
        c.globalAlpha = 1;
      }
    }
    // shadow on the ring below
    const below = this.nextSolidBelow();
    if (below != null) {
      const sY = sy + (below - this.y) * G.S + rB * K;
      const d = Math.min(1, (below - this.y) * 1.4);
      c.fillStyle = `rgba(30,10,40,${0.28 * (1 - d * 0.6)})`;
      c.beginPath(); c.ellipse(cx, sY, rb * (1.1 - d * 0.3), rb * (1.1 - d * 0.3) * K, 0, 0, TAU); c.fill();
    }
    const sq = this.squash, st = Math.min(0.22, Math.max(0, this.vy) * 0.02);
    const sx = 1 + sq * 0.28 - st * 0.4, syy = 1 - sq * 0.3 + st;
    c.save(); c.translate(cx, by + rb * (1 - syy)); c.scale(sx, syy);
    if (this.fire) {
      const fg = c.createRadialGradient(0, 0, rb * 0.5, 0, 0, rb * 2.6);
      fg.addColorStop(0, 'rgba(255,200,90,.9)'); fg.addColorStop(1, 'rgba(255,90,30,0)');
      c.fillStyle = fg; c.beginPath(); c.arc(0, 0, rb * 2.6, 0, TAU); c.fill();
    }
    const bg = c.createRadialGradient(-rb * 0.35, -rb * 0.4, rb * 0.1, 0, 0, rb);
    if (B.rainbow) {
      const h = (this.time * 120) % 360;
      bg.addColorStop(0, '#fff'); bg.addColorStop(0.45, `hsl(${h},90%,65%)`); bg.addColorStop(1, `hsl(${(h + 120) % 360},80%,40%)`);
    } else { bg.addColorStop(0, B.c0); bg.addColorStop(0.5, B.c1); bg.addColorStop(1, B.c2); }
    c.fillStyle = this.fire ? '#FFE3A0' : bg;
    c.beginPath(); c.arc(0, 0, rb, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-rb * 0.35, -rb * 0.42, rb * 0.28, rb * 0.18, -0.5, 0, TAU); c.fill();
    c.restore();
  }
  nextSolidBelow() {
    for (let i = Math.max(0, Math.ceil(this.y - 1e-6) - 1); i <= this.count; i++) {
      const y = i + 1; if (y < this.y - 1e-6) continue;
      if (i === this.count) return y;
      const r = this.rings[i]; if (r.broken) continue;
      if (r.segs[this.segAt(r)] !== 1) return y;
    }
    return null;
  }

  drawShards(c, Y, G) {
    const { cx, R0, R1, T } = G, th = this.theme;
    for (const s of this.shards) {
      const k = 1 - s.age / s.life, sy = Y(s.y) + s.dy;
      c.globalAlpha = Math.min(1, k * 1.5);
      c.save(); c.translate(cx + s.dx, sy); c.rotate(s.spin * s.age); c.translate(-cx, -sy);
      c.beginPath(); c.ellipse(cx, sy, R1, R1 * K, 0, s.a0, s.a1); c.ellipse(cx, sy, R0, R0 * K, 0, s.a1, s.a0, true); c.closePath();
      c.fillStyle = s.type === 2 ? th.hazard : th.stone; c.fill();
      c.strokeStyle = s.type === 2 ? th.glow : th.rim; c.lineWidth = 2; c.stroke();
      c.restore();
    }
    c.globalAlpha = 1;
  }

  /** Onboarding: a ghost hand drags sideways and the gap to aim for glows. */
  drawTutorial(c, W, H, Y, G) {
    const r = this.nextRing();
    if (r) {
      const i = this.rings.indexOf(r), sy = Y(i + 1), base = this.theta + r.rot;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
      c.save();
      c.setLineDash([7, 6]); c.lineDashOffset = -this.time * 24;
      c.strokeStyle = `rgba(255,255,255,${0.55 + pulse * 0.45})`; c.lineWidth = 3;
      for (let j = 0; j < SEG; j++) {
        if (r.segs[j] !== 1 || r.segs[(j + SEG - 1) % SEG] === 1) continue;
        let l = 0; while (r.segs[(j + l) % SEG] === 1 && l < SEG) l++;
        const a0 = base + j * STEP, a1 = a0 + l * STEP;
        c.beginPath(); c.ellipse(G.cx, sy, G.R1, G.R1 * K, 0, a0, a1); c.ellipse(G.cx, sy, G.R0, G.R0 * K, 0, a1, a0, true); c.closePath(); c.stroke();
      }
      c.restore();
    }
    if (this.tut === 0) {
      const t = (this.time % 1.8) / 1.8, e = 0.5 - 0.5 * Math.cos(t * TAU);
      const x = W / 2 - 70 + e * 140, y = H * 0.66;
      c.save();
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(W / 2 - 70, y); c.lineTo(W / 2 + 70, y); c.stroke();
      c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = '#2A1747'; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-6, 26); c.lineTo(-6, 4); c.quadraticCurveTo(-6, -2, 0, -2); c.quadraticCurveTo(6, -2, 6, 4);
      c.lineTo(6, 10); c.lineTo(17, 12); c.quadraticCurveTo(22, 14, 21, 20); c.lineTo(18, 34); c.lineTo(-2, 34); c.lineTo(-12, 22);
      c.quadraticCurveTo(-12, 17, -6, 19); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
  }
}
