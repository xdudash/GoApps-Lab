// Tally — one run: the snake, the track scrolling past it, the counting.
// World units are lanes (the track is 5 wide); y grows up the screen.
import { LANES, START_LEN, createBuilder, endlessParams } from './track.js';
import { skinColor } from './skins.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = 0.2;            // head radius, in lanes
const GAP = 0.36;         // distance between balls along the body

/** Block colour by value: cool and calm for small numbers, hot for big ones. */
export function blockColor(v) {
  // hue climbs with the value: azure, violet, magenta, red, then orange
  const stops = [[1, 212, 92, 62], [8, 252, 86, 66], [16, 286, 82, 64], [26, 318, 86, 62], [40, 350, 90, 62], [60, 385, 96, 58]];
  let i = 0;
  while (i < stops.length - 2 && v > stops[i + 1][0]) i++;
  const a = stops[i], b = stops[i + 1];
  const t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
  return [(a[1] + (b[1] - a[1]) * t) % 360, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
const hsl = ([h, s, l], dl = 0, a = 1) => `hsla(${h.toFixed(0)},${s.toFixed(0)}%,${clamp(l + dl, 0, 100).toFixed(0)}%,${a})`;

/**
 * mode: 'level' | 'daily' (fixed track) or 'endless' (built as you go).
 * hooks: { snd, buzz, onEnd(result) }
 */
export function createRun({ mode, track, seed, skin, hooks }) {
  const G = {
    mode, skin, t: 0, alive: true, over: false, finished: false, overAt: 0,
    hx: 2.5, hy: 0, targetX: 2.5, len: START_LEN, maxLen: START_LEN, score: 0, broken: 0, spent: 0,
    trail: [{ x: 2.5, y: 0 }], speed: track ? track.speed : 3.2, grinding: null, tickAcc: 0, combo: 0,
    rows: track ? track.rows : [], balls: track ? track.balls : [], walls: track ? track.walls : [],
    finish: track ? track.finish : Infinity, plannedLen: track ? track.plannedLen : 0,
    parts: [], floats: [], shake: 0, pulse: 0, headPop: 0, lastDrag: -1e9, steering: false,
    lay: { L: 60, W: 300, H: 600, headY: 430 }, autopilot: false
  };
  // endless: rows are built a few ahead, around the player's real length
  let builder = null;
  if (mode === 'endless') {
    builder = createBuilder(seed, B => endlessParams(B.y));
    G.rows = builder.rows; G.balls = builder.balls; G.walls = builder.walls;
    for (let i = 0; i < 3; i++) builder.next(G.len);
  }

  G.layout = (w, h) => {
    const L = w / LANES;
    G.lay = { L, W: w, H: h, headY: Math.round(h * 0.74) };
  };

  /* -------------------------------------------------------- steering */
  G.dragStart = px => { G.anchor = { px, hx: G.hx }; G.lastDrag = G.t; G.steering = true; };
  G.dragMove = px => {
    if (!G.anchor) return;
    G.targetX = G.anchor.hx + (px - G.anchor.px) / G.lay.L * 1.15;
    G.lastDrag = G.t;
  };
  G.dragEnd = () => { G.anchor = null; };

  /** Lateral limits for the head at height hy: walls and blocks beside it. */
  function limits(hx, hy) {
    let lo = R, hi = LANES - R;
    for (const w of G.walls) {
      if (hy < w.y0 - R || hy > w.y1 + R) continue;
      if (w.x <= hx) lo = Math.max(lo, w.x + R + 0.035); else hi = Math.min(hi, w.x - R - 0.035);
    }
    for (const r of G.rows) {
      if (hy + R <= r.y + 0.03 || hy - R >= r.y + 0.94) continue;
      for (const b of r.blocks) {
        if (b.dead) continue;
        const x0 = b.lane + 0.04, x1 = b.lane + 0.96;
        if (x1 <= hx) lo = Math.max(lo, x1 + R); else if (x0 >= hx) hi = Math.min(hi, x0 - R);
      }
    }
    return [lo, hi];
  }

  /** The block straight ahead of the head, if it is touching one. */
  function blockAhead(hx, hy) {
    for (const r of G.rows) {
      if (r.y > hy + R + 0.001 || r.y + 0.94 < hy) continue;
      let best = null, bd = 9;
      for (const b of r.blocks) {
        if (b.dead) continue;
        const cx = b.lane + 0.5, d = Math.abs(hx - cx);
        if (d < 0.46 + R * 0.55 && d < bd) { best = b; bd = d; }
      }
      if (best) return { row: r, b: best };
    }
    return null;
  }

  function burst(x, y, n, col, sp = 3, life = 600, size = 0.07) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random());
      G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), age: 0, col, s: size * (0.6 + Math.random()) , sq: Math.random() < 0.5 });
    }
  }

  /* ----------------------------------------------------------- step */
  G.update = (dtMs) => {
    const dt = Math.min(dtMs, 50) / 1000;
    G.t += dtMs;
    G.shake = Math.max(0, G.shake - dtMs / 260);
    G.pulse = Math.max(0, G.pulse - dtMs / 180);
    G.headPop = Math.max(0, G.headPop - dtMs / 160);
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i]; p.age += dtMs;
      if (p.age > p.life) { G.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96;
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      // floats ride along with the camera so they stay readable
      const f = G.floats[i]; f.age += dtMs; f.y += dt * (1.1 + (G.grinding || !G.alive ? 0 : G.speed));
      if (f.age > 800) G.floats.splice(i, 1);
    }
    for (const r of G.rows) for (const b of r.blocks) b.hit = Math.max(0, b.hit - dtMs / 120);
    if (G.finished) {   // a victory lap: the snake runs up the screen past the gate
      G.hy += G.speed * dt * 1.2; G.lift = Math.min(1, (G.lift || 0) + dt * 1.4); pushTrail(); return;
    }
    if (!G.alive) return;

    if (G.autopilot) autopilot();

    // sideways first, within what the walls and blocks allow
    const [lo, hi] = limits(G.hx, G.hy);
    const want = clamp(G.targetX, lo, hi);
    const maxStep = 26 * dt;
    G.hx += clamp(want - G.hx, -maxStep, maxStep);
    if (G.anchor && (G.targetX < lo || G.targetX > hi)) {
      // keep the drag honest: what the wall stopped does not pile up
      const over = G.targetX - want;
      G.anchor.px += over * G.lay.L / 1.15; G.targetX = want;
    }

    // then forward, unless a block is in the way
    const ahead = blockAhead(G.hx, G.hy + G.speed * dt);
    if (ahead) {
      G.hy = Math.max(G.hy, ahead.row.y - R);
      if (!G.grinding || G.grinding.b !== ahead.b) { G.grinding = ahead; G.tickAcc = 0; G.combo = 0; }
      grind(dtMs);
    } else {
      G.grinding = null;
      G.hy += G.speed * dt;
    }
    pushTrail();

    // balls
    for (const b of G.balls) {
      if (b.taken || Math.abs(b.y - G.hy) > 0.6) continue;
      if (Math.hypot(b.x - G.hx, b.y - G.hy) < R + 0.2) {
        b.taken = true; G.len += b.n; G.maxLen = Math.max(G.maxLen, G.len);
        G.headPop = 1;
        G.floats.push({ x: b.x, y: b.y + 0.3, text: `+${b.n}`, age: 0, col: G.skin.head });
        burst(b.x, b.y, 8, G.skin.head, 2.2, 420, 0.05);
        hooks.snd.pickup(b.n); hooks.buzz(8);
      }
    }

    if (G.hy >= G.finish) {
      G.finished = true; G.overAt = G.t;
      hooks.snd.finish(); hooks.buzz([20, 40, 30]);
      for (let k = 0; k < 40; k++) burst(Math.random() * LANES, G.finish + Math.random(), 1, hsl([Math.random() * 360, 90, 65]), 4, 1100, 0.08);
      setTimeout(() => hooks.onEnd(G), 900);
    }
    if (builder) {
      while (builder.y < G.hy + 12) builder.next(G.len);   // just past the top of the screen
      // drop what is far behind
      if (G.rows.length > 40) { G.rows.splice(0, G.rows.length - 40); }
      if (G.balls.length > 80) G.balls.splice(0, G.balls.length - 80);
      if (G.walls.length > 60) G.walls.splice(0, G.walls.length - 60);
    }
  };

  /** Spend balls into the block ahead, one at a time, faster for big numbers. */
  function grind(dtMs) {
    const { b, row } = G.grinding;
    const every = clamp(520 / (b.v0 + 4), 26, 80);
    G.tickAcc += dtMs;
    while (G.tickAcc >= every && G.alive && !b.dead) {
      G.tickAcc -= every;
      b.v--; G.len--; G.spent++; G.score++; G.combo++;
      b.hit = 1; G.pulse = 1;
      hooks.snd.tick(b.v0 - b.v, b.v0);
      if (G.combo % 3 === 1) hooks.buzz(6);
      const bx = b.lane + 0.5, by = row.y;
      burst(bx + (Math.random() - 0.5) * 0.5, by + 0.02, 2, G.skin.head, 1.6, 260, 0.045);
      if (b.v <= 0) {
        b.dead = true; G.broken++;
        G.shake = Math.min(1, 0.4 + b.v0 / 30);
        const col = hsl(blockColor(b.v0));
        burst(bx, by + 0.46, 16 + Math.min(20, b.v0), col, 3.6, 700, 0.1);
        G.floats.push({ x: bx, y: by + 0.5, text: `+${b.v0}`, age: 0, col: '#fff', big: true });
        hooks.snd.smash(b.v0); hooks.buzz(b.v0 >= 10 ? [16, 20, 16] : 14);
        G.grinding = null;
      }
      if (G.len <= 0) {
        G.len = 0; G.alive = false; G.over = true; G.overAt = G.t;
        burst(G.hx, G.hy, 26, G.skin.head, 3, 800, 0.08);
        hooks.snd.die(); hooks.buzz([40, 30, 60]);
        setTimeout(() => hooks.onEnd(G), 900);
        return;
      }
    }
  }

  function pushTrail() {
    const last = G.trail[G.trail.length - 1];
    const d = Math.hypot(G.hx - last.x, G.hy - last.y);
    if (d > 0.04) G.trail.push({ x: G.hx, y: G.hy });
    if (G.trail.length > 700) G.trail.splice(0, G.trail.length - 700);
  }

  /** Positions of the body, head first, spaced along the path walked. */
  function body(n) {
    const out = [{ x: G.hx, y: G.hy }];
    let need = GAP, i = G.trail.length - 1;
    let px = G.hx, py = G.hy;
    while (out.length < n && i >= 0) {
      const q = G.trail[i];
      const seg = Math.hypot(q.x - px, q.y - py);
      if (seg >= need) {
        const f = need / seg;
        px = px + (q.x - px) * f; py = py + (q.y - py) * f;
        out.push({ x: px, y: py }); need = GAP;
      } else { need -= seg; px = q.x; py = q.y; i--; }
    }
    // a fresh run has no path yet: hang the rest straight down
    while (out.length < n) { const l = out[out.length - 1]; out.push({ x: l.x, y: l.y - GAP }); }
    return out;
  }

  /** The bot used by the home screen and the headless test: follows the
   *  planned route, but takes a cheaper block or a nearby ball when it sees one. */
  function autopilot() { G.targetX = G.botTarget(); }
  G.botTarget = () => {
    const next = G.rows.find(r => !r.lone && r.y > G.hy + 0.05 && r.blocks.some(b => !b.dead));
    if (!next) return 2.5;
    let lane = next.route;
    const dist = next.y - G.hy;
    // collect the balls laid along the route's corridor before heading for the row
    const ball = G.balls.find(b => !b.taken && b.onRoute && b.y > G.hy + 0.1 && b.y < next.y);
    if (ball) return ball.x;
    // stay in the corridor until the walls and lone blocks are behind
    if (dist > 2.0) {
      const prev = [...G.rows].reverse().find(r => !r.lone && r.y <= G.hy + R + 0.05);
      if (prev) return prev.route + 0.5;
    }
    if (dist < 2.2 && !G.strict) {
      // close to the row: pick the cheapest lane we can afford
      const [lo, hi] = limits(G.hx, G.hy);
      let best = lane, bc = cost(next, lane);
      for (let l = 0; l < LANES; l++) {
        if (l + 0.5 < lo - 0.01 || l + 0.5 > hi + 0.01) continue;     // behind a wall
        const c = cost(next, l); if (c < bc && c < G.len) { best = l; bc = c; }
      }
      if (bc >= G.len) best = next.route;
      lane = Math.abs(best - G.hx + 0.5) < 2.5 ? best : lane;
    }
    return lane + 0.5;
  };
  const cost = (r, l) => { const b = r.blocks.find(b => b.lane === l && !b.dead); return b ? b.v : 0; };
  G.nextRoute = () => { const n = G.rows.find(r => !r.lone && r.y > G.hy + 0.05); return n ? n.route : 2; };

  /* ----------------------------------------------------------- draw */
  G.draw = (c) => {
    const { L, W, H } = G.lay;
    const e = G.lift ? 1 - Math.pow(1 - G.lift, 3) : 0;
    const headY = G.lay.headY - e * (G.lay.headY - H * 0.36);
    const sy = y => headY - (y - G.hy) * L;
    const sx = x => x * L;
    c.save();
    if (G.shake) c.translate((Math.random() - 0.5) * 7 * G.shake, (Math.random() - 0.5) * 7 * G.shake);
    const top = G.hy + headY / L + 1.2, bottom = G.hy - (H - headY) / L - 1.2;

    // lane guides and a moving dotted floor
    c.strokeStyle = 'rgba(140,160,255,.07)'; c.lineWidth = 1;
    for (let l = 1; l < LANES; l++) { c.beginPath(); c.moveTo(sx(l), 0); c.lineTo(sx(l), H); c.stroke(); }
    c.fillStyle = 'rgba(160,180,255,.13)';
    const step = 1.0;
    for (let y = Math.floor(bottom / step) * step; y < top; y += step)
      for (let l = 0; l < LANES; l++) { c.beginPath(); c.arc(sx(l + 0.5), sy(y), 1.3, 0, 7); c.fill(); }

    // finish gate
    if (isFinite(G.finish) && G.finish < top + 2) {
      const y = sy(G.finish), sq = L / 4;
      for (let k = 0; k < LANES * 4; k++) for (let j = 0; j < 2; j++) {
        c.fillStyle = (k + j) % 2 ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.12)';
        c.fillRect(k * sq, y - j * sq - sq, sq, sq);
      }
      c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `800 ${Math.round(L * 0.24)}px ${FONT}`; c.textAlign = 'center';
      c.fillText('FINISH', W / 2, y - sq * 2 - 10);
    }

    // walls: thin bright bars between lanes
    for (const w of G.walls) {
      if (w.y1 < bottom || w.y0 > top) continue;
      const x = sx(w.x), y0 = sy(w.y1), y1 = sy(w.y0);
      c.save();
      c.shadowColor = 'rgba(150,200,255,.9)'; c.shadowBlur = 10;
      c.fillStyle = '#DCE8FF';
      rrect(c, x - 3, y0, 6, y1 - y0, 3); c.fill();
      c.restore();
    }

    // balls to pick up
    for (const b of G.balls) {
      if (b.taken || b.y < bottom || b.y > top) continue;
      const x = sx(b.x), y = sy(b.y), r = L * 0.13;
      const bob = Math.sin(G.t / 260 + b.y) * 2;
      c.save(); c.shadowColor = G.skin.head; c.shadowBlur = 14;
      c.fillStyle = G.skin.head; c.beginPath(); c.arc(x, y + bob, r, 0, 7); c.fill(); c.restore();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(x - r * 0.3, y + bob - r * 0.35, r * 0.35, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = `800 ${Math.round(L * 0.22)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillText(b.n, x, y + bob - r - 6);
    }

    // blocks
    for (const r of G.rows) {
      if (r.y + 1 < bottom || r.y > top) continue;
      for (const b of r.blocks) {
        if (b.dead) continue;
        const pop = b.hit;
        const s = L * (0.92 + pop * 0.06);
        const cx = sx(b.lane + 0.5), cy = sy(r.y + 0.46);
        const col = blockColor(b.v0);
        const x = cx - s / 2, y = cy - s / 2;
        c.save();
        c.shadowColor = hsl(col, 0, 0.55 + pop * 0.4); c.shadowBlur = 14 + pop * 16;
        const g = c.createLinearGradient(0, y, 0, y + s);
        g.addColorStop(0, hsl(col, 8 + pop * 14)); g.addColorStop(1, hsl(col, -10 + pop * 10));
        c.fillStyle = g; rrect(c, x, y, s, s, s * 0.2); c.fill();
        c.restore();
        // the part already paid for drains from the top, so the count is visible
        const frac = 1 - b.v / b.v0;
        if (frac > 0) {
          c.save(); rrect(c, x, y, s, s, s * 0.2); c.clip();
          c.fillStyle = 'rgba(10,8,30,.34)'; c.fillRect(x, y, s, s * frac);
          c.restore();
        }
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5;
        rrect(c, x + 1, y + 1, s - 2, s - 2, s * 0.19); c.stroke();
        c.fillStyle = '#fff';
        const fs = Math.round(L * (b.v >= 10 ? 0.36 : 0.42) * (1 + pop * 0.18));
        c.font = `900 ${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(b.v, cx, cy + 1);
      }
    }

    // the snake
    if (G.alive || G.finished) {
      const n = Math.min(G.len, 60);
      const pts = body(Math.max(1, n));
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const r = L * (i === 0 ? R * (1 + G.headPop * 0.25 + G.pulse * 0.08) : 0.17 - Math.min(0.03, i * 0.0015));
        c.fillStyle = skinColor(G.skin, i, G.t);
        if (i === 0) { c.save(); c.shadowColor = G.skin.head; c.shadowBlur = 18; }
        c.beginPath(); c.arc(sx(p.x), sy(p.y), r, 0, 7); c.fill();
        if (i === 0) c.restore();
      }
      const hxp = sx(G.hx), hyp = sy(G.hy);
      c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(hxp - L * 0.06, hyp - L * 0.07, L * 0.06, 0, 7); c.fill();
      // the count rides above the head
      // the count rides above the head; against a block it moves beside it
      const side = G.grinding ? (G.hx < LANES - 0.8 ? 1 : -1) : 0;
      const tx = hxp + side * L * 0.42, ty = side ? hyp + L * 0.12 : hyp - L * 0.3;
      c.textAlign = side > 0 ? 'left' : side < 0 ? 'right' : 'center'; c.textBaseline = 'alphabetic';
      c.font = `900 ${Math.round(L * (0.3 + G.headPop * 0.08))}px ${FONT}`;
      c.lineWidth = 4; c.strokeStyle = 'rgba(10,11,30,.85)'; c.lineJoin = 'round';
      c.strokeText(G.len, tx, ty);
      c.fillStyle = '#fff'; c.fillText(G.len, tx, ty);
    }

    // particles and floating numbers
    for (const p of G.parts) {
      const k = 1 - p.age / p.life;
      c.globalAlpha = clamp(k * 1.3, 0, 1); c.fillStyle = p.col;
      const s = p.s * L * (0.5 + k * 0.5);
      if (p.sq) c.fillRect(sx(p.x) - s, sy(p.y) - s, s * 2, s * 2);
      else { c.beginPath(); c.arc(sx(p.x), sy(p.y), s, 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
    for (const f of G.floats) {
      const k = 1 - f.age / 800;
      c.globalAlpha = clamp(k * 1.5, 0, 1); c.fillStyle = f.col;
      c.font = `900 ${Math.round(L * (f.big ? 0.4 : 0.28))}px ${FONT}`; c.textAlign = 'center';
      c.fillText(f.text, sx(f.x), sy(f.y));
    }
    c.globalAlpha = 1;
    c.restore();
  };

  G.progress = () => isFinite(G.finish) ? clamp(G.hy / G.finish, 0, 1) : 0;
  G.distance = () => Math.floor(G.hy);
  return G;
}

export const FONT = "'Avenir Next', 'Montserrat', 'Segoe UI', system-ui, -apple-system, sans-serif";

function rrect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
