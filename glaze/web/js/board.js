// Glaze — one board in play: the slide, the glaze, the bead, the mosaic.
// Everything here is drawn into one canvas by the app's frame loop.
import { WALL, PIN, DIRS, slide, solve } from './levels.js';
import { tileColor, mosaicFor, mosaicColor } from './skins.js';
import * as Snd from './audio.js';

const easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Rounded rectangle with a radius per corner (tl, tr, br, bl). */
function rr(c, x, y, w, h, r) {
  const [a, b, d, e] = Array.isArray(r) ? r : [r, r, r, r];
  c.beginPath();
  c.moveTo(x + a, y);
  c.lineTo(x + w - b, y); b ? c.quadraticCurveTo(x + w, y, x + w, y + b) : c.lineTo(x + w, y);
  c.lineTo(x + w, y + h - d); d ? c.quadraticCurveTo(x + w, y + h, x + w - d, y + h) : c.lineTo(x + w, y + h);
  c.lineTo(x + e, y + h); e ? c.quadraticCurveTo(x, y + h, x, y + h - e) : c.lineTo(x, y + h);
  c.lineTo(x, y + a); a ? c.quadraticCurveTo(x, y, x + a, y) : c.lineTo(x, y);
  c.closePath();
}

const SILENT = new Proxy({}, { get: () => () => {} });

export function createPlay(board, { skin, room, haptics, onWin, onMove, quiet = false }) {
  const S = quiet ? SILENT : Snd;
  const N = board.w * board.h;
  const floorTotal = [...board.cells].filter(c => c !== WALL).length;
  const glazedAt = new Float64Array(N);     // time a tile was glazed; 0 = bare
  const revealAt = new Float64Array(N);     // time a tile turns to mosaic
  const mosaic = mosaicFor(board.pattern || 1);
  // walls drawn only where they touch floor, so the board has its own outline
  const showWall = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (board.cells[i] !== WALL) continue;
    const x = i % board.w, y = (i / board.w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= board.w || ny >= board.h) continue;
      if (board.cells[ny * board.w + nx] !== WALL) showWall[i] = 1;
    }
  }
  // speckles of the unglazed clay: fixed per tile
  const speck = Array.from({ length: N }, (_, i) => {
    let h = (i * 2654435761) >>> 0; const out = [];
    for (let k = 0; k < 3; k++) { h = (h * 1103515245 + 12345) >>> 0; out.push([(h % 97) / 97, ((h >> 8) % 89) / 89]); }
    return out;
  });

  const P = {
    board, skin, room, now: 0, moves: 0, pos: board.start, glazedCount: 0,
    sliding: null, queued: null, history: [], won: false, wonAt: 0, parts: [],
    shake: 0, wiggle: 0, squash: 0, squashDir: 0, lastInput: 0, hint: null, ghost: false,
    lay: { T: 0, ox: 0, oy: 0, depth: 0 }, w: 0, h: 0, startedAt: 0
  };

  function glazeCell(i, t) {
    if (glazedAt[i]) return false;
    glazedAt[i] = t; P.glazedCount++;
    return true;
  }
  glazeCell(board.start, 1);

  P.layout = (w, h, dpr = 1) => {
    P.w = w; P.h = h; P.dpr = dpr; under = null;
    const pad = 14;
    const T = Math.floor(Math.min((w - pad * 2) / board.w, (h - pad * 2 - 8) / board.h, 58));
    P.lay = { T, depth: Math.max(4, Math.round(T * 0.17)),
              ox: Math.round((w - T * board.w) / 2), oy: Math.round((h - T * board.h) / 2 + T * 0.08) };
  };
  const cx = i => P.lay.ox + (i % board.w + 0.5) * P.lay.T;
  const cy = i => P.lay.oy + (((i / board.w) | 0) + 0.5) * P.lay.T;

  P.glazedCells = () => { const o = []; for (let i = 0; i < N; i++) if (glazedAt[i]) o.push(i); return o; };

  /** One swipe. Buffered if the bead is still moving. */
  P.swipe = d => {
    if (P.won) return false;
    P.lastInput = P.now; P.hint = null;
    if (P.sliding) { P.queued = d; return true; }
    const path = slide(board, P.pos, d);
    if (path.length < 2) {
      P.wiggle = 1; P.squashDir = d; S.nope();
      return false;
    }
    P.history.push({ pos: P.pos, glazed: P.glazedCells() });
    P.moves++;
    const len = path.length - 1;
    const dur = Math.min(420, 70 + 36 * len);
    P.sliding = { path, d, t0: P.now, dur, newCount: 0 };
    S.swish(dur);
    if (onMove) onMove(P);
    return true;
  };

  P.undo = () => {
    if (P.sliding || P.won || !P.history.length) return false;
    const h = P.history.pop();
    const keep = new Set(h.glazed);
    for (let i = 0; i < N; i++) if (glazedAt[i] && !keep.has(i)) { glazedAt[i] = 0; P.glazedCount--; }
    P.pos = h.pos; P.squash = 0.6; P.squashDir = 0; P.hint = null;
    S.undo();
    return true;
  };

  /** Next move of a shortest finish from where the bead is now: a direction,
   *  null if the tiles glazed so far make the board impossible to finish, or
   *  undefined if the search was too large to finish. */
  P.nextMove = () => {
    if (P.won) return null;
    const sol = solve(board, 400000, { pos: P.pos, glazed: P.glazedCells() });
    if (sol === undefined) return undefined;
    return sol && sol.length ? sol[0] : null;
  };
  P.showHint = d => { P.hint = { d, t0: P.now }; };

  function finishSlide() {
    const s = P.sliding;
    const end = s.path[s.path.length - 1];
    for (const c of s.path) if (glazeCell(c, P.now)) s.newCount++;
    P.pos = end; P.sliding = null;
    const onPin = board.cells[end] === PIN;
    P.squash = 1; P.squashDir = s.d;
    const len = s.path.length - 1;
    if (onPin) S.pin(); else S.tok(clamp(0.5 + len / 8, 0.5, 1.2));
    if (haptics) buzz(len >= 4 ? 14 : 8);
    if (len >= 5) P.shake = 1;
    // a puff of glaze dust against the wall
    const [dx, dy] = DIRS[s.d];
    const x = cx(end) + dx * P.lay.T * 0.4, y = cy(end) + dy * P.lay.T * 0.4;
    for (let k = 0; k < 7 + len; k++) {
      const a = Math.atan2(-dy, -dx) + (Math.random() - 0.5) * 2.2, v = 0.04 + Math.random() * 0.09;
      P.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 380 + Math.random() * 220, age: 0,
        r: P.lay.T * (0.05 + Math.random() * 0.06), color: skin.base, g: 0.00008 });
    }
    if (P.glazedCount === floorTotal) win();
    else if (P.queued != null) { const q = P.queued; P.queued = null; P.swipe(q); }
  }

  function win() {
    P.won = true; P.wonAt = P.now; P.queued = null;
    if (haptics) buzz([18, 40, 24]);
    let maxD = 0;
    for (let i = 0; i < N; i++) if (board.cells[i] !== WALL) {
      const d = Math.hypot(i % board.w - P.pos % board.w, ((i / board.w) | 0) - ((P.pos / board.w) | 0));
      revealAt[i] = P.now + 260 + d * 55; maxD = Math.max(maxD, d);
    }
    P.revealEnd = P.now + 260 + maxD * 55 + 420;
    setTimeout(() => {
      for (let k = 0; k < 70; k++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 0.25 + Math.random() * 0.35;
        P.parts.push({ x: P.w / 2 + (Math.random() - 0.5) * P.w * 0.5, y: P.h * 0.62,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1200 + Math.random() * 700, age: 0,
          r: 3 + Math.random() * 3.5, color: mosaic.pal[k % mosaic.pal.length], g: 0.00055, rot: Math.random() * 6, conf: true });
      }
    }, 300 + maxD * 30);
    setTimeout(() => onWin && onWin(P), Math.max(1100, 300 + maxD * 55 + 650));
  }

  function buzz(p) { if (navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }

  P.update = (dt, now) => {
    P.now = now;
    if (P.sliding) {
      const s = P.sliding, u = clamp((now - s.t0) / s.dur, 0, 1);
      const k = 0.4 * u * u + 0.6 * u;
      const reach = Math.floor(k * (s.path.length - 1) + 0.5);
      for (let j = 0; j <= reach; j++) {
        if (glazeCell(s.path[j], now)) { S.glaze(s.newCount, P.moves % 3); s.newCount++; }
      }
      if (u >= 1) finishSlide();
    }
    P.squash = Math.max(0, P.squash - dt / 220);
    P.wiggle = Math.max(0, P.wiggle - dt / 300);
    P.shake = Math.max(0, P.shake - dt / 220);
    for (let i = P.parts.length - 1; i >= 0; i--) {
      const p = P.parts[i];
      p.age += dt;
      if (p.age > p.life) { P.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      if (p.conf) { p.vx *= 0.995; p.rot += dt * 0.01; }
    }
  };

  /** Where the bead is drawn, mid-slide included. */
  function beadXY() {
    if (!P.sliding) return [cx(P.pos), cy(P.pos)];
    const s = P.sliding, u = clamp((P.now - s.t0) / s.dur, 0, 1);
    const k = (0.4 * u * u + 0.6 * u) * (s.path.length - 1);
    const a = s.path[Math.floor(k)], b = s.path[Math.min(s.path.length - 1, Math.floor(k) + 1)];
    const f = k - Math.floor(k);
    return [cx(a) + (cx(b) - cx(a)) * f, cy(a) + (cy(b) - cy(a)) * f];
  }

  /** The parts that never change — slab shadow, bare clay, walls — are drawn
   *  once per layout into two offscreen layers; a frame only adds the glaze,
   *  the pins, the bead and the particles between them. */
  let under = null, over = null;
  const isWallAt = (x, y) => x >= 0 && y >= 0 && x < board.w && y < board.h && board.cells[y * board.w + x] === WALL && showWall[y * board.w + x];
  function buildLayers() {
    const { T, depth, ox, oy } = P.lay;
    const dpr = P.dpr || 1, W = board.w;
    const mk = () => { const cv = document.createElement('canvas'); cv.width = Math.ceil(P.w * dpr); cv.height = Math.ceil(P.h * dpr);
      const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return [cv, c]; };
    let c;
    [under, c] = mk();
    // the slab's soft shadow: its shape drawn far off-canvas, the blur brought back
    c.save();
    c.shadowColor = 'rgba(8,2,14,.55)'; c.shadowBlur = T * 0.6 * dpr; c.shadowOffsetY = 10000 * dpr; c.shadowOffsetX = 0;
    c.fillStyle = '#000';
    c.beginPath();
    for (let i = 0; i < N; i++) if (showWall[i] || board.cells[i] !== WALL)
      c.rect(ox + (i % W) * T - 0.5, oy + ((i / W) | 0) * T + depth * 1.6 - 10000 - 0.5, T + 1, T + 1);
    c.fill();
    c.restore();
    for (let i = 0; i < N; i++) {
      if (board.cells[i] === WALL) continue;
      const x = ox + (i % W) * T, y = oy + ((i / W) | 0) * T;
      c.fillStyle = '#DCC8B2'; c.fillRect(x, y, T, T);
      const g = c.createLinearGradient(0, y, 0, y + T);
      g.addColorStop(0, '#F2E5D4'); g.addColorStop(1, '#E8D6C1');
      c.fillStyle = g; rr(c, x + 1.5, y + 1.5, T - 3, T - 3, T * 0.14); c.fill();
      c.fillStyle = 'rgba(120,90,70,.2)';
      for (const [sx, sy] of speck[i]) { c.beginPath(); c.arc(x + 4 + sx * (T - 8), y + 4 + sy * (T - 8), Math.max(0.8, T * 0.025), 0, 7); c.fill(); }
    }
    [over, c] = mk();
    // a wall above casts a shadow onto the floor (glazed or not)
    for (let i = 0; i < N; i++) {
      if (board.cells[i] === WALL) continue;
      const gx = i % W, gy = (i / W) | 0, x = ox + gx * T, y = oy + gy * T;
      if (isWallAt(gx, gy - 1)) {
        const g = c.createLinearGradient(0, y, 0, y + T * 0.34);
        g.addColorStop(0, 'rgba(50,20,50,.34)'); g.addColorStop(1, 'rgba(50,20,50,0)');
        c.fillStyle = g; c.fillRect(x, y, T, T * 0.34);
      }
      if (isWallAt(gx - 1, gy)) {
        const g = c.createLinearGradient(x, 0, x + T * 0.16, 0);
        g.addColorStop(0, 'rgba(50,20,50,.18)'); g.addColorStop(1, 'rgba(50,20,50,0)');
        c.fillStyle = g; c.fillRect(x, y, T * 0.16, T);
      }
    }
    const rad = T * 0.24;
    for (let gy = 0; gy < board.h; gy++) for (let gx = 0; gx < W; gx++) {
      if (!isWallAt(gx, gy)) continue;
      const x = ox + gx * T, y = oy + gy * T - depth;
      const up = isWallAt(gx, gy - 1), dn = isWallAt(gx, gy + 1), lf = isWallAt(gx - 1, gy), rt = isWallAt(gx + 1, gy);
      const r = [(!up && !lf) ? rad : 0, (!up && !rt) ? rad : 0, (!dn && !rt) ? rad : 0, (!dn && !lf) ? rad : 0];
      const ww = T + (rt ? 0.6 : 0);
      if (!dn) { c.fillStyle = room.side; rr(c, x, y + depth, ww, T, [0, 0, r[2], r[3]]); c.fill(); }
      const g = c.createLinearGradient(0, y, 0, y + T);
      g.addColorStop(0, shade(room.wall, 0.12)); g.addColorStop(1, room.wall);
      c.fillStyle = g;
      rr(c, x, y, ww, T + (dn ? 0.6 : 0), r); c.fill();
      if (!up) { c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(x + r[0] * 0.7, y + 1.2, ww - (r[0] + r[1]) * 0.7, Math.max(1.5, T * 0.05)); }
      if (!dn) { c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(x + r[3] * 0.7, y + T - 2, ww - (r[2] + r[3]) * 0.7, 2); }
    }
  }

  P.draw = c => {
    const { T, ox, oy } = P.lay;
    if (!T) return;
    if (!under) buildLayers();
    c.save();
    if (P.shake) c.translate((Math.random() - 0.5) * 3 * P.shake, (Math.random() - 0.5) * 3 * P.shake);
    // when the board is fired it eases up into the space above the result card
    if (P.fit) {
      const top = oy - P.lay.depth, bh = T * board.h + P.lay.depth * 2.5;
      const k = Math.min(1, (P.fit.h - 20) / bh);
      const e = 1 - Math.pow(1 - clamp((P.now - P.fit.t0) / 520, 0, 1), 3);
      const kk = 1 + (k - 1) * e;
      const yc = top + bh / 2;
      c.translate((P.w / 2) * (1 - kk), (P.fit.h / 2 - k * yc) * e);
      c.scale(kk, kk);
    }
    const W = board.w;
    c.drawImage(under, 0, 0, P.w, P.h);

    for (let i = 0; i < N; i++) {
      if (board.cells[i] === WALL) continue;
      const gx = i % W, gy = (i / W) | 0;
      const x = ox + gx * T, y = oy + gy * T;
      const t = glazedAt[i];
      if (t) {
        const p = clamp((P.now - t) / 240, 0, 1);
        const s = t === 1 ? 1 : easeOutBack(p);
        let col = tileColor(skin, gx, gy, W, board.h, i);
        let flip = 1;
        if (P.won && revealAt[i]) {
          const q = clamp((P.now - revealAt[i]) / 300, 0, 1);
          flip = Math.max(0.04, Math.abs(Math.cos(q * Math.PI)));
          if (q > 0.5) { const m = mosaicColor(mosaic, gx, gy, W, board.h); col = { top: m, edge: shade(m, -0.22) }; }
        }
        const inset = T * 0.07, size = (T - inset * 2) * s;
        const hx = x + T / 2 - size / 2, hy = y + T / 2 - size * flip / 2;
        c.fillStyle = col.edge;
        rr(c, hx, hy, size, size * flip, T * 0.16 * Math.min(1, flip * 2)); c.fill();
        c.fillStyle = col.top;
        rr(c, hx, hy, size, Math.max(0, size * flip - Math.max(1.5, T * 0.07) * flip), T * 0.16 * Math.min(1, flip * 2)); c.fill();
        // the gloss: what makes it read as glaze, not paint
        if (flip > 0.25) {
          c.fillStyle = 'rgba(255,255,255,.38)';
          rr(c, hx + size * 0.14, hy + size * 0.12 * flip, size * 0.42, size * 0.13 * flip, size * 0.06); c.fill();
          c.fillStyle = 'rgba(255,255,255,.22)';
          c.beginPath(); c.arc(hx + size * 0.72, hy + size * 0.24 * flip, size * 0.05, 0, 7); c.fill();
        }
      }
      if (board.cells[i] === PIN) {
        const px = x + T / 2, py = y + T / 2, r = T * 0.17;
        c.fillStyle = 'rgba(40,20,40,.35)'; c.beginPath(); c.ellipse(px, py + r * 0.5, r * 1.1, r * 0.7, 0, 0, 7); c.fill();
        c.fillStyle = '#5B4868'; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
        c.fillStyle = '#8C77A0'; c.beginPath(); c.arc(px - r * 0.15, py - r * 0.2, r * 0.7, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(px - r * 0.35, py - r * 0.4, r * 0.22, 0, 7); c.fill();
      }
    }
    c.drawImage(over, 0, 0, P.w, P.h);

    // the bead
    let [bx, by] = beadXY();
    const R = T * 0.31;
    let sx = 1, sy = 1;
    if (P.sliding) {
      const d = P.sliding.d;
      const st = 1.22;
      if (d % 2) { sx = st; sy = 1 / st; } else { sy = st; sx = 1 / st; }
      // a little wet trail behind the bead
      const [dx, dy] = DIRS[d];
      for (let k = 1; k <= 4; k++) {
        c.fillStyle = `rgba(255,255,255,${0.12 - k * 0.025})`;
        c.beginPath(); c.arc(bx - dx * k * R * 0.55, by - dy * k * R * 0.55, R * (1 - k * 0.16), 0, 7); c.fill();
      }
    } else if (P.squash) {
      const q = Math.sin(P.squash * Math.PI) * 0.26;
      if (P.squashDir % 2) { sx = 1 - q; sy = 1 + q; } else { sy = 1 - q; sx = 1 + q; }
    }
    if (P.wiggle) bx += Math.sin(P.wiggle * 20) * T * 0.06 * P.wiggle;
    if (P.won) by -= Math.sin(clamp((P.now - P.wonAt) / 380, 0, 1) * Math.PI) * T * 0.5;
    c.fillStyle = 'rgba(40,15,40,.32)';
    c.beginPath(); c.ellipse(bx, by + R * 0.78, R * 0.95 * sx, R * 0.36, 0, 0, 7); c.fill();
    c.save(); c.translate(bx, by); c.scale(sx, sy);
    const g = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    g.addColorStop(0, skin.bead); g.addColorStop(0.55, skin.base); g.addColorStop(1, skin.deep);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.beginPath(); c.ellipse(-R * 0.34, -R * 0.42, R * 0.26, R * 0.16, -0.6, 0, 7); c.fill();
    c.restore();

    // hint or tutorial: a ghost hand swiping from the bead
    const hintD = P.hint ? P.hint.d : null;
    if (hintD != null && !P.sliding && !P.won) drawHand(c, bx, by, hintD, T, P.now - P.hint.t0);

    // particles
    for (const p of P.parts) {
      const k = 1 - p.age / p.life;
      c.globalAlpha = clamp(k * 1.4, 0, 1);
      c.fillStyle = p.color;
      if (p.conf) {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1); c.restore();
      } else { c.beginPath(); c.arc(p.x, p.y, p.r * (0.5 + k * 0.5), 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
    c.restore();
  };

  P.progress = () => P.glazedCount / floorTotal;
  P.floorTotal = floorTotal;
  P.mosaic = mosaic;
  return P;
}

/** A soft translucent hand dragging in direction d, looping. */
function drawHand(c, x, y, d, T, t) {
  const [dx, dy] = DIRS[d];
  const cyc = (t % 1300) / 1300;
  const u = clamp((cyc - 0.15) / 0.55, 0, 1);
  const e = 1 - Math.pow(1 - u, 3);
  const dist = T * 2.2;
  const hx = x + dx * dist * e + T * 0.25, hy = y + dy * dist * e + T * 0.45;
  const a = cyc < 0.85 ? (cyc < 0.1 ? cyc / 0.1 : 1) : (1 - (cyc - 0.85) / 0.15);
  c.save();
  c.globalAlpha = 0.9 * a;
  // the arrow it leaves
  c.strokeStyle = 'rgba(255,244,234,.85)'; c.lineWidth = Math.max(3, T * 0.1); c.lineCap = 'round';
  c.setLineDash([T * 0.12, T * 0.18]);
  c.beginPath(); c.moveTo(x + dx * T * 0.55, y + dy * T * 0.55); c.lineTo(x + dx * (T * 0.55 + dist * e), y + dy * (T * 0.55 + dist * e)); c.stroke();
  c.setLineDash([]);
  // the hand: a fingertip and palm in a single soft shape
  c.translate(hx, hy);
  const s = T / 44;
  c.scale(s, s);
  c.fillStyle = '#FFF4EA'; c.strokeStyle = '#3A2840'; c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-6, -18); c.quadraticCurveTo(-6, -26, 0, -26); c.quadraticCurveTo(6, -26, 6, -18);
  c.lineTo(6, -4); c.quadraticCurveTo(14, -8, 18, -2); c.quadraticCurveTo(22, 4, 18, 14);
  c.quadraticCurveTo(12, 26, 0, 26); c.quadraticCurveTo(-14, 26, -16, 12); c.lineTo(-18, 0);
  c.quadraticCurveTo(-18, -6, -12, -6); c.lineTo(-6, 0); c.closePath();
  c.fill(); c.stroke();
  // press ring under the fingertip
  c.globalAlpha = 0.5 * a * (1 - e);
  c.strokeStyle = '#FFF4EA'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, -24, 10 + 8 * (1 - e), 0, 7); c.stroke();
  c.restore();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255, p = Math.abs(f);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}
