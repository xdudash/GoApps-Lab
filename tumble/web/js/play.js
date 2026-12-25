// Tumble — the board: hopper, conveyor loop, docks and the jar shelf.
// Everything is drawn in a fixed 390x700 board scaled to the screen.
import { CAP, settle, solve, moves as modelMoves } from './levels.js';
import { COLORS, BELTS, drawMarble, drawJar, drawHand, rr, setSpriteScale } from './art.js';
import * as Snd from './audio.js';

export const VW = 390, VH = 700;
const R = 11;
const LOOP = { x: 18, y: 172, w: 354, h: 222, r: 56 };
const SPEED = 128;                 // belt, board px per second
const CHUTE_T = 0.3;               // seconds from hopper mouth to belt
const S_DROP = 18;                 // where the chute meets the belt
const HOP = { x: 112, y: 14, w: 214, h: 130, cols: 8, rows: 5 };
const SHELF_Y = 430, ROW_H = 74, JW = 46, JH = 70;
const ease = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------------------------------------------------- loop path */
const segs = (() => {
  const { x, y, w, h, r } = LOOP, a = w - 2 * r, b = h - 2 * r, q = Math.PI * r / 2;
  return [
    { t: 'l', len: a, x0: x + r, y0: y, dx: 1, dy: 0 },
    { t: 'a', len: q, cx: x + w - r, cy: y + r, a0: -Math.PI / 2 },
    { t: 'l', len: b, x0: x + w, y0: y + r, dx: 0, dy: 1 },
    { t: 'a', len: q, cx: x + w - r, cy: y + h - r, a0: 0 },
    { t: 'l', len: a, x0: x + w - r, y0: y + h, dx: -1, dy: 0 },
    { t: 'a', len: q, cx: x + r, cy: y + h - r, a0: Math.PI / 2 },
    { t: 'l', len: b, x0: x, y0: y + h - r, dx: 0, dy: -1 },
    { t: 'a', len: q, cx: x + r, cy: y + r, a0: Math.PI }
  ];
})();
const LEN = segs.reduce((a, s) => a + s.len, 0);
function at(s) {
  s = ((s % LEN) + LEN) % LEN;
  for (const g of segs) {
    if (s <= g.len) {
      if (g.t === 'l') return { x: g.x0 + g.dx * s, y: g.y0 + g.dy * s, curve: 0 };
      const a = g.a0 + s / LOOP.r;
      return { x: g.cx + Math.cos(a) * LOOP.r, y: g.cy + Math.sin(a) * LOOP.r, curve: 1, nx: Math.cos(a), ny: Math.sin(a) };
    }
    s -= g.len;
  }
  return { x: LOOP.x + LOOP.r, y: LOOP.y, curve: 0 };
}
const crossed = (prev, cur, mark) => {   // did belt position move across `mark` this frame
  const d = ((cur - prev) % LEN + LEN) % LEN, m = ((mark - prev) % LEN + LEN) % LEN;
  return m > 0 && m <= d;
};

/* ---------------------------------------------------------- particles */
function makeFx() {
  const ps = [];
  return {
    ps,
    burst(x, y, colors, n = 18, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 220) * power;
        ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * power, life: 0.9 + Math.random() * 0.6, t: 0,
          w: 4 + Math.random() * 5, h: 3 + Math.random() * 3, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
          color: colors[i % colors.length], kind: 'conf' });
      }
    },
    sparkle(x, y, color, n = 6) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 90;
        ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.45 + Math.random() * 0.25, t: 0,
          w: 2 + Math.random() * 2.5, color, kind: 'dot' });
      }
    },
    paper(x, y, n = 10) {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 90 + Math.random() * 160;
        ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8 + Math.random() * 0.4, t: 0,
          w: 7 + Math.random() * 6, h: 5 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10,
          color: Math.random() < 0.8 ? '#D9B98C' : '#A0522D', kind: 'conf' });
      }
    },
    ring(x, y, color) { ps.push({ x, y, t: 0, life: 0.45, color, kind: 'ring' }); },
    update(dt) {
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.t += dt;
        if (p.t >= p.life) { ps.splice(i, 1); continue; }
        if (p.kind === 'ring') continue;
        p.vy += 520 * dt; p.vx *= 1 - 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.rot != null) p.rot += p.vr * dt;
      }
    },
    draw(c) {
      for (const p of ps) {
        const k = 1 - p.t / p.life;
        c.globalAlpha = Math.min(1, k * 2);
        if (p.kind === 'ring') {
          c.strokeStyle = p.color; c.lineWidth = 3 * k; c.beginPath(); c.arc(p.x, p.y, 10 + 30 * ease(p.t / p.life), 0, 7); c.stroke();
        } else if (p.kind === 'dot') {
          c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.w * k, 0, 7); c.fill();
        } else {
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color;
          c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
        }
      }
      c.globalAlpha = 1;
    }
  };
}

/* ---------------------------------------------------------- the board */
export function createBoard(canvas, hooks = {}) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
  let L = null, st = null, raf = 0, lastTs = 0, running = false, timeScale = 1;
  const fx = makeFx();
  let opt = { skin: 'glass', belt: 'rubber', marks: false, haptics: true, tutorial: 0 };

  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    scale = Math.min(W / VW, H / VH); ox = (W - VW * scale) / 2; oy = Math.max(0, (H - VH * scale) / 2);
    setSpriteScale(Math.max(1, Math.round(scale * dpr * 1.5) / 1.5));
  }

  const buzz = p => { if (opt.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } };

  function dockLayout() {
    const n = st.docks.length, span = Math.min(272, 64 * (n - 1));
    st.docks.forEach((d, i) => {
      d.tx = VW / 2 - span / 2 + (n > 1 ? i * span / (n - 1) : 0);
      if (d.x == null) d.x = d.tx;
      d.y = 232;
      d.pickS = clamp(d.tx - (LOOP.x + LOOP.r), -10, LOOP.w - 2 * LOOP.r + 10);
      if (d.pickS < 0) d.pickS += LEN;
    });
  }
  const colX = i => VW / 2 + (i - (st.cols.length - 1) / 2) * Math.min(74, 330 / Math.max(1, st.cols.length));
  const hopPos = i => {
    const row = Math.floor(i / HOP.cols), col = i % HOP.cols;
    return { x: HOP.x + 21 + col * 24 + (row % 2) * 3, y: HOP.y + HOP.h - 28 - row * 20.5 + (HOP.cols - 1 - col) * 1.2 };
  };

  function start(level, o) {
    L = level; opt = { ...opt, ...o };
    const docks = [];
    for (let i = 0; i < L.D; i++) docks.push({ jar: null, locked: false });
    if (L.lock) docks.push({ jar: null, locked: true, need: L.lock.need });
    st = {
      t: 0, off: 0, speed: SPEED, p: 0,
      slots: Array.from({ length: L.B }, () => ({ m: null })),
      hop: [], moving: [], docks,
      cols: L.cols.map(col => col.map(j => ({ ci: j.c, wrap: j.wrap, unwrap: j.wrap ? 0 : 1 }))),
      colShift: L.cols.map(() => 0), colShake: L.cols.map(() => 0),
      cleared: 0, sorted: 0, combo: 0, comboT: 0, shake: 0,
      over: false, jamT: 0, winT: 0, outcome: null, hint: null, hintT: 0, idle: 0,
      taps: 0, spare: false, bubble: null, sp: LEN / L.B, sinceRelease: 1, flash: 0, belFull: 0
    };
    st.cols.forEach(col => { if (col[0]) col[0].wrap = false; });
    for (let i = 0; i < Math.min(L.box.length, HOP.cols * HOP.rows); i++) addHop(i);
    dockLayout();
    st.docks.forEach(d => d.x = d.tx);
    fx.ps.length = 0;
    if (opt.tutorial === 1) st.bubble = { text: 'Tap a jar', t: 0 };
    running = true; lastTs = 0;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function addHop(i) {
    const p = hopPos(st.hop.length);
    st.hop.push({ ci: L.box[i], myst: !!L.mystery[i], x: p.x, y: p.y - (st.t > 0 ? 30 : 0), a: st.t > 0 ? 0 : 1, vy: 0 });
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  /* ------------------------------------------------ queries */
  const beltCount = () => st.slots.reduce((a, s) => a + (s.m ? 1 : 0), 0);
  const freeDock = () => st.docks.findIndex(d => !d.jar && !d.locked);
  const busy = () => st.moving.length > 0 || st.docks.some(d => d.jar && d.jar.state !== 'ready') ||
                     st.cols.some(col => col[0] && col[0].unwrap < 1) || st.slots.some(s => s.m && !s.m.landed);
  /** The live board as the timing-free puzzle state the solver understands. */
  function modelState() {
    const belt = new Array(8).fill(0); let beltN = 0;
    st.slots.forEach(s => { if (s.m) { belt[s.m.ci]++; beltN++; } });
    const dc = [], dn = [];
    const nd = L.D + (L.lock ? 1 : 0) + (st.spare ? 1 : 0);
    st.docks.forEach(d => {
      if (d.jar && d.jar.state !== 'leaving') { dc.push(d.jar.ci); dn.push(Math.min(CAP, d.jar.n + d.jar.incoming)); }
      else { dc.push(-1); dn.push(0); }
    });
    // completed-but-closing jars count as cleared space
    for (let i = 0; i < dc.length; i++) if (dn[i] >= CAP) { dc[i] = -1; dn[i] = 0; }
    const tops = L.cols.map((col, i) => col.length - st.cols[i].length);
    const unlocked = !st.docks.some(d => d.locked);
    return { p: st.p, belt, beltN, dc, dn, tops, cleared: st.cleared, unlocked, nd };
  }
  /** Map the live dock list onto the solver: the locked dock is last there. */
  function solverLevel() {
    const locked = st.docks.some(d => d.locked);
    return { ...L, D: st.docks.length - (locked ? 1 : 0), lock: locked ? L.lock : null };
  }
  function suggest() {
    const SL = solverLevel();
    const ms = modelState();
    // reorder docks so the locked one is last, as in the model
    const order = st.docks.map((d, i) => i).sort((a, b) => (st.docks[a].locked ? 1 : 0) - (st.docks[b].locked ? 1 : 0));
    const s = { ...ms, dc: order.map(i => ms.dc[i]), dn: order.map(i => ms.dn[i]), unlocked: !SL.lock };
    settle(SL, s);
    const path = solve(SL, s, 4000);
    if (path && path.length) return path[0];
    const opts = modelMoves(SL, s);
    if (!opts.length) return -1;
    // fall back: the front jar whose colour is most common on the belt
    let best = opts[0], bv = -1;
    for (const i of opts) { const ci = st.cols[i][0].ci, v = s.belt[ci]; if (v > bv) { bv = v; best = i; } }
    return best;
  }

  /* ------------------------------------------------ actions */
  function tapColumn(i) {
    if (!st || st.over) return false;
    const col = st.cols[i];
    if (!col || !col.length || col[0].unwrap < 1 || st.colShift[i] > 0.4) return false;
    const d = freeDock();
    if (d < 0) {
      st.colShake[i] = 1; buzz(30); Snd.warn();
      st.docks.forEach(dk => { if (dk.jar) dk.flash = 1; });
      return false;
    }
    const j = col.shift();
    const dock = st.docks[d];
    dock.jar = { ci: j.ci, n: 0, incoming: 0, state: 'arrive', t: 0, fx: colX(i), fy: SHELF_Y, marbles: [], lid: 0, sq: 0 };
    st.colShift[i] = 1;
    if (col[0] && col[0].wrap) { col[0].wrap = false; col[0].unwrap = 0; }
    st.taps++; st.idle = 0; st.hint = null;
    Snd.tock(); buzz(12);
    if (st.bubble && opt.tutorial === 1 && st.taps === 1) st.bubble = { text: 'Matching marbles hop in', t: 0, life: 3.2 };
    return true;
  }
  function addSpare() {
    if (!st || st.spare || st.over) return false;
    st.spare = true;
    st.docks.splice(L.D, 0, { jar: null, locked: false, spareDock: true, pop: 0 });
    dockLayout();
    st.docks.forEach(d => { if (d.x == null) d.x = d.tx; });
    Snd.reveal(); buzz(15);
    return true;
  }
  function showHint() {
    if (!st || st.over) return false;
    const i = suggest();
    if (i < 0) return false;
    st.hint = { col: i, t: 0 };
    return true;
  }
  function onPointer(e) {
    if (!st || st.over) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left - ox) / scale, y = (e.clientY - r.top - oy) / scale;
    Snd.unlock();
    for (let i = 0; i < st.cols.length; i++) {
      if (!st.cols[i].length) continue;
      const cx = colX(i);
      if (Math.abs(x - cx) < 34 && y > SHELF_Y - 14 && y < SHELF_Y + JH + 14) { tapColumn(i); return; }
    }
  }
  canvas.addEventListener('pointerdown', onPointer);

  /* ------------------------------------------------ simulation */
  function update(dt) {
    st.t += dt; st.idle += dt;
    const prevOff = st.off;
    if (st.outcome === 'jam') st.speed = Math.max(0, st.speed - SPEED * 2.5 * dt);
    st.off = (st.off + st.speed * dt) % LEN;
    st.shake = Math.max(0, st.shake - dt * 3);
    st.flash = Math.max(0, st.flash - dt * 2);
    st.comboT -= dt; if (st.comboT <= 0) st.combo = 0;
    for (let i = 0; i < st.colShift.length; i++) {
      st.colShift[i] = Math.max(0, st.colShift[i] - dt * 4.5);
      st.colShake[i] = Math.max(0, st.colShake[i] - dt * 3);
      const f = st.cols[i][0];
      if (f && f.unwrap < 1 && st.colShift[i] <= 0.15) {
        if (f.unwrap === 0) { fx.paper(colX(i), SHELF_Y + 30); Snd.reveal(); }
        f.unwrap = Math.min(1, f.unwrap + dt * 3.5);
      }
    }
    st.docks.forEach(d => {
      d.x += (d.tx - d.x) * Math.min(1, dt * 10);
      d.flash = Math.max(0, (d.flash || 0) - dt * 2.5);
      if (d.pop != null) d.pop = Math.min(1, d.pop + dt * 3);
      if (d.unlockT != null) d.unlockT = Math.min(1, d.unlockT + dt * 2.5);
    });

    // slot positions; picks and releases happen as slots cross fixed marks
    const sRel = ((S_DROP - SPEED * CHUTE_T) % LEN + LEN) % LEN;
    let count = beltCount();
    st.sinceRelease += dt;
    for (let i = 0; i < st.slots.length; i++) {
      const sl = st.slots[i];
      const s0 = (i * st.sp + prevOff) % LEN, s1 = (i * st.sp + st.off) % LEN;
      sl.s = s1;
      const m = sl.m;
      if (m && m.landed) {
        for (const d of st.docks) {
          const j = d.jar;
          if (!j || j.state !== 'ready' || j.ci !== m.ci || j.n + j.incoming >= CAP) continue;
          if (!crossed(s0, s1, d.pickS)) continue;
          // hop off the belt and into the jar
          sl.m = null; count--;
          const p = at(s1);
          const k = j.n + j.incoming; j.incoming++;
          st.moving.push({ kind: 'fly', ci: m.ci, rot: m.rot, x0: p.x, y0: p.y - m.hop, jar: j, slot: k, t: 0, dur: 0.36 });
          break;
        }
      }
      if (!sl.m && st.outcome == null && st.p < L.box.length && count < L.B && st.sinceRelease > 0.12 && crossed(s0, s1, sRel)) {
        const h = st.hop.shift();
        const idx = st.p++;
        if (st.p + st.hop.length < L.box.length && st.hop.length < HOP.cols * HOP.rows) addHop(st.p + st.hop.length);
        const mm = { ci: h.ci, myst: h.myst, landed: false, rot: 0, hop: 0, hv: 0, sway: 0, idx };
        sl.m = mm; count++;
        st.moving.push({ kind: 'chute', m: mm, slot: sl, x0: h.x, y0: h.y, t: 0 });
        st.sinceRelease = 0;
      }
      if (sl.m && sl.m.landed) {
        const mm = sl.m, p = at(s1);
        mm.rot += st.speed * dt / R;
        mm.hv += 1600 * dt; mm.hop -= mm.hv * dt;
        if (mm.hop <= 0) { mm.hop = 0; if (mm.hv > 140) { mm.hv = -mm.hv * 0.42; } else mm.hv = 0; }
        mm.sway += ((p.curve ? 2.2 : 0) - mm.sway) * Math.min(1, dt * 6);
      }
    }
    // hopper settles
    st.hop.forEach((h, i) => {
      const p = hopPos(i);
      h.x += (p.x - h.x) * Math.min(1, dt * 12);
      h.vy += 900 * dt; h.y += h.vy * dt;
      if (h.y > p.y) { h.y = p.y; h.vy = h.vy > 60 ? -h.vy * 0.3 : 0; }
      h.a = Math.min(1, h.a + dt * 4);
    });

    // things in flight
    for (let i = st.moving.length - 1; i >= 0; i--) {
      const mv = st.moving[i];
      if (mv.kind === 'chute') {
        mv.t += dt / CHUTE_T;
        if (mv.t >= 1) {
          const m = mv.m; m.landed = true; m.hop = 4; m.hv = -150;
          if (m.myst) { m.myst = false; fx.sparkle(at(mv.slot.s).x, at(mv.slot.s).y, COLORS[m.ci].base, 8); Snd.reveal(); }
          Snd.plop(); if (Math.random() < 0.5) setTimeout(() => Snd.clack(0.7), 40);
          st.moving.splice(i, 1);
        }
      } else if (mv.kind === 'fly') {
        mv.t += dt / mv.dur; mv.rot += dt * 10;
        if (mv.t >= 1) {
          const j = mv.jar; j.incoming--; j.n++;
          j.marbles.push({ ci: mv.ci, k: mv.slot, t: 0, rot: mv.rot });
          j.sq = 1; st.sorted++;
          Snd.plink(j.n - 1); buzz(8);
          fx.sparkle(mv.tx, mv.ty, COLORS[mv.ci].light, 4);
          if (j.n >= CAP) { j.state = 'closing'; j.t = 0; }
          st.moving.splice(i, 1);
        }
      }
    }

    // docked jars
    st.docks.forEach(d => {
      const j = d.jar; if (!j) return;
      j.sq = Math.max(0, j.sq - dt * 5);
      j.marbles.forEach(m => m.t = Math.min(1, m.t + dt * 4));
      if (j.state === 'arrive') {
        j.t += dt / 0.32;
        if (j.t >= 1) { j.state = 'ready'; j.sq = 0.8; Snd.tap(); }
      } else if (j.state === 'closing') {
        j.t += dt / 0.42;
        j.lid = clamp(j.t / 0.5, 0, 1);
        if (j.t >= 1) {
          j.state = 'leaving'; j.t = 0;
          st.cleared++; st.combo++; st.comboT = 2.2;
          Snd.jarDone(st.combo - 1); buzz([18, 30, 18]);
          fx.burst(d.x, d.y + 30, [COLORS[j.ci].base, COLORS[j.ci].light, '#FFFFFF', '#F4BF2A'], 22);
          fx.ring(d.x, d.y + 30, COLORS[j.ci].light);
          st.shake = Math.min(1, st.shake + 0.35);
          hooks.onJar && hooks.onJar(st.cleared, st.combo);
          // opening the locked dock
          st.docks.forEach(k => { if (k.locked && st.cleared >= k.need) { k.locked = false; k.unlockT = 0; Snd.reveal(); fx.sparkle(k.tx, 260, '#F4BF2A', 14); } });
        }
      } else if (j.state === 'leaving') {
        j.t += dt / 0.5;
        if (j.t >= 1) d.jar = null;
      }
    });

    // end of level checks
    if (!st.outcome) {
      const shelfEmpty = st.cols.every(col => !col.length);
      const empty = shelfEmpty && st.p >= L.box.length && count === 0 && !st.moving.length && st.docks.every(d => !d.jar);
      if (empty) { st.outcome = 'win'; st.winT = 0; Snd.win(); buzz([20, 40, 20, 40, 60]);
        for (let k = 0; k < 5; k++) setTimeout(() => fx.burst(60 + Math.random() * 270, 200 + Math.random() * 200, COLORS.map(x => x.base), 26, 1.2), k * 140);
      } else if (!busy()) {
        const canDrop = st.p < L.box.length && count < L.B;
        const canPick = st.slots.some(sl => sl.m && st.docks.some(d => d.jar && d.jar.state === 'ready' && d.jar.ci === sl.m.ci && d.jar.n + d.jar.incoming < CAP));
        const canTap = freeDock() >= 0 && !shelfEmpty;
        st.belFull = !canDrop && st.p < L.box.length ? st.belFull + dt : 0;
        if (!canDrop && !canPick && !canTap) {
          st.jamT += dt;
          if (st.jamT > 1.1) { st.outcome = 'jam'; st.winT = 0; Snd.jam(); buzz([60, 50, 90]); st.shake = 1; }
        } else st.jamT = 0;
      } else st.jamT = 0;
    } else {
      st.winT += dt;
      if (st.winT > (st.outcome === 'win' ? 1.0 : 1.2) && !st.over) {
        st.over = true;
        const res = { outcome: st.outcome, jars: st.cleared, marbles: st.sorted, ms: Math.round(st.t * 1000) };
        setTimeout(() => hooks.onEnd && hooks.onEnd(res), 0);
      }
    }

    // tutorial and idle hints
    if (opt.tutorial && !st.outcome) {
      const wantHand = opt.tutorial === 1 ? (st.taps < 3 || st.idle > 2.5) : st.idle > 5;
      if (wantHand && !st.hint && !busy() && freeDock() >= 0) { const i = suggest(); if (i >= 0) st.hint = { col: i, t: 0, auto: true }; }
    }
    if (st.hint) { st.hint.t += dt; if (!st.cols[st.hint.col] || !st.cols[st.hint.col].length) st.hint = null; }
    if (st.bubble) { st.bubble.t += dt; if (st.bubble.life && st.bubble.t > st.bubble.life) st.bubble = null; }
    fx.update(dt);
  }

  /* ------------------------------------------------ drawing */
  const belt = () => BELTS.find(b => b.id === opt.belt) || BELTS[0];
  function pathLoop(inset = 0) {
    const { x, y, w, h, r } = LOOP;
    rr(c, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(2, r - inset));
  }
  function drawHopper() {
    const { x, y, w, h } = HOP;
    // toy crate: painted wood with a front lip
    c.fillStyle = 'rgba(70,40,16,.16)'; rr(c, x + 3, y + 6, w, h, 16); c.fill();
    c.fillStyle = '#E9C99E'; rr(c, x, y, w, h, 16); c.fill();
    c.fillStyle = '#F6E3C6'; rr(c, x + 7, y + 7, w - 14, h - 16, 11); c.fill();
    c.strokeStyle = 'rgba(160,110,60,.25)'; c.lineWidth = 1;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + 9, y + 8 + i * 24); c.lineTo(x + w - 9, y + 8 + i * 24); c.stroke(); }
    // chute from the mouth down to the belt
    const ax = x + 12, ay = y + h - 24, bx2 = LOOP.x + LOOP.r + S_DROP - 2, by2 = LOOP.y - 16;
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(70,40,16,.18)'; c.lineWidth = 30; c.beginPath(); c.moveTo(ax + 2, ay + 5); c.quadraticCurveTo(bx2 - 4, ay + 6, bx2 + 2, by2 + 5); c.stroke();
    c.strokeStyle = '#C48A4E'; c.lineWidth = 28; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(bx2 - 6, ay + 2, bx2, by2); c.stroke();
    c.strokeStyle = '#8F5E33'; c.lineWidth = 20; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(bx2 - 6, ay + 2, bx2, by2); c.stroke();
    c.lineCap = 'butt';
    // marbles waiting in the crate
    for (const hm of st.hop) {
      if (hm.y < y + 4) continue;
      c.globalAlpha = hm.a;
      drawMarble(c, hm.x, hm.y, R, hm.myst ? -1 : hm.ci, opt.skin, 0, opt.marks);
    }
    c.globalAlpha = 1;
    // front lip
    c.fillStyle = '#D9AE78'; rr(c, x, y + h - 10, w, 12, 6); c.fill();
    const more = L.box.length - st.p - st.hop.length;
    if (more > 0) {
      c.fillStyle = '#5A3A22'; rr(c, x + w - 58, y + h - 15, 50, 20, 10); c.fill();
      c.fillStyle = '#FFF4E2'; c.font = '800 12px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+' + more + ' more', x + w - 33, y + h - 4.5);
    }
  }
  function drawMeter() {
    // belt capacity: one pip per belt cup, filled when a marble rides in it
    const n = beltCount(), full = n >= L.B && st.p < L.box.length;
    const x = 22, y = 18, w = 74;
    c.fillStyle = full ? '#E8483A' : '#5A3A22';
    rr(c, x, y, w, 24, 12); c.fill();
    c.fillStyle = '#FFF4E2'; c.font = '800 12px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(`BELT ${n}/${L.B}`, x + w / 2, y + 12.5);
    const cols = Math.min(L.B, 7), rows = Math.ceil(L.B / cols), pw = w / cols;
    for (let i = 0; i < L.B; i++) {
      const px = x + (i % cols) * pw + pw / 2, py = y + 36 + Math.floor(i / cols) * 11;
      c.fillStyle = i < n ? (full ? '#E8483A' : '#5A3A22') : 'rgba(90,58,34,.18)';
      c.beginPath(); c.arc(px, py, 3.6, 0, 7); c.fill();
    }
    if (full) {
      const p = 0.5 + 0.5 * Math.sin(st.t * 10);
      c.fillStyle = `rgba(232,72,58,${0.6 + p * 0.4})`;
      c.font = '800 10px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
      c.fillText('BELT FULL', x + w / 2, y + 40 + rows * 11);
    }
    // jars left
    const left = st.cols.reduce((a, col) => a + col.length, 0) + st.docks.filter(d => d.jar && d.jar.state !== 'leaving').length;
    const x2 = VW - 22 - 30;
    c.fillStyle = '#5A3A22'; rr(c, x2 - 8, y, 46, 24, 12); c.fill();
    c.fillStyle = '#FFF4E2'; c.font = '800 12px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
    c.fillText(String(left), x2 + 15, y + 12.5);
    c.fillStyle = '#8A6A44'; c.font = '700 9px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
    c.fillText('JARS', x2 + 15, y + 34);
  }
  function drawBelt() {
    const b = belt();
    c.save();
    // tabletop shadow
    c.fillStyle = 'rgba(70,40,16,.13)'; rr(c, LOOP.x - 14, LOOP.y - 10, LOOP.w + 28, LOOP.h + 34, LOOP.r + 16); c.fill();
    // pulleys at the corners
    const pul = [[LOOP.x + LOOP.r, LOOP.y + LOOP.r], [LOOP.x + LOOP.w - LOOP.r, LOOP.y + LOOP.r],
                 [LOOP.x + LOOP.w - LOOP.r, LOOP.y + LOOP.h - LOOP.r], [LOOP.x + LOOP.r, LOOP.y + LOOP.h - LOOP.r]];
    pul.forEach(([px, py]) => {
      c.fillStyle = b.roller; c.beginPath(); c.arc(px, py, LOOP.r - 4, 0, 7); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 3;
      const a0 = st.off / (LOOP.r - 4);
      for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * (LOOP.r - 12), py + Math.sin(a) * (LOOP.r - 12)); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(px, py, 6, 0, 7); c.fill();
    });
    // the band
    c.lineJoin = 'round';
    pathLoop(); c.strokeStyle = b.edge; c.lineWidth = 36; c.stroke();
    pathLoop(); c.strokeStyle = st.outcome === 'jam' ? mix(b.belt, '#E8483A', 0.25 + 0.2 * Math.sin(st.t * 12)) : b.belt; c.lineWidth = 29; c.stroke();
    // ribs moving with the belt
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 2;
    for (let s = (st.off % 14); s < LEN; s += 14) {
      const p = at(s), q = at(s + 1), nx = -(q.y - p.y), ny = q.x - p.x;
      c.beginPath(); c.moveTo(p.x + nx * 12, p.y + ny * 12); c.lineTo(p.x - nx * 12, p.y - ny * 12); c.stroke();
    }
    // a cup for every marble the belt can carry
    st.slots.forEach(sl => {
      const p = at(sl.s != null ? sl.s : 0);
      c.fillStyle = b.dimple; c.beginPath(); c.ellipse(p.x, p.y, R + 1.5, R + 1, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(p.x, p.y + 0.5, R + 1.5, R + 1, 0, 0.2, Math.PI - 0.2); c.stroke();
    });
    c.restore();
    // drop flaps over each dock: where marbles hop off
    st.docks.forEach(d => {
      if (!d.jar || d.jar.state === 'leaving') return;
      const p = at(d.pickS);
      c.fillStyle = COLORS[d.jar.ci].base; c.globalAlpha = 0.9;
      c.beginPath(); c.moveTo(p.x - 7, p.y + 17); c.lineTo(p.x + 7, p.y + 17); c.lineTo(p.x, p.y + 24); c.closePath(); c.fill();
      c.globalAlpha = 1;
    });
  }
  function drawTray() {
    c.fillStyle = '#F3E2C8'; pathLoop(26); c.fill();
    c.strokeStyle = 'rgba(160,110,60,.22)'; c.lineWidth = 2; pathLoop(26); c.stroke();
  }
  function jarMarblePos(d, k) { return { x: d.x, y: d.y + JH - 17 - k * 19.5 }; }
  function drawDocks() {
    st.docks.forEach((d, i) => {
      const pop = d.pop != null ? ease(d.pop) : 1;
      // pad
      c.fillStyle = d.locked ? 'rgba(90,58,34,.22)' : 'rgba(90,58,34,.12)';
      c.save(); c.translate(d.x, d.y + JH + 6); c.scale(pop, pop);
      c.beginPath(); c.ellipse(0, 0, 27, 8, 0, 0, 7); c.fill(); c.restore();
      if (d.locked || (d.unlockT != null && d.unlockT < 1)) {
        const k = d.locked ? 0 : d.unlockT;
        c.save(); c.globalAlpha = 1 - k; c.translate(d.x, d.y + 36 - k * 30);
        c.strokeStyle = '#8A6A44'; c.lineWidth = 4;
        c.beginPath(); c.arc(0, -8, 9, Math.PI, 0); c.stroke();
        c.fillStyle = '#B98A55'; rr(c, -14, -8, 28, 24, 6); c.fill();
        c.fillStyle = '#FFF4E2'; c.font = '800 13px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(Math.max(0, d.need - st.cleared)), 0, 5);
        c.restore();
        if (d.locked) {
          c.fillStyle = '#8A6A44'; c.font = '700 9px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
          c.textAlign = 'center'; c.fillText('JARS TO OPEN', d.x, d.y + JH + 22);
        }
      } else if (!d.jar) {
        c.strokeStyle = d.spareDock ? 'rgba(46,163,154,.6)' : 'rgba(90,58,34,.25)'; c.setLineDash([5, 5]); c.lineWidth = 2;
        rr(c, d.x - JW / 2, d.y + 10, JW, JH - 10, 12); c.stroke(); c.setLineDash([]);
      }
      const j = d.jar; if (!j) return;
      let x = d.x, y = d.y, alpha = 1, sx = 1, sy = 1;
      if (j.state === 'arrive') {
        const t = easeIO(clamp(j.t, 0, 1));
        x = j.fx + (d.x - j.fx) * t; y = j.fy + (d.y - j.fy) * t - Math.sin(t * Math.PI) * 60;
      } else if (j.state === 'leaving') {
        const t = ease(j.t); y = d.y - t * 90; alpha = 1 - t; sx = sy = 1 - t * 0.4;
      }
      const sq = Math.sin(j.sq * Math.PI) * 0.12;
      sx *= 1 + sq; sy *= 1 - sq;
      if (d.flash) { c.fillStyle = `rgba(232,72,58,${d.flash * 0.35})`; rr(c, d.x - 30, d.y - 2, 60, JH + 10, 14); c.fill(); }
      c.save(); c.translate(x, y + JH); c.scale(sx, sy); c.translate(-x, -(y + JH));
      drawJar(c, x, y, JW, JH, j.ci, { alpha, marks: opt.marks, lid: j.state === 'closing' || j.state === 'leaving' ? j.lid : null,
        inside: () => j.marbles.forEach(m => {
          const p = { x, y: y + JH - 17 - m.k * 19.5 };
          const t = m.t, by = t < 1 ? -Math.abs(Math.cos(t * 7)) * (1 - t) * 10 : 0;
          drawMarble(c, p.x, p.y + by, R - 1, m.ci, opt.skin, m.rot, opt.marks);
        }) });
      c.restore();
    });
  }
  function drawBeltMarbles() {
    st.slots.forEach(sl => {
      const m = sl.m; if (!m || !m.landed) return;
      const p = at(sl.s);
      const ox2 = p.curve ? p.nx * m.sway : 0, oy2 = p.curve ? p.ny * m.sway : 0;
      const squash = m.hop <= 0.5 && Math.abs(m.hv) > 0 ? 0.08 : 0;
      drawMarble(c, p.x + ox2, p.y - m.hop + oy2 - 1, R, m.ci, opt.skin, m.rot, opt.marks, 1 + squash, 1 - squash);
    });
    for (const mv of st.moving) {
      if (mv.kind === 'chute') {
        const t = mv.t, tgt = at(mv.slot.s);
        // roll down the chute, then drop into the cup
        const cx = LOOP.x + LOOP.r + S_DROP - 8, cy = HOP.y + HOP.h - 22;
        const u = Math.min(1, t * 1.25);
        const bx = (1 - u) * (1 - u) * mv.x0 + 2 * (1 - u) * u * cx + u * u * (tgt.x - 2);
        const by = (1 - u) * (1 - u) * mv.y0 + 2 * (1 - u) * u * cy + u * u * (LOOP.y - 16);
        const v = Math.max(0, (t - 0.8) / 0.2);
        const x = bx + (tgt.x - bx) * v, y = by + (tgt.y - by) * v * v;
        drawMarble(c, x, y, R, mv.m.myst ? -1 : mv.m.ci, opt.skin, t * 8, opt.marks);
      } else if (mv.kind === 'fly') {
        const d = st.docks.find(k => k.jar === mv.jar);
        if (!d) continue;
        const tp = jarMarblePos(d, mv.slot);
        mv.tx = tp.x; mv.ty = tp.y;
        const t = mv.t;
        const x = mv.x0 + (tp.x - mv.x0) * t;
        const y = mv.y0 + (tp.y - mv.y0) * t * t - Math.sin(t * Math.PI) * 28;
        drawMarble(c, x, y, R, mv.ci, opt.skin, mv.rot, opt.marks);
      }
    }
  }
  function drawShelf() {
    // a plank under each row of the queue
    for (let row = 0; row < 3; row++) {
      const y = SHELF_Y + JH + row * ROW_H;
      c.fillStyle = row === 0 ? '#C48A4E' : '#D6A472';
      rr(c, 14, y - 2, VW - 28, 10, 5); c.fill();
      c.fillStyle = 'rgba(70,40,16,.12)'; c.fillRect(20, y + 8, VW - 40, 3);
    }
    st.cols.forEach((col, i) => {
      const cx = colX(i) + Math.sin(st.colShake[i] * 30) * st.colShake[i] * 6;
      const shift = ease(st.colShift[i]) * ROW_H;
      for (let k = Math.min(col.length, 3) - 1; k >= 0; k--) {
        const j = col[k];
        const y = SHELF_Y + k * ROW_H + shift;
        const front = k === 0;
        const wrapped = j.wrap || (front && j.unwrap < 1 && j.unwrap < 0.5);
        c.save();
        if (!front) { c.globalAlpha = 0.78; const k2 = 0.86; c.translate(cx, y + JH); c.scale(k2, k2); c.translate(-cx, -(y + JH)); }
        else { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(cx, y + JH + 1, 30, 7, 0, 0, 7); c.fill(); }
        if (front && j.unwrap < 1) { const s = 1 + Math.sin(j.unwrap * Math.PI) * 0.1; c.translate(cx, y + JH); c.scale(s, s); c.translate(-cx, -(y + JH)); }
        drawJar(c, cx, y, JW, JH, j.ci, { wrapped, marks: opt.marks, lid: 1 });
        c.restore();
      }
      if (col.length > 3) {
        const y = SHELF_Y + 3 * ROW_H + 2;
        c.fillStyle = '#5A3A22'; rr(c, cx - 18, y - 2, 36, 18, 9); c.fill();
        c.fillStyle = '#FFF4E2'; c.font = '800 11px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+' + (col.length - 3), cx, y + 7);
      }
    });
  }
  function drawBubble() {
    const b = st.bubble; if (!b) return;
    const a = Math.min(1, b.t * 4) * (b.life ? Math.min(1, (b.life - b.t) * 3) : 1);
    let x = VW / 2, y = 346;
    c.save(); c.globalAlpha = a;
    c.font = '800 15px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
    const w = c.measureText(b.text).width + 28;
    c.fillStyle = '#5A3A22'; rr(c, x - w / 2, y - 16, w, 32, 16); c.fill();
    c.beginPath(); c.moveTo(x - 7, y + 15); c.lineTo(x + 7, y + 15); c.lineTo(x, y + 22); c.fill();
    c.fillStyle = '#FFF4E2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, x, y + 1);
    c.restore();
  }

  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const sh = st.shake * st.shake * 6;
    c.translate(ox + (Math.random() - 0.5) * sh, oy + (Math.random() - 0.5) * sh);
    c.scale(scale, scale);
    drawBelt();
    drawTray();
    drawDocks();
    drawHopper();
    drawBeltMarbles();
    drawShelf();
    drawMeter();
    fx.draw(c);
    if (st.hint && !st.outcome) {
      const i = st.hint.col;
      if (st.cols[i] && st.cols[i].length) drawHand(c, colX(i) + 6, SHELF_Y + 34, st.hint.t);
    }
    drawBubble();
  }

  function frame(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const steps = timeScale > 1 ? Math.ceil(timeScale) : 1;
    for (let k = 0; k < steps && running; k++) { update(dt * timeScale / steps); if (st.over) break; }
    draw();
    raf = requestAnimationFrame(frame);
  }

  return {
    resize, start, stop, tapColumn, addSpare, showHint, suggest,
    /** After a jam: open a spare dock and let the belt run again. */
    rescue() {
      if (!st || st.spare) return false;
      st.outcome = null; st.over = false; st.jamT = 0; st.winT = 0; st.speed = SPEED;
      addSpare(); this.resume(); return true;
    },
    get state() { return st; }, get level() { return L; },
    /** Test hook: run the simulation faster (headless bots only). */
    setTimeScale(k) { timeScale = k; },
    /** Screen point of a column's front jar, for tapping it like a player. */
    colPoint(i) {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ox + colX(i) * scale, y: r.top + oy + (SHELF_Y + JH / 2) * scale };
    },
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() { if (st && !st.over) { running = true; lastTs = 0; raf = requestAnimationFrame(frame); } },
    info() {
      if (!st) return null;
      return { outcome: st.outcome, over: st.over, belt: beltCount(), B: L.B, free: freeDock(), busy: busy(),
               cols: st.cols.map(col => col.length), cleared: st.cleared, spare: st.spare };
    }
  };
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}
