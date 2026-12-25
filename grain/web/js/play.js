// Grain — the board: the sand picture, the bucket loop and the supply dunes.
// Drawn in a fixed 390x700 board scaled to the screen.
import { makeSand, stepSand, drain, bottomCounts, FRAME, LOOP, SPEED, BUCKET_W, PER_TICK, LEN, at, colsUnder, nearestFree, SANDS } from './sand.js';
import { FRAMES, drawBucket, drawHand, rr, hexRgb, FONT } from './art.js';
import { mulberry32 } from './rng.js';
import * as Snd from './audio.js';

export const VW = 390, VH = 700;
const SUP_Y = 568, ROW_H = 50, BW = BUCKET_W, BH = 40;
const TICK = 1 / 60;
const ease = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createBoard(canvas, hooks = {}) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
  let L = null, st = null, raf = 0, lastTs = 0, running = false, timeScale = 1;
  let opt = { skin: 'clay', frame: 'drift', haptics: true, tutorial: 0 };
  const sandCv = document.createElement('canvas'), sc = sandCv.getContext('2d');
  let img = null, rgb = [];

  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    scale = Math.min(W / VW, H / VH); ox = (W - VW * scale) / 2; oy = Math.max(0, (H - VH * scale) / 2);
  }
  const buzz = p => { if (opt.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } };
  const colX = i => VW / 2 + (i - (st.cols.length - 1) / 2) * Math.min(80, 340 / Math.max(1, st.cols.length));

  function start(level, o) {
    L = level; opt = { ...opt, ...o };
    const rnd = mulberry32(L.seed);
    const S = makeSand(L.pic, L.G, rnd);
    sandCv.width = S.w; sandCv.height = S.h; img = sc.createImageData(S.w, S.h);
    rgb = S.keys.map(k => hexRgb(SANDS[k].hex));
    st = {
      S, rnd: mulberry32(L.seed ^ 0x51ed), t: 0, acc: 0, off: 0,
      K: L.K, sp: LEN / L.K, slots: Array.from({ length: L.K }, () => ({ b: null })),
      cols: L.cols.map(col => col.map(b => ({ ...b, key: S.keys[b.c], uncover: b.hidden ? 0 : 1 }))),
      colShift: L.cols.map(() => 0), colShake: L.cols.map(() => 0),
      leaving: [], parts: [], fx: [], filled: 0, poured: 0, combo: 0, comboT: 0,
      lastCollect: 0, outcome: null, endT: 0, over: false, spare: false, taps: 0, idle: 0,
      hint: null, bubble: opt.tutorial === 1 ? { text: 'Tap a bucket', t: 0 } : null, shake: 0, total: S.left
    };
    st.cols.forEach(col => { if (col[0]) { col[0].hidden = false; col[0].uncover = 1; } });
    running = true; lastTs = 0;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  /* ------------------------------------------------ queries */
  const slotS = i => (i * st.sp + st.off) % LEN;
  const freeCount = () => st.slots.filter(s => !s.b).length;
  const loading = () => st.slots.some(s => s.b && s.b.state === 'load');
  const busy = () => loading() || st.cols.some(col => col[0] && col[0].uncover < 1);
  /** Best front bucket, and whether its colour is at the bottom right now. */
  function advice() {
    const i = suggest();
    if (i < 0) return { col: -1, useful: false };
    const b = st.cols[i][0], bc = bottomCounts(st.S);
    // keep the last free spot for a colour that is clearly showing
    const need = freeCount() === 1 ? 4 : 1;
    return { col: i, useful: bc[b.c] >= need || (b.twin && st.cols[i][1] && bc[st.cols[i][1].c] >= need) };
  }
  function suggest() {
    if (!st) return -1;
    const bc = bottomCounts(st.S), on = new Array(st.S.keys.length).fill(0);
    st.slots.forEach(s => { if (s.b) on[s.b.c] += s.b.cap - s.b.fill; });
    let best = -1, bv = -1e9;
    const free = freeCount();
    st.cols.forEach((col, i) => {
      const b = col[0]; if (!b) return;
      if (b.twin && free < 2) return;
      const v = bc[b.c] * 4 - on[b.c] * 0.25 + (b.twin && col[1] ? bc[col[1].c] * 2 : 0);
      if (v > bv) { bv = v; best = i; }
    });
    return best;
  }

  /* ------------------------------------------------ actions */
  function tapColumn(i) {
    if (!st || st.outcome) return false;
    const col = st.cols[i];
    if (!col || !col.length || col[0].uncover < 1 || st.colShift[i] > 0.4) return false;
    const need = col[0].twin && col[1] ? 2 : 1;
    if (freeCount() < need) {
      st.colShake[i] = 1; buzz(30); Snd.warn();
      st.flashBelt = 1;
      return false;
    }
    for (let k = 0; k < need; k++) {
      const item = col.shift();
      const si = nearestFree(st.slots, st.off, st.sp);
      const p = at(slotS(si));
      st.slots[si].b = { c: item.c, key: item.key, cap: item.cap, fill: 0, state: 'load', t: 0,
        fx: colX(i), fy: SUP_Y + k * ROW_H, x: p.x, y: p.y, sq: 0, delay: k * 0.08 };
    }
    st.colShift[i] = need;
    if (col[0] && col[0].hidden) { col[0].hidden = false; col[0].uncover = 0; }
    st.taps++; st.idle = 0; st.hint = null;
    Snd.load(); buzz(12);
    if (st.bubble && opt.tutorial === 1 && st.taps === 1) st.bubble = { text: 'Matching sand pours in', t: 0, life: 3.4 };
    return true;
  }
  function addSpare() {
    if (!st || st.spare) return false;
    st.spare = true;
    const old = st.slots, K = old.length + 1;
    const slots = Array.from({ length: K }, () => ({ b: null }));
    // keep every bucket where it is on the belt: re-seat it in the slot nearest its position
    const sp = LEN / K;
    old.forEach((sl, i) => {
      if (!sl.b) return;
      const s = (i * st.sp + st.off) % LEN;
      let best = -1, bd = 1e9;
      slots.forEach((ns, j) => { if (ns.b) return; const d = Math.abs((((j * sp + st.off) % LEN) - s + LEN * 1.5) % LEN - LEN / 2); if (d < bd) { bd = d; best = j; } });
      slots[best].b = sl.b;
    });
    st.slots = slots; st.sp = sp; st.K = K;
    Snd.uncover(); buzz(15);
    return true;
  }
  function onPointer(e) {
    if (!st || st.outcome) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left - ox) / scale, y = (e.clientY - r.top - oy) / scale;
    Snd.unlock();
    for (let i = 0; i < st.cols.length; i++) {
      if (!st.cols[i].length) continue;
      if (Math.abs(x - colX(i)) < 36 && y > SUP_Y - BH - 18 && y < SUP_Y + 14) { tapColumn(i); return; }
    }
  }
  canvas.addEventListener('pointerdown', onPointer);

  /* ------------------------------------------------ simulation */
  function tick() {
    const S = st.S;
    st.off = (st.off + (st.outcome === 'jam' ? 0 : SPEED * TICK)) % LEN;
    let poured = 0;
    st.slots.forEach((sl, i) => {
      const b = sl.b; if (!b || b.state !== 'ride') return;
      const span = colsUnder(S, slotS(i));
      if (!span) return;
      const got = drain(S, span[0], span[1], b.c, Math.min(PER_TICK, b.cap - b.fill), st.rnd);
      if (!got.length) return;
      b.fill += got.length; poured += got.length; st.lastCollect = st.t;
      const gs = FRAME.w / S.w;
      got.forEach(x => st.parts.push({ x: FRAME.x + (x + 0.5) * gs, y: FRAME.y + FRAME.h - gs / 2, vy: 30, b, ci: b.c, s: gs }));
      if (b.fill >= b.cap) {
        sl.b = null; b.state = 'leave'; b.t = 0; b.lx = b.x; b.ly = b.y;
        st.leaving.push(b); st.filled++; st.combo++; st.comboT = 2.5;
        Snd.full(st.combo - 1); buzz([16, 30, 16]);
        burst(b.x, b.y - BH, SANDS[b.key].hex);
        st.shake = Math.min(1, st.shake + 0.25);
        hooks.onBucket && hooks.onBucket(st.filled);
      }
    });
    if (poured) { st.poured += poured; Snd.hiss(poured); }
    stepSand(S, st.rnd);
  }
  function burst(x, y, col) {
    for (let k = 0; k < 18; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 60 + Math.random() * 160;
      st.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.7 + Math.random() * 0.5, col, s: 2 + Math.random() * 2.5 });
    }
    st.fx.push({ ring: true, x, y: y + 10, t: 0, life: 0.5, col });
  }

  function update(dt) {
    st.t += dt; st.idle += dt;
    st.acc += dt;
    let n = 0;
    while (st.acc >= TICK && n < 8) { tick(); st.acc -= TICK; n++; }
    if (n >= 8) st.acc = 0;
    st.shake = Math.max(0, st.shake - dt * 3);
    st.flashBelt = Math.max(0, (st.flashBelt || 0) - dt * 2.5);
    st.comboT -= dt; if (st.comboT <= 0) st.combo = 0;
    for (let i = 0; i < st.cols.length; i++) {
      st.colShift[i] = Math.max(0, st.colShift[i] - dt * 4.5);
      st.colShake[i] = Math.max(0, st.colShake[i] - dt * 3);
      const f = st.cols[i][0];
      if (f && f.uncover < 1 && st.colShift[i] <= 0.15) {
        if (f.uncover === 0) Snd.uncover();
        f.uncover = Math.min(1, f.uncover + dt * 3);
      }
    }
    // buckets follow their slots
    st.slots.forEach((sl, i) => {
      const b = sl.b; if (!b) return;
      const p = at(slotS(i));
      if (b.state === 'load') {
        b.t += dt / 0.45;
        if (b.t >= 1 + b.delay) { b.state = 'ride'; b.sq = 1; Snd.tap(); }
      }
      if (b.state === 'ride') { b.x += (p.x - b.x) * Math.min(1, dt * 14); b.y += (p.y - b.y) * Math.min(1, dt * 14); }
      else { b.x = p.x; b.y = p.y; }
      b.sq = Math.max(0, b.sq - dt * 4);
    });
    st.leaving.forEach(b => b.t += dt / 0.7);
    st.leaving = st.leaving.filter(b => b.t < 1);
    // falling grains
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i];
      p.vy += 900 * dt; p.y += p.vy * dt;
      p.x += ((p.b.x) - p.x) * Math.min(1, dt * 6) * 0.5;
      if (p.y > p.b.y - BH + 6 || p.b.state === 'leave' && p.y > p.b.ly - BH) st.parts.splice(i, 1);
    }
    for (let i = st.fx.length - 1; i >= 0; i--) {
      const f = st.fx[i]; f.t += dt;
      if (f.t >= f.life) { st.fx.splice(i, 1); continue; }
      if (!f.ring) { f.vy += 420 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    }

    // outcome
    if (!st.outcome) {
      const S = st.S;
      const onBelt = st.slots.some(s => s.b);
      if (S.left === 0 && !onBelt && !st.parts.length) {
        st.outcome = 'win'; st.endT = 0; Snd.win(); buzz([20, 40, 20, 40, 60]);
        for (let k = 0; k < 6; k++) setTimeout(() => st && burst(60 + Math.random() * 270, 120 + Math.random() * 200, SANDS[S.keys[k % S.keys.length]].hex), k * 150);
      } else if (freeCount() === 0 && !busy() && S.moving === 0 && !st.parts.length && st.t - st.lastCollect > LEN / SPEED * 1.1) {
        st.outcome = 'jam'; st.endT = 0; Snd.jam(); buzz([60, 50, 90]); st.shake = 0.8;
      }
    } else {
      st.endT += dt;
      if (!st.over && st.endT > (st.outcome === 'win' ? 1.2 : 1.0)) {
        st.over = true;
        const res = { outcome: st.outcome, buckets: st.filled, grains: st.poured, ms: Math.round(st.t * 1000) };
        setTimeout(() => hooks.onEnd && hooks.onEnd(res), 0);
      }
    }
    // hints
    if (opt.tutorial && !st.outcome) {
      const want = opt.tutorial === 1 ? (st.taps < 3 || st.idle > 3) : st.idle > 6;
      if (want && !st.hint && !busy() && freeCount() > 0) { const i = suggest(); if (i >= 0) st.hint = { col: i, t: 0 }; }
    }
    if (st.hint) { st.hint.t += dt; if (!st.cols[st.hint.col] || !st.cols[st.hint.col].length) st.hint = null; }
    if (st.bubble) { st.bubble.t += dt; if (st.bubble.life && st.bubble.t > st.bubble.life) st.bubble = null; }
  }

  /* ------------------------------------------------ drawing */
  const frameSkin = () => FRAMES.find(f => f.id === opt.frame) || FRAMES[0];
  function drawFrame() {
    const f = frameSkin(), { x, y, w, h } = FRAME, b = 9;
    c.fillStyle = 'rgba(74,59,69,.14)'; rr(c, x - b + 4, y - b + 8, w + b * 2, h + b * 2 + 6, 14); c.fill();
    c.fillStyle = f.b; rr(c, x - b, y - b, w + b * 2, h + b * 2 + 6, 13); c.fill();
    c.fillStyle = f.a; rr(c, x - b, y - b, w + b * 2, h + b * 2, 13); c.fill();
    c.strokeStyle = f.line; c.globalAlpha = 0.35; c.lineWidth = 1;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x - b + 8, y - b + 3 + k * 1.6); c.lineTo(x + w + b - 8, y - b + 3 + k * 1.6); c.stroke(); }
    c.globalAlpha = 1;
    // backing
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#F4EADB'); g.addColorStop(1, '#EADBC6');
    c.fillStyle = g; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(158,132,102,.12)'; c.lineWidth = 1;
    for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(x, y + k * h / 6); c.lineTo(x + w, y + k * h / 6); c.stroke(); }
  }
  function drawSand() {
    const S = st.S, d = img.data, { cells, shade } = S;
    for (let i = 0, j = 0; i < cells.length; i++, j += 4) {
      const v = cells[i];
      if (!v) { d[j + 3] = 0; continue; }
      const col = rgb[v - 1], k = 0.9 + shade[i] * 0.00055;
      d[j] = Math.min(255, col[0] * k); d[j + 1] = Math.min(255, col[1] * k); d[j + 2] = Math.min(255, col[2] * k); d[j + 3] = 255;
    }
    sc.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false;
    c.drawImage(sandCv, FRAME.x, FRAME.y, FRAME.w, FRAME.h);
    c.imageSmoothingEnabled = true;
    // soft glass sheen
    const g = c.createLinearGradient(FRAME.x, FRAME.y, FRAME.x + FRAME.w, FRAME.y + FRAME.h);
    g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.06)');
    c.fillStyle = g; c.fillRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);
    // grate
    const f = frameSkin();
    c.fillStyle = f.b; c.fillRect(FRAME.x - 9, FRAME.y + FRAME.h, FRAME.w + 18, 6);
    c.fillStyle = 'rgba(74,59,69,.35)';
    for (let x = FRAME.x + 4; x < FRAME.x + FRAME.w; x += 10) c.fillRect(x, FRAME.y + FRAME.h + 1.5, 6, 3);
  }
  function drawLoop() {
    // track
    const { x, y, w, h, r } = LOOP;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(74,59,69,.10)'; c.lineWidth = 20; rr(c, x, y + 4, w, h, r); c.stroke();
    c.strokeStyle = st.flashBelt ? `rgba(201,105,78,${0.5 + st.flashBelt * 0.5})` : st.outcome === 'jam' ? '#C9694E' : '#CDBBA6'; c.lineWidth = 14; rr(c, x, y, w, h, r); c.stroke();
    c.strokeStyle = '#E9DCCB'; c.lineWidth = 8; rr(c, x, y, w, h, r); c.stroke();
    c.save(); c.setLineDash([3, 11]); c.lineDashOffset = -st.off; c.strokeStyle = '#B9A58F'; c.lineWidth = 3; rr(c, x, y, w, h, r); c.stroke(); c.restore();
    // a plate for every bucket the belt can carry
    st.slots.forEach((sl, i) => {
      const p = at(slotS(i));
      c.fillStyle = sl.b ? '#B9A58F' : '#F7EFE4'; c.strokeStyle = '#B9A58F'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(p.x, p.y, 17, 6, 0, 0, 7); c.fill(); c.stroke();
    });
  }
  function drawInfo() {
    const free = freeCount(), pct = Math.ceil(st.S.left / st.total * 100);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#7A6670'; c.font = FONT(13);
    const cy = LOOP.y + LOOP.h / 2;
    c.fillText(`${free} of ${st.K} spots free`, VW / 2, cy - 10);
    c.fillStyle = '#9E8A8F'; c.font = '500 11px system-ui, -apple-system, "DM Sans", sans-serif';
    c.fillText(`${pct}% of the sand left`, VW / 2, cy + 9);
    // progress line
    const w = 120; c.fillStyle = '#E6D9C8'; rr(c, VW / 2 - w / 2, cy + 20, w, 4, 2); c.fill();
    c.fillStyle = '#C9694E'; rr(c, VW / 2 - w / 2, cy + 20, w * (1 - st.S.left / st.total), 4, 2); c.fill();
  }
  function drawBuckets() {
    st.slots.forEach(sl => {
      const b = sl.b; if (!b) return;
      let x = b.x, y = b.y, s = 1;
      if (b.state === 'load') {
        const t = easeIO(clamp((b.t - b.delay) / 1, 0, 1));
        x = b.fx + (b.x - b.fx) * t; y = b.fy + (b.y - b.fy) * t - Math.sin(t * Math.PI) * 50;
      }
      const sq = Math.sin(b.sq * Math.PI) * 0.12;
      c.save(); c.translate(x, y); c.scale(1 + sq, 1 - sq); c.translate(-x, -y);
      drawBucket(c, x, y - 2, BW, BH, b.key, { left: b.cap - b.fill, fill: b.fill / b.cap, skin: opt.skin });
      c.restore();
    });
    st.leaving.forEach(b => {
      const t = ease(b.t);
      drawBucket(c, b.lx, b.ly - 2 - t * 70, BW, BH, b.key, { fill: 1, skin: opt.skin, alpha: 1 - t });
    });
    // grains in the air
    st.parts.forEach(p => { c.fillStyle = SANDS[p.b.key].hex; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); });
  }
  function drawSupply() {
    // soft dune terraces
    for (let row = 0; row < 3; row++) {
      const y = SUP_Y + row * ROW_H + 2;
      c.fillStyle = row === 0 ? '#E8D3B8' : '#EEDDC6';
      c.beginPath(); c.moveTo(10, y + 6); c.quadraticCurveTo(VW / 2, y - 8, VW - 10, y + 6); c.lineTo(VW - 10, y + 10); c.quadraticCurveTo(VW / 2, y - 2, 10, y + 10); c.fill();
    }
    st.cols.forEach((col, i) => {
      const cx = colX(i) + Math.sin(st.colShake[i] * 30) * st.colShake[i] * 6;
      const shift = ease(Math.min(1, st.colShift[i])) * ROW_H * Math.max(1, Math.round(st.colShift[i] + 0.49));
      for (let k = Math.min(col.length, 3) - 1; k >= 0; k--) {
        const b = col[k];
        const y = SUP_Y + k * ROW_H + (st.colShift[i] > 0 ? ROW_H * st.colShift[i] : 0) * 1;
        const front = k === 0;
        c.save();
        if (!front) { c.globalAlpha = 0.8; c.translate(cx, y); c.scale(0.88, 0.88); c.translate(-cx, -y); }
        if (front && b.uncover < 1) { const s = 1 + Math.sin(b.uncover * Math.PI) * 0.1; c.translate(cx, y); c.scale(s, s); c.translate(-cx, -y); }
        if (b.twin && col[k + 1] && k < 2) {
          c.strokeStyle = '#A0835F'; c.lineWidth = 2.5; c.setLineDash([4, 3]);
          c.beginPath(); c.moveTo(cx + BW * 0.36, y - BH * 0.5); c.quadraticCurveTo(cx + BW * 0.7, y + ROW_H * 0.3, cx + BW * 0.36, y + ROW_H - BH * 0.5); c.stroke(); c.setLineDash([]);
          c.fillStyle = '#A0835F'; c.beginPath(); c.arc(cx + BW * 0.55, y + ROW_H * 0.15, 3.5, 0, 7); c.fill();
        }
        drawBucket(c, cx, y, BW, BH, b.key, { left: b.cap, skin: opt.skin, hidden: b.hidden || (front && b.uncover < 0.5), small: !front });
        c.restore();
      }
      if (col.length > 3) {
        const y = SUP_Y + 3 * ROW_H - 26;
        c.fillStyle = '#4A3B45'; rr(c, cx - 17, y, 34, 17, 8.5); c.fill();
        c.fillStyle = '#FBF4EA'; c.font = '700 11px system-ui, -apple-system, "DM Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('+' + (col.length - 3), cx, y + 8.5);
      }
    });
  }
  function drawFx() {
    st.fx.forEach(f => {
      const k = 1 - f.t / f.life; c.globalAlpha = Math.min(1, k * 2);
      if (f.ring) { c.strokeStyle = f.col; c.lineWidth = 3 * k; c.beginPath(); c.arc(f.x, f.y, 8 + 34 * ease(f.t / f.life), 0, 7); c.stroke(); }
      else { c.fillStyle = f.col; c.fillRect(f.x - f.s / 2, f.y - f.s / 2, f.s, f.s); }
    });
    c.globalAlpha = 1;
  }
  function drawBubble() {
    const b = st.bubble; if (!b) return;
    const a = Math.min(1, b.t * 4) * (b.life ? Math.min(1, (b.life - b.t) * 3) : 1);
    const x = VW / 2, y = SUP_Y - BH - 34;
    c.save(); c.globalAlpha = a; c.font = FONT(16);
    const w = c.measureText(b.text).width + 30;
    c.fillStyle = '#4A3B45'; rr(c, x - w / 2, y - 16, w, 32, 16); c.fill();
    c.beginPath(); c.moveTo(x - 7, y + 15); c.lineTo(x + 7, y + 15); c.lineTo(x, y + 22); c.fill();
    c.fillStyle = '#FBF4EA'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, x, y + 1);
    c.restore();
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const sh = st.shake * st.shake * 5;
    c.translate(ox + (Math.random() - 0.5) * sh, oy + (Math.random() - 0.5) * sh);
    c.scale(scale, scale);
    drawFrame(); drawSand(); drawLoop();
    if (!st.bubble || st.bubble.life) drawInfo();
    drawBuckets(); drawSupply(); drawFx();
    if (st.hint && !st.outcome && st.cols[st.hint.col] && st.cols[st.hint.col].length) drawHand(c, colX(st.hint.col) + 6, SUP_Y - 16, st.hint.t);
    drawBubble();
  }
  function frame(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const steps = timeScale > 1 ? Math.ceil(timeScale) : 1;
    for (let k = 0; k < steps; k++) { update(dt * timeScale / steps); if (st.over) break; }
    draw();
    raf = requestAnimationFrame(frame);
  }

  return {
    resize, start, stop, tapColumn, addSpare, suggest, advice,
    showHint() { const i = suggest(); if (i < 0) return false; st.hint = { col: i, t: 0 }; return true; },
    rescue() {
      if (!st || st.spare) return false;
      st.outcome = null; st.over = false; st.endT = 0; st.lastCollect = st.t;
      addSpare(); this.resume(); return true;
    },
    setTimeScale(k) { timeScale = k; },
    colPoint(i) { const r = canvas.getBoundingClientRect(); return { x: r.left + ox + colX(i) * scale, y: r.top + oy + (SUP_Y - BH / 2) * scale }; },
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() { if (st && !st.over) { running = true; lastTs = 0; raf = requestAnimationFrame(frame); } },
    get level() { return L; }, get state() { return st; },
    info() {
      if (!st) return null;
      return { outcome: st.outcome, over: st.over, free: freeCount(), K: st.K, busy: busy(), left: st.S.left,
               cols: st.cols.map(c => c.length), spare: st.spare, filled: st.filled };
    }
  };
}
