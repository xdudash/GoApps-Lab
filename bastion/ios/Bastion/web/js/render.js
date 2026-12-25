// Keepfall — drawing. Toy blocks on a storybook hillside: every block is a
// painted wooden toy with a bevel, the sky is a soft gradient with drifting
// clouds, and each castle flies its owner's banner.
import { COLS, ROWS, bannerById, GROUND } from './data.js';
import { launcher, idx, trace } from './world.js';

/* ------------------------------------------------------------ layout */
export function layout(w, h) {
  const cs = Math.min(w / COLS, h / ROWS);
  return { cs, ox: (w - cs * COLS) / 2, oy: h - cs * ROWS, w, h };
}

/* ----------------------------------------------------------- sprites */
let SP = null;
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function canvas(s) { const c = document.createElement('canvas'); c.width = c.height = s; return c; }
function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function block(s, base, draw) {
  const cv = canvas(s), c = cv.getContext('2d');
  const r = s * 0.16, i = Math.max(1, s * 0.06);
  c.fillStyle = shade(base, -0.35); rr(c, 0, 0, s, s, r); c.fill();
  c.fillStyle = base; rr(c, i * 0.6, i * 0.4, s - i * 1.2, s - i * 1.4, r * 0.8); c.fill();
  c.fillStyle = shade(base, 0.28); rr(c, i * 0.6, i * 0.4, s - i * 1.2, s * 0.22, r * 0.8); c.fill();
  c.fillStyle = base; c.fillRect(i * 0.6, s * 0.16, s - i * 1.2, s * 0.12);
  if (draw) draw(c, s);
  return cv;
}
export function buildSprites(cs, dpr) {
  const s = Math.max(4, Math.ceil(cs * dpr));
  if (SP && SP.s === s) return SP;
  SP = { s };
  SP.wood = block(s, '#D99A5B', (c, s) => {
    c.strokeStyle = 'rgba(110,60,25,.45)'; c.lineWidth = Math.max(1, s * 0.05);
    c.beginPath(); c.moveTo(s * 0.12, s * 0.5); c.lineTo(s * 0.88, s * 0.5); c.stroke();
    c.lineWidth = Math.max(1, s * 0.03);
    c.beginPath(); c.moveTo(s * 0.2, s * 0.3); c.quadraticCurveTo(s * 0.5, s * 0.36, s * 0.8, s * 0.3);
    c.moveTo(s * 0.2, s * 0.72); c.quadraticCurveTo(s * 0.5, s * 0.66, s * 0.8, s * 0.74); c.stroke();
    c.fillStyle = 'rgba(80,40,15,.55)';
    for (const [x, y] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.82], [0.8, 0.82]]) { c.beginPath(); c.arc(s * x, s * y, s * 0.045, 0, 7); c.fill(); }
  });
  SP.stone = block(s, '#B9B4AA', (c, s) => {
    c.strokeStyle = 'rgba(80,75,70,.35)'; c.lineWidth = Math.max(1, s * 0.04);
    c.beginPath(); c.moveTo(s * 0.1, s * 0.52); c.lineTo(s * 0.9, s * 0.52); c.moveTo(s * 0.5, s * 0.1); c.lineTo(s * 0.5, s * 0.52);
    c.moveTo(s * 0.3, s * 0.52); c.lineTo(s * 0.3, s * 0.88); c.moveTo(s * 0.72, s * 0.52); c.lineTo(s * 0.72, s * 0.88); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.25)';
    c.fillRect(s * 0.14, s * 0.16, s * 0.3, s * 0.06);
  });
  SP.iron = block(s, '#7F90A8', (c, s) => {
    c.fillStyle = '#56637A';
    c.fillRect(s * 0.12, s * 0.45, s * 0.76, s * 0.1);
    c.fillStyle = '#D8E0EC';
    for (const [x, y] of [[0.22, 0.24], [0.78, 0.24], [0.22, 0.76], [0.78, 0.76]]) { c.beginPath(); c.arc(s * x, s * y, s * 0.07, 0, 7); c.fill(); }
  });
  for (const v of [0, 1, 2]) {
    const cv = canvas(s), c = cv.getContext('2d');
    c.fillStyle = v === 1 ? '#A06A43' : '#A9724A'; c.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(70,40,20,.25)';
    for (let k = 0; k < 3; k++) { const x = ((k * 37 + v * 53) % 90) / 100, y = ((k * 61 + v * 29) % 90) / 100; c.beginPath(); c.arc(s * (x + 0.05), s * (y + 0.05), s * 0.07, 0, 7); c.fill(); }
    SP['dirt' + v] = cv;
    const g = canvas(s), gc = g.getContext('2d');
    gc.drawImage(cv, 0, 0);
    gc.fillStyle = '#6DBE55'; gc.fillRect(0, 0, s, s * 0.34);
    gc.fillStyle = '#8ED66F'; gc.fillRect(0, 0, s, s * 0.12);
    gc.fillStyle = '#5BA746';
    for (let k = 0; k < 4; k++) { gc.beginPath(); gc.arc(s * (k + 0.5) / 4, s * 0.34, s * 0.09, 0, Math.PI); gc.fill(); }
    SP['grass' + v] = g;
  }
  SP.rock = (() => { const cv = canvas(s), c = cv.getContext('2d'); c.fillStyle = '#5E4C45'; c.fillRect(0, 0, s, s);
    c.fillStyle = '#4E3E38'; c.fillRect(0, s * 0.6, s, s * 0.4); return cv; })();
  SP.keep = {};
  return SP;
}
function keepSprite(s, bannerId) {
  if (SP.keep[bannerId]) return SP.keep[bannerId];
  const B = bannerById(bannerId);
  const S = s * 2, cv = canvas(S), c = cv.getContext('2d');
  c.fillStyle = shade(B.main, -0.45); rr(c, 0, 0, S, S, S * 0.12); c.fill();
  c.fillStyle = '#EFE4CF'; rr(c, S * 0.04, S * 0.03, S * 0.92, S * 0.9, S * 0.1); c.fill();
  // banner cloth with the crown
  c.fillStyle = B.main;
  c.beginPath(); c.moveTo(S * 0.24, S * 0.12); c.lineTo(S * 0.76, S * 0.12); c.lineTo(S * 0.76, S * 0.62); c.lineTo(S * 0.5, S * 0.74); c.lineTo(S * 0.24, S * 0.62); c.closePath(); c.fill();
  c.fillStyle = B.gold ? '#E8C25A' : '#F3C64B';
  c.beginPath(); c.moveTo(S * 0.33, S * 0.48); c.lineTo(S * 0.33, S * 0.27); c.lineTo(S * 0.42, S * 0.37); c.lineTo(S * 0.5, S * 0.22);
  c.lineTo(S * 0.58, S * 0.37); c.lineTo(S * 0.67, S * 0.27); c.lineTo(S * 0.67, S * 0.48); c.closePath(); c.fill();
  // door
  c.fillStyle = '#6B4425';
  c.beginPath(); c.moveTo(S * 0.4, S * 0.93); c.lineTo(S * 0.4, S * 0.84); c.arc(S * 0.5, S * 0.84, S * 0.1, Math.PI, 0); c.lineTo(S * 0.6, S * 0.93); c.fill();
  SP.keep[bannerId] = cv;
  return cv;
}

/* -------------------------------------------------------- background */
let BG = null;
export function buildBackground(L, dpr) {
  const key = `${L.w}x${L.h}@${dpr}:${L.cs}:${L.ox}:${L.oy}`;
  if (BG && BG.key === key) return BG.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, 0, L.h);
  g.addColorStop(0, '#78C3EE'); g.addColorStop(0.62, '#BFE4F3'); g.addColorStop(1, '#FDECCB');
  c.fillStyle = g; c.fillRect(0, 0, L.w, L.h);
  // sun
  const sx = L.w * 0.78, sy = L.oy + L.cs * 7;
  const sg = c.createRadialGradient(sx, sy, 0, sx, sy, L.cs * 7);
  sg.addColorStop(0, 'rgba(255,246,200,.95)'); sg.addColorStop(0.35, 'rgba(255,236,170,.6)'); sg.addColorStop(1, 'rgba(255,236,170,0)');
  c.fillStyle = sg; c.fillRect(0, 0, L.w, L.h);
  c.fillStyle = '#FFF4C8'; c.beginPath(); c.arc(sx, sy, L.cs * 2.2, 0, 7); c.fill();
  // far hills with a tiny distant castle
  const gy = L.oy + GROUND * L.cs;
  const hill = (col, amp, base, freq, ph) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, L.h);
    for (let x = 0; x <= L.w; x += 6) c.lineTo(x, base - Math.sin(x / L.w * freq + ph) * amp - Math.sin(x / L.w * freq * 2.7 + ph) * amp * 0.3);
    c.lineTo(L.w, L.h); c.fill();
  };
  hill('#DDEFD9', L.cs * 4.5, gy - L.cs * 15, 3.2, 1.4);
  hill('#CFE7C9', L.cs * 3.4, gy - L.cs * 9, 5, 0.6);
  // a far-off castle on the hill, pale with distance
  const u = L.cs * 0.55, tx = L.ox + L.cs * COLS * 0.3, ty = gy - L.cs * 10.6;
  c.fillStyle = '#B9D8C4';
  c.fillRect(tx, ty, u * 6, u * 3.2);
  for (let k = 0; k < 3; k++) c.fillRect(tx + u * (0.4 + k * 2), ty - u * 0.7, u * 1.1, u * 0.8);
  for (const [dx, h] of [[-1.2, 5], [6.2, 4.2]]) {
    c.fillRect(tx + u * dx, ty + u * 3.2 - u * h, u * 1.6, u * h);
    c.beginPath(); c.moveTo(tx + u * (dx - 0.3), ty + u * 3.2 - u * h); c.lineTo(tx + u * (dx + 0.8), ty + u * 1.4 - u * h); c.lineTo(tx + u * (dx + 1.9), ty + u * 3.2 - u * h); c.fill();
  }
  hill('#B4DCAE', L.cs * 2.4, gy - L.cs * 4.6, 7, 2.1);
  // birds, far away
  c.strokeStyle = 'rgba(70,90,110,.45)'; c.lineWidth = 1.4;
  for (const [bx, by, s] of [[0.18, 0.32, 1], [0.24, 0.29, 0.8], [0.62, 0.22, 0.9]]) {
    const x = L.ox + L.cs * COLS * bx, y = gy - L.cs * 30 * by - L.cs * 6;
    c.beginPath(); c.moveTo(x - 6 * s, y); c.quadraticCurveTo(x - 3 * s, y - 4 * s, x, y); c.quadraticCurveTo(x + 3 * s, y - 4 * s, x + 6 * s, y); c.stroke();
  }
  BG = { key, cv };
  return cv;
}
function clouds(c, L, t) {
  c.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 4; i++) {
    const speed = 4 + i * 2.5;
    const x = ((i * 137 + t * speed) % (L.w + 160)) - 80;
    const y = L.oy + L.cs * (3 + i * 2.6);
    const s = L.cs * (1.2 + (i % 2) * 0.5);
    c.beginPath();
    c.arc(x, y, s * 1.4, 0, 7); c.arc(x + s * 1.6, y - s * 0.5, s * 1.7, 0, 7); c.arc(x + s * 3.3, y, s * 1.3, 0, 7);
    c.rect(x, y, s * 3.3, s * 1.3);
    c.fill();
  }
}

/* -------------------------------------------------------------- scene */
export function drawField(c, L, f, view) {
  const { cs, ox, oy } = L;
  const t = view.t;
  c.drawImage(buildBackground(L, view.dpr), 0, 0, L.w, L.h);
  clouds(c, L, t);
  const sp = buildSprites(cs, view.dpr);
  const X = col => ox + col * cs, Y = row => oy + row * cs;
  const keepBox = [null, null];
  for (let i = 0; i < f.cells.length; i++) {
    const cell = f.cells[i]; if (!cell || cell.m !== 'keep') continue;
    const col = i % COLS, row = Math.floor(i / COLS), b = keepBox[cell.side];
    if (!b) keepBox[cell.side] = { c: col, r: row };
    else { b.c = Math.min(b.c, col); b.r = Math.min(b.r, row); }
  }
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    const cell = f.cells[idx(col, r)]; if (!cell) continue;
    drawCell(c, sp, cell, X(col), Y(r), cs, f, col, r, keepBox, t);
  }
  // falling bodies
  for (const b of f.bodies) {
    const off = Math.min(b.off, b.d + 1);
    for (const o of b.cells) drawCell(c, sp, o.cell, X(o.c), Y(o.r + off), cs, f, o.c, o.r, null, t, b);
  }
  // flags on each castle's highest block
  for (const side of [0, 1]) flag(c, L, f, side, t);
  for (const side of [0, 1]) drawLauncher(c, L, f, side, view);
}

function drawCell(c, sp, cell, x, y, cs, f, col, r, keepBox, t, body) {
  const m = cell.m;
  if (m === 'dirt') {
    const above = r > 0 ? f.cells[idx(col, r - 1)] : null;
    const v = cell.k % 3;
    c.drawImage(!above ? sp['grass' + v] : sp['dirt' + v], x, y, cs + 0.5, cs + 0.5);
    if (cell.hp < cell.max) { c.fillStyle = 'rgba(60,30,10,.25)'; c.fillRect(x, y, cs + 0.5, cs + 0.5); }
    return;
  }
  if (m === 'rock') { c.drawImage(sp.rock, x, y, cs + 0.5, cs + 0.5); return; }
  if (m === 'keep') {
    const kb = keepSprite(sp.s, f.banner[cell.side]);
    let dc = 0, dr = 0;
    if (keepBox && keepBox[cell.side]) { dc = col - keepBox[cell.side].c; dr = r - keepBox[cell.side].r; }
    else if (body) {
      const ks = body.cells.filter(o => o.cell.m === 'keep');
      dc = col - Math.min(...ks.map(o => o.c)); dr = r - Math.min(...ks.map(o => o.r));
    }
    dc = Math.max(0, Math.min(1, dc)); dr = Math.max(0, Math.min(1, dr));
    c.drawImage(kb, dc * sp.s, dr * sp.s, sp.s, sp.s, x, y, cs + 0.3, cs + 0.3);
  } else {
    c.drawImage(sp[m], x, y, cs, cs);
    // a roof-coloured cap on wall tops in the owner's colour
    if (cell.side >= 0 && (r === 0 || !f.cells[idx(col, r - 1)]) && !body) {
      const B = bannerById(f.banner[cell.side]);
      c.fillStyle = B.main;
      c.fillRect(x + cs * 0.08, y - cs * 0.12, cs * 0.84, cs * 0.22);
      c.fillStyle = B.light;
      c.fillRect(x + cs * 0.08, y - cs * 0.12, cs * 0.84, cs * 0.07);
    }
    if (cell.hp < cell.max) cracks(c, x, y, cs, cell);
  }
  if (cell.burn > 0) {
    const k = cell.k;
    for (let i = 0; i < 3; i++) {
      const ph = t * 9 + k + i * 2;
      const fx = x + cs * (0.25 + i * 0.25), fh = cs * (0.5 + 0.25 * Math.sin(ph));
      c.fillStyle = i === 1 ? '#FFD34D' : '#FF7A2E';
      c.beginPath(); c.moveTo(fx - cs * 0.14, y + cs * 0.4); c.quadraticCurveTo(fx, y + cs * 0.4 - fh * 1.4, fx + cs * 0.14, y + cs * 0.4); c.fill();
    }
  }
}
function cracks(c, x, y, cs, cell) {
  const lost = 1 - cell.hp / cell.max;
  c.strokeStyle = 'rgba(40,25,15,.6)'; c.lineWidth = Math.max(1, cs * 0.06);
  c.beginPath();
  const n = lost > 0.6 ? 3 : lost > 0.3 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const s = (cell.k >> (i * 4)) & 15;
    const x0 = x + cs * (0.2 + (s % 4) * 0.18), y0 = y + cs * 0.12;
    c.moveTo(x0, y0); c.lineTo(x0 + cs * 0.12, y + cs * 0.4); c.lineTo(x0 - cs * 0.06, y + cs * 0.62); c.lineTo(x0 + cs * 0.08, y + cs * 0.85);
  }
  c.stroke();
}

function topOfCastle(f, side) {
  const c0 = side === 0 ? 0 : COLS - 8, c1 = side === 0 ? 7 : COLS - 1;
  let best = null;
  for (let r = 0; r < ROWS; r++) {
    for (let col = c0; col <= c1; col++) {
      const cell = f.cells[idx(col, r)];
      if (cell && cell.side === side && cell.m !== 'keep') { best = { col, r }; break; }
    }
    if (best) break;
  }
  return best;
}
function flag(c, L, f, side, t) {
  const top = topOfCastle(f, side); if (!top) return;
  const lx = launcher(f, side).col;
  if (top.col === lx) { top.col += side === 0 ? 1 : -1; }   // keep the pole clear of the launcher
  const cell = f.cells[idx(top.col, top.r)];
  if (!cell) return;
  const B = bannerById(f.banner[side]);
  const x = L.ox + (top.col + 0.5) * L.cs, y = L.oy + top.r * L.cs - L.cs * 0.1;
  const h = L.cs * 2.6, dir = side === 0 ? 1 : -1;
  c.strokeStyle = '#5A3D28'; c.lineWidth = Math.max(1.5, L.cs * 0.14);
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
  c.fillStyle = B.main;
  c.beginPath(); c.moveTo(x, y - h);
  const w = L.cs * 1.7;
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    c.lineTo(x + dir * w * k, y - h + Math.sin(t * 6 - k * 4) * L.cs * 0.16 * k);
  }
  for (let i = 6; i >= 0; i--) {
    const k = i / 6;
    c.lineTo(x + dir * w * k, y - h + L.cs * 1.0 + Math.sin(t * 6 - k * 4) * L.cs * 0.16 * k);
  }
  c.closePath(); c.fill();
  c.fillStyle = '#F3C64B';
  c.beginPath(); c.arc(x, y - h, L.cs * 0.22, 0, 7); c.fill();
}

/* The launcher: a little wooden catapult that throws whatever was chosen. */
function drawLauncher(c, L, f, side, view) {
  const p = launcher(f, side);
  const x = L.ox + p.x * L.cs, y = L.oy + (p.row) * L.cs;
  const cs = L.cs, dir = side === 0 ? 1 : -1;
  const B = bannerById(f.banner[side]);
  const swing = view.swing && view.swing[side] ? view.swing[side] : 0;      // 0..1 after a shot
  c.save(); c.translate(x, y); c.scale(dir, 1);
  // frame
  c.fillStyle = '#8A5A33';
  c.fillRect(-cs * 0.9, -cs * 0.55, cs * 1.8, cs * 0.3);
  c.fillStyle = '#5A3D28';
  c.beginPath(); c.arc(-cs * 0.6, -cs * 0.22, cs * 0.24, 0, 7); c.arc(cs * 0.6, -cs * 0.22, cs * 0.24, 0, 7); c.fill();
  c.fillStyle = B.main; c.fillRect(-cs * 0.35, -cs * 0.95, cs * 0.7, cs * 0.42);
  // arm
  const a = -0.5 - swing * 1.6 + (view.aim && view.aim.side === side ? -view.aim.power * 0.6 : 0);
  c.translate(0, -cs * 0.7); c.rotate(a);
  c.strokeStyle = '#6B4425'; c.lineWidth = cs * 0.2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-cs * 1.4, 0); c.stroke();
  c.fillStyle = '#4A3020'; c.beginPath(); c.arc(-cs * 1.45, 0, cs * 0.28, 0, 7); c.fill();
  c.restore();
}

/* ------------------------------------------------------------- shots */
export function drawShots(c, L, f, view) {
  const { cs, ox, oy } = L;
  for (const p of f.shots) {
    const B = bannerById(f.banner[p.side]);
    // trail
    c.strokeStyle = B.trail; c.globalAlpha = 0.55; c.lineWidth = Math.max(1, cs * 0.12); c.lineCap = 'round';
    c.setLineDash([cs * 0.2, cs * 0.35]);
    c.beginPath();
    for (let i = 0; i < p.trail.length; i += 2) {
      const x = ox + p.trail[i] * cs, y = oy + p.trail[i + 1] * cs;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    const x = ox + p.x * cs, y = oy + p.y * cs;
    drawProjectile(c, p.kind, x, y, cs, Math.atan2(p.vy, p.vx), view.t, p);
  }
}
export function drawProjectile(c, kind, x, y, cs, ang, t, p) {
  switch (kind) {
    case 'arrow':
      c.save(); c.translate(x, y); c.rotate(ang);
      c.strokeStyle = '#6B4425'; c.lineWidth = Math.max(1, cs * 0.1);
      c.beginPath(); c.moveTo(-cs * 0.7, 0); c.lineTo(cs * 0.4, 0); c.stroke();
      c.fillStyle = '#9AA4B5'; c.beginPath(); c.moveTo(cs * 0.6, 0); c.lineTo(cs * 0.3, -cs * 0.16); c.lineTo(cs * 0.3, cs * 0.16); c.fill();
      c.fillStyle = '#F2F2F2'; c.fillRect(-cs * 0.75, -cs * 0.14, cs * 0.25, cs * 0.28);
      c.restore(); break;
    case 'bomb':
      c.fillStyle = '#2C2B36'; c.beginPath(); c.arc(x, y, cs * 0.5, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x - cs * 0.18, y - cs * 0.18, cs * 0.15, 0, 7); c.fill();
      c.fillStyle = (t * 12 | 0) % 2 ? '#FFD34D' : '#FF7A2E';
      c.beginPath(); c.arc(x + cs * 0.3, y - cs * 0.48, cs * (p && p.bounced ? 0.24 : 0.15), 0, 7); c.fill();
      break;
    case 'ram':
      c.save(); c.translate(x, y); c.rotate(ang);
      c.fillStyle = '#6E7C92'; c.beginPath(); c.arc(0, 0, cs * 0.45, 0, 7); c.fill();
      c.fillStyle = '#AFBBCC'; c.beginPath(); c.moveTo(cs * 0.9, 0); c.lineTo(cs * 0.3, -cs * 0.3); c.lineTo(cs * 0.3, cs * 0.3); c.fill();
      c.restore(); break;
    case 'firepot':
      c.fillStyle = '#C8642E'; c.beginPath(); c.arc(x, y, cs * 0.42, 0, 7); c.fill();
      c.fillStyle = (t * 14 | 0) % 2 ? '#FFD34D' : '#FF7A2E';
      c.beginPath(); c.moveTo(x - cs * 0.22, y - cs * 0.3); c.quadraticCurveTo(x, y - cs * 1.1, x + cs * 0.22, y - cs * 0.3); c.fill();
      break;
    case 'mason':
      c.save(); c.translate(x, y); c.rotate(t * 5);
      c.fillStyle = '#C8935A'; c.fillRect(-cs * 0.45, -cs * 0.45, cs * 0.9, cs * 0.9);
      c.strokeStyle = '#7A4F2A'; c.lineWidth = Math.max(1, cs * 0.08);
      c.strokeRect(-cs * 0.45, -cs * 0.45, cs * 0.9, cs * 0.9);
      c.beginPath(); c.moveTo(-cs * 0.45, -cs * 0.45); c.lineTo(cs * 0.45, cs * 0.45); c.stroke();
      c.restore(); break;
    case 'cluster':
      c.fillStyle = '#9C7A4E'; c.beginPath(); c.arc(x, y, cs * 0.5, 0, 7); c.fill();
      c.fillStyle = '#6B5233'; c.fillRect(x - cs * 0.12, y - cs * 0.62, cs * 0.24, cs * 0.22);
      c.fillStyle = '#7E7A74';
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + t * 3; c.beginPath(); c.arc(x + Math.cos(a) * cs * 0.22, y + Math.sin(a) * cs * 0.22, cs * 0.14, 0, 7); c.fill(); }
      break;
    case 'pellet':
      c.fillStyle = '#7E7A74'; c.beginPath(); c.arc(x, y, cs * 0.3, 0, 7); c.fill(); break;
    default:
      c.fillStyle = '#8C8A86'; c.beginPath(); c.arc(x, y, cs * 0.42, 0, 7); c.fill();
      c.fillStyle = '#B8B4AC'; c.beginPath(); c.arc(x - cs * 0.12, y - cs * 0.12, cs * 0.18, 0, 7); c.fill();
  }
}

/* --------------------------------------------------------------- aim */
export function drawAim(c, L, f, aim, previewT) {
  const { cs, ox, oy } = L;
  const tr = trace(f, aim.side, aim.unit, aim.angle, aim.power, previewT, true);
  const pts = tr.pts;
  for (let i = 0; i < pts.length; i += 2) {
    const k = i / pts.length;
    const x = ox + pts[i] * cs, y = oy + pts[i + 1] * cs, r = Math.max(2, cs * (0.24 - k * 0.1));
    c.globalAlpha = 1 - k * 0.75;
    c.fillStyle = 'rgba(58,42,30,.35)'; c.beginPath(); c.arc(x, y + 1.5, r, 0, 7); c.fill();
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  // the pull ring and its strength, at the launcher
  const p = launcher(f, aim.side);
  const lx = ox + p.x * cs, ly = oy + p.y * cs, R = cs * (1.3 + aim.power * 2.2);
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3;
  c.beginPath(); c.arc(lx, ly, R, 0, 7); c.stroke();
  c.strokeStyle = aim.side === 0 ? '#FFFFFF' : '#FFD34D'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.arc(lx, ly, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * aim.power); c.stroke();
  if (aim.side === 0) {
    c.font = `900 ${Math.round(cs * 0.9)}px ui-rounded, system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const deg = Math.round(aim.angle * 180 / Math.PI);
    const tx = lx + (aim.side === 0 ? 1 : -1) * cs * 0.2, ty = ly - R - cs * 0.9;
    c.lineWidth = 4; c.strokeStyle = 'rgba(58,42,30,.7)';
    const label = `${Math.round(aim.power * 100)}% · ${deg}°`;
    c.strokeText(label, tx + cs * 1.5, ty); c.fillStyle = '#FFFFFF'; c.fillText(label, tx + cs * 1.5, ty);
  }
}

/* ---------------------------------------------------- unit card icons */
export function unitIcon(cv, id, banner) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth || 44, h = cv.clientHeight || 36;
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const cs = Math.min(w, h) / 2.2;
  if (id === 'volley') {
    for (let k = -1; k <= 1; k++) drawProjectile(c, 'arrow', w / 2 + k * 3, h / 2 + k * cs * 0.55, cs * 1.1, -0.35, 0);
  } else if (id === 'catapult') drawProjectile(c, 'stone', w / 2, h / 2, cs * 1.4, 0, 0);
  else drawProjectile(c, id, w / 2, h / 2 + 2, cs * 1.25, -0.4, 0.3, { bounced: false });
}
