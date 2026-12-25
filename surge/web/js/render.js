// Surge — drawing. A toy arena under indigo night light: a tiled lane,
// glass gates, a candy-coloured fort. Units are cached sprites.
import { LANE_W, LANE_H, FORT_Y, LINE_Y, CANNON_Y } from './sim.js';

export const PAL = {
  bg: '#140F33', side: '#1D1747', lane: '#2A2470', tile: '#30297D', rail: '#7B6CF6',
  good: '#2EE6D6', bad: '#FF5A6E', enemy: '#FF4D8D', enemyD: '#B82263', fort: '#4A3AA8', fortD: '#33277A',
  ink: '#140F33', text: '#FFFFFF', gold: '#FFC531'
};

const cache = new Map();
const SP = 4;   // sprite pixels per world unit
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w * SP; c.height = h * SP; const g = c.getContext('2d'); g.scale(SP, SP); return [c, g]; }

/** A unit sprite for a squad look, size in world units (diameter). */
export function unitSprite(skin, size = 11) {
  const key = skin.id + size;
  if (cache.has(key)) return cache.get(key);
  const S = size + 4;
  const [c, g] = canvas(S, S);
  const cx = S / 2, cy = S / 2, r = size / 2;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.35, 0, 0, 7); g.fill();
  g.fillStyle = skin.color; g.strokeStyle = skin.dark; g.lineWidth = Math.max(0.8, size * 0.08);
  g.beginPath();
  switch (skin.shape) {
    case 'drop': g.moveTo(cx, cy - r * 1.15); g.quadraticCurveTo(cx + r * 1.1, cy + r * 0.1, cx, cy + r); g.quadraticCurveTo(cx - r * 1.1, cy + r * 0.1, cx, cy - r * 1.15); break;
    case 'cube': rr(g, cx - r, cy - r, r * 2, r * 2, r * 0.35); break;
    case 'ghost':
      g.moveTo(cx - r, cy + r * 0.9); g.lineTo(cx - r, cy - r * 0.1); g.arc(cx, cy - r * 0.1, r, Math.PI, 0);
      g.lineTo(cx + r, cy + r * 0.9);
      for (let i = 0; i < 3; i++) { const x0 = cx + r - (i + 1) * (2 * r / 3); g.quadraticCurveTo(x0 + r / 3, cy + r * 0.5, x0, cy + r * 0.9); }
      break;
    case 'robo': rr(g, cx - r, cy - r * 0.9, r * 2, r * 1.8, r * 0.25); break;
    default: g.arc(cx, cy, r, 0, 7);
  }
  g.closePath(); g.fill(); g.stroke();
  // details
  if (skin.shape === 'bee') {
    g.save(); g.beginPath(); g.arc(cx, cy, r - 0.3, 0, 7); g.clip();
    g.fillStyle = skin.dark; g.fillRect(cx - r, cy + r * 0.05, r * 2, r * 0.3); g.fillRect(cx - r, cy + r * 0.55, r * 2, r * 0.3); g.restore();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(cx - r * 0.75, cy - r * 0.9, r * 0.4, r * 0.25, -0.5, 0, 7); g.ellipse(cx + r * 0.75, cy - r * 0.9, r * 0.4, r * 0.25, 0.5, 0, 7); g.fill();
  }
  if (skin.shape === 'bolt') { g.fillStyle = '#FFF27A'; g.beginPath(); g.moveTo(cx + r * 0.15, cy - r * 0.95); g.lineTo(cx - r * 0.35, cy + r * 0.1); g.lineTo(cx, cy + r * 0.1); g.lineTo(cx - r * 0.15, cy + r * 0.95); g.lineTo(cx + r * 0.4, cy - r * 0.15); g.lineTo(cx + 0.02, cy - r * 0.15); g.closePath(); g.fill(); }
  if (skin.shape === 'lava') { g.fillStyle = '#FFD166'; g.beginPath(); g.arc(cx + r * 0.35, cy + r * 0.35, r * 0.22, 0, 7); g.arc(cx - r * 0.4, cy + r * 0.5, r * 0.15, 0, 7); g.fill(); }
  // eyes (the robot has a visor)
  const ey = cy - r * 0.15;
  if (skin.shape === 'robo') {
    g.fillStyle = '#1B2236'; rr(g, cx - r * 0.75, ey - r * 0.3, r * 1.5, r * 0.6, r * 0.25); g.fill();
    g.fillStyle = '#5CF2FF'; g.fillRect(cx - r * 0.5, ey - r * 0.08, r * 0.3, r * 0.16); g.fillRect(cx + r * 0.2, ey - r * 0.08, r * 0.3, r * 0.16);
  } else if (skin.shape !== 'bolt') {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(cx - r * 0.36, ey, r * 0.28, 0, 7); g.arc(cx + r * 0.36, ey, r * 0.28, 0, 7); g.fill();
    g.fillStyle = '#1B1640';
    g.beginPath(); g.arc(cx - r * 0.33, ey - r * 0.06, r * 0.15, 0, 7); g.arc(cx + r * 0.39, ey - r * 0.06, r * 0.15, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(cx - r * 0.45, cy - r * 0.6, r * 0.28, r * 0.16, -0.6, 0, 7); g.fill();
  const out = { c, S };
  cache.set(key, out);
  return out;
}

function enemySprite(kind) {
  const key = 'e' + kind;
  if (cache.has(key)) return cache.get(key);
  const size = kind === 'brute' ? 26 : kind === 'runner' ? 9.6 : 10.8;
  const S = size + 6;
  const [c, g] = canvas(S, S);
  const cx = S / 2, cy = S / 2 + 1, r = size / 2;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.35, 0, 0, 7); g.fill();
  if (kind === 'brute') {
    g.fillStyle = '#FFE1EC';
    g.beginPath(); g.moveTo(cx - r * 0.75, cy - r * 0.55); g.lineTo(cx - r * 1.0, cy - r * 1.15); g.lineTo(cx - r * 0.35, cy - r * 0.8); g.fill();
    g.beginPath(); g.moveTo(cx + r * 0.75, cy - r * 0.55); g.lineTo(cx + r * 1.0, cy - r * 1.15); g.lineTo(cx + r * 0.35, cy - r * 0.8); g.fill();
  }
  g.fillStyle = kind === 'runner' ? '#FF7AB0' : PAL.enemy; g.strokeStyle = PAL.enemyD; g.lineWidth = Math.max(0.8, size * 0.07);
  g.beginPath();
  if (kind === 'runner') { g.moveTo(cx, cy + r * 1.1); g.lineTo(cx - r, cy - r * 0.7); g.lineTo(cx + r, cy - r * 0.7); g.closePath(); }
  else rr(g, cx - r, cy - r, r * 2, r * 2, r * 0.6);
  g.fill(); g.stroke();
  // angry face, looking down the lane at you
  const ey = cy - r * 0.05;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - r * 0.36, ey, r * 0.24, 0, 7); g.arc(cx + r * 0.36, ey, r * 0.24, 0, 7); g.fill();
  g.fillStyle = '#2A0B1F'; g.beginPath(); g.arc(cx - r * 0.36, ey + r * 0.08, r * 0.12, 0, 7); g.arc(cx + r * 0.36, ey + r * 0.08, r * 0.12, 0, 7); g.fill();
  g.strokeStyle = '#2A0B1F'; g.lineWidth = Math.max(0.7, r * 0.12); g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - r * 0.62, ey - r * 0.38); g.lineTo(cx - r * 0.15, ey - r * 0.2); g.moveTo(cx + r * 0.62, ey - r * 0.38); g.lineTo(cx + r * 0.15, ey - r * 0.2); g.stroke();
  const out = { c, S };
  cache.set(key, out);
  return out;
}

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

let laneLayer = null, laneKey = '';
function laneBackground(scale, dpr) {
  const key = scale.toFixed(3) + dpr;
  if (laneLayer && laneKey === key) return laneLayer;
  const c = document.createElement('canvas');
  c.width = Math.ceil(LANE_W * scale * dpr); c.height = Math.ceil(LANE_H * scale * dpr);
  const g = c.getContext('2d'); g.scale(scale * dpr, scale * dpr);
  g.fillStyle = PAL.lane; g.fillRect(0, 0, LANE_W, LANE_H);
  // tiles
  const T = 30;
  for (let y = 0; y < LANE_H; y += T) for (let x = 0; x < LANE_W; x += T) {
    if (((x + y) / T) % 2 === 0) { g.fillStyle = PAL.tile; g.fillRect(x, y, T, T); }
  }
  // side rails
  const rail = g.createLinearGradient(0, 0, 10, 0);
  rail.addColorStop(0, PAL.rail); rail.addColorStop(1, 'rgba(123,108,246,0)');
  g.fillStyle = rail; g.fillRect(0, 0, 10, LANE_H);
  const rail2 = g.createLinearGradient(LANE_W, 0, LANE_W - 10, 0);
  rail2.addColorStop(0, PAL.rail); rail2.addColorStop(1, 'rgba(123,108,246,0)');
  g.fillStyle = rail2; g.fillRect(LANE_W - 10, 0, 10, LANE_H);
  // your side: a pad under the cannon
  const pad = g.createLinearGradient(0, LINE_Y, 0, LANE_H);
  pad.addColorStop(0, 'rgba(255,197,49,.10)'); pad.addColorStop(1, 'rgba(255,197,49,.02)');
  g.fillStyle = pad; g.fillRect(0, LINE_Y, LANE_W, LANE_H - LINE_Y);
  laneLayer = c; laneKey = key;
  return c;
}

export function layout(W, H, topPad, bottomPad) {
  const scale = Math.min(W / LANE_W, (H - topPad - bottomPad) / LANE_H);
  const ox = (W - LANE_W * scale) / 2;
  const oy = H - bottomPad - LANE_H * scale;
  return { scale, ox, oy };
}

/** Draws a frame. v = { W, H, dpr, L (layout), t, skin, fx, shake:[x,y] } */
export function drawBattle(g, b, v) {
  const { W, H, dpr, L, t } = v;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // backdrop: night sky above the fort, with slow stars
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0C0926'); sky.addColorStop(1, PAL.bg);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 26; i++) { const x = (i * 97.3) % W, y = (i * 53.7) % (L.oy + 40); const k = 0.5 + 0.5 * Math.sin(t * 1.3 + i); g.globalAlpha = 0.25 + k * 0.5; g.fillRect(x, y, 1.6, 1.6); }
  g.globalAlpha = 1;
  const [sx, sy] = v.shake || [0, 0];
  g.drawImage(laneBackground(L.scale, dpr), L.ox + sx, L.oy + sy, LANE_W * L.scale, LANE_H * L.scale);
  g.setTransform(dpr * L.scale, 0, 0, dpr * L.scale, dpr * (L.ox + sx), dpr * (L.oy + sy));

  drawFort(g, b, t);

  // your wall
  g.strokeStyle = b.wallHp / b.wallMax < 0.35 ? PAL.bad : PAL.gold; g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3);
  g.lineWidth = 2.5; g.setLineDash([10, 7]); g.beginPath(); g.moveTo(6, LINE_Y); g.lineTo(LANE_W - 6, LINE_Y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;

  // gates
  for (const gt of b.gates) drawGate(g, gt, t);

  // enemies
  for (const e of b.enemies) {
    const sp = enemySprite(e.kind);
    const bob = Math.sin(t * 9 + e.wob) * (e.kind === 'brute' ? 0.6 : 0.9);
    g.drawImage(sp.c, e.x - sp.S / 2, e.y - sp.S / 2 + bob, sp.S, sp.S);
    if (e.hit > 0) { g.globalAlpha = e.hit * 0.6; g.fillStyle = '#fff'; g.beginPath(); g.arc(e.x, e.y, e.r, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (e.kind === 'brute') {
      const w = 26; g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, e.x - w / 2, e.y - 22, w, 4, 2); g.fill();
      g.fillStyle = PAL.enemy; rr(g, e.x - w / 2, e.y - 22, w * Math.max(0, e.hp / e.max), 4, 2); g.fill();
    }
  }
  // units
  const us = unitSprite(v.skin, 2 * b.st.unit.r + 1);
  const cs = unitSprite(v.skin, 26);
  for (const u of b.units) {
    if (u.kind === 'champ') {
      const pulse = 1 + 0.05 * Math.sin(t * 10);
      g.fillStyle = 'rgba(255,197,49,.22)'; g.beginPath(); g.arc(u.x, u.y, 19 * pulse, 0, 7); g.fill();
      g.drawImage(cs.c, u.x - cs.S / 2, u.y - cs.S / 2, cs.S, cs.S);
      drawCrown(g, u.x, u.y - 15);
      continue;
    }
    const bob = Math.sin(t * 14 + u.wob) * 0.8;
    g.drawImage(us.c, u.x - us.S / 2, u.y - us.S / 2 + bob, us.S, us.S);
  }

  drawCannon(g, b, v.skin, t);
  v.fx.draw(g);
}

function drawCrown(g, x, y) {
  g.fillStyle = PAL.gold; g.strokeStyle = '#B57F00'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(x - 6, y + 3); g.lineTo(x - 7, y - 4); g.lineTo(x - 3, y); g.lineTo(x, y - 6); g.lineTo(x + 3, y); g.lineTo(x + 7, y - 4); g.lineTo(x + 6, y + 3); g.closePath(); g.fill(); g.stroke();
}

function drawGate(g, gt, t) {
  const x = gt.x - gt.w / 2, y = gt.y - 13, w = gt.w, h = 26;
  const good = gt.kind !== 'sub';
  const col = good ? PAL.good : PAL.bad;
  const broken = gt.kind === 'sub' && gt.cool > 0;
  const spent = gt.kind === 'add' && gt.charge < 1;
  // posts
  g.fillStyle = good ? '#1AA59A' : '#B8323F';
  rr(g, x - 4, y - 4, 7, h + 8, 3); g.fill(); rr(g, x + w - 3, y - 4, 7, h + 8, 3); g.fill();
  // panel
  g.globalAlpha = broken ? 0.12 : spent ? 0.2 + 0.25 * gt.charge : 0.34 + gt.flash * 0.35;
  g.fillStyle = col; rr(g, x + 2, y, w - 4, h, 6); g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = col; g.lineWidth = 2; if (broken) g.setLineDash([5, 5]);
  rr(g, x + 2, y, w - 4, h, 6); g.stroke(); g.setLineDash([]);
  // shine
  if (!broken) { g.globalAlpha = 0.25; g.fillStyle = '#fff'; const sxp = x + ((t * 60 + gt.id * 40) % (w + 40)) - 20; g.beginPath(); g.moveTo(sxp, y); g.lineTo(sxp + 10, y); g.lineTo(sxp - 2, y + h); g.lineTo(sxp - 12, y + h); g.closePath(); g.fill(); g.globalAlpha = 1; }
  // label
  let label;
  if (gt.kind === 'mul') label = `×${gt.value}`;
  else if (gt.kind === 'add') label = `+${gt.value}`;
  else label = broken ? '' : `−${gt.charge}`;
  g.font = `italic 900 ${gt.kind === 'mul' ? 19 : 17}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (label) {
    g.lineWidth = 4; g.strokeStyle = 'rgba(20,15,51,.75)'; g.strokeText(label, gt.x, gt.y + 1);
    g.fillStyle = '#fff'; g.fillText(label, gt.x, gt.y + 1);
  }
  if (broken) {
    // recharging: a small ring fills back up
    const k = 1 - gt.cool / gt.cooldown;
    g.strokeStyle = PAL.bad; g.lineWidth = 2.5; g.beginPath(); g.arc(gt.x, gt.y, 7, -Math.PI / 2, -Math.PI / 2 + k * 6.283); g.stroke();
  }
  if (spent) { g.fillStyle = PAL.good; rr(g, gt.x - 14, y + h + 3, 28 * gt.charge, 3, 1.5); g.fill(); }
  if (gt.move) {
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.moveTo(x - 9, gt.y); g.lineTo(x - 5, gt.y - 4); g.lineTo(x - 5, gt.y + 4); g.fill();
    g.beginPath(); g.moveTo(x + w + 9, gt.y); g.lineTo(x + w + 5, gt.y - 4); g.lineTo(x + w + 5, gt.y + 4); g.fill();
  }
}

function drawFort(g, b, t) {
  const k = b.fortHp / b.fortMax;
  const shake = b.fortFlash * 1.6;
  const ox = (Math.random() - 0.5) * shake, oy = (Math.random() - 0.5) * shake;
  g.save(); g.translate(ox, oy);
  const x0 = 70, x1 = LANE_W - 70, top = 14, front = FORT_Y;
  // towers
  for (const tx of [x0 - 16, x1 + 16]) {
    g.fillStyle = PAL.fortD; rr(g, tx - 22, top - 6, 44, front - top + 8, 6); g.fill();
    g.fillStyle = PAL.fort; rr(g, tx - 22, top - 10, 44, 16, 4); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = PAL.fort; g.fillRect(tx - 20 + i * 15, top - 18, 9, 9); }
    g.fillStyle = '#FFD7EA'; rr(g, tx - 5, top + 16, 10, 16, 5); g.fill();
    // banner
    g.fillStyle = PAL.enemy; g.beginPath(); g.moveTo(tx, top - 28); g.lineTo(tx + 14, top - 24 + Math.sin(t * 4 + tx) * 2); g.lineTo(tx, top - 19); g.fill();
    g.fillStyle = '#fff'; g.fillRect(tx - 1, top - 30, 1.6, 14);
  }
  // wall
  g.fillStyle = PAL.fortD; g.fillRect(x0, top + 8, x1 - x0, front - top - 6);
  g.fillStyle = PAL.fort; g.fillRect(x0, top + 2, x1 - x0, 12);
  for (let x = x0 + 4; x < x1 - 8; x += 18) g.fillRect(x, top - 6, 10, 9);
  // bricks
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let r = 0; r < 4; r++) for (let x = x0 + (r % 2) * 9; x < x1 - 10; x += 18) g.fillRect(x + 1, top + 18 + r * 11, 15, 8);
  // gate in the middle
  g.fillStyle = '#1A1240'; g.beginPath(); g.moveTo(LANE_W / 2 - 24, front); g.lineTo(LANE_W / 2 - 24, front - 26); g.arc(LANE_W / 2, front - 26, 24, Math.PI, 0); g.lineTo(LANE_W / 2 + 24, front); g.closePath(); g.fill();
  g.strokeStyle = PAL.enemy; g.lineWidth = 2; g.stroke();
  // cracks as it weakens
  g.strokeStyle = 'rgba(20,10,40,.7)'; g.lineWidth = 1.6; g.lineCap = 'round';
  const cracks = [[110, 30, 124, 46, 118, 58], [250, 28, 238, 44, 246, 60], [150, 22, 160, 36], [205, 40, 214, 56, 206, 66], [96, 50, 108, 62]];
  const shown = Math.floor((1 - k) * (cracks.length + 0.99));
  for (let i = 0; i < shown; i++) { const c = cracks[i]; g.beginPath(); g.moveTo(c[0], c[1]); for (let j = 2; j < c.length; j += 2) g.lineTo(c[j], c[j + 1]); g.stroke(); }
  if (b.fortFlash > 0) { g.globalAlpha = b.fortFlash * 0.35; g.fillStyle = '#fff'; g.fillRect(x0 - 40, top - 20, x1 - x0 + 80, front - top + 22); g.globalAlpha = 1; }
  g.restore();
}

function drawCannon(g, b, skin, t) {
  const c = b.cannon;
  const x = c.x, y = CANNON_Y, rec = c.recoil * 4;
  // aim guide
  if (b.firing) {
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; g.setLineDash([3, 9]);
    g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x, FORT_Y + 10); g.stroke(); g.setLineDash([]);
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 16, 26, 7, 0, 0, 7); g.fill();
  // barrel
  g.fillStyle = skin.dark; rr(g, x - 8, y - 30 + rec, 16, 30, 5); g.fill();
  g.fillStyle = skin.color; rr(g, x - 6, y - 28 + rec, 12, 26, 4); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - 4, y - 26 + rec, 2.5, 20);
  // body
  g.fillStyle = '#3A3290'; rr(g, x - 24, y - 6, 48, 22, 10); g.fill();
  g.fillStyle = skin.color; g.beginPath(); g.arc(x, y, 15, Math.PI, 0); g.lineTo(x + 15, y + 6); g.lineTo(x - 15, y + 6); g.closePath(); g.fill();
  g.strokeStyle = skin.dark; g.lineWidth = 2; g.stroke();
  // champion charge ring on the cannon
  const k = b.champReady ? 1 : b.champ / b.st.champNeed;
  g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y + 2, 20, Math.PI * 0.9, Math.PI * 2.1); g.stroke();
  g.strokeStyle = b.champReady ? PAL.gold : '#fff'; g.beginPath(); g.arc(x, y + 2, 20, Math.PI * 0.9, Math.PI * 0.9 + Math.PI * 1.2 * k); g.stroke();
  if (b.champReady) drawCrown(g, x, y - 4 + Math.sin(t * 6) * 1.5);
  // muzzle flash
  if (c.recoil > 0.6) { g.fillStyle = 'rgba(255,240,180,.8)'; g.beginPath(); g.arc(x, y - 32, 5 * c.recoil, 0, 7); g.fill(); }
}
