// Rally — drawing. A sunny pastel city seen from above. People are cached
// sprites (one per colour, two walking frames) so hundreds of them cost one
// drawImage each.
import { CELL, STREET, line, sizeOf, radiusOf, evenLimit } from './sim.js';

export const PAL = {
  street: '#E6DED0', mark: '#F8F3EA', walk: '#F3ECE0', curb: '#D9CDB9',
  roofs: ['#F6C28B', '#A8D8C8', '#C9B8E8', '#F3E19A', '#F4A9A0'],
  grass: '#A6D98F', tree: '#5FAF6C', treeHi: '#7FC98A', water: '#8FD3F4',
  plaza: '#EFE5D5', neutral: '#B9B1A4', ink: '#22223B', danger: '#E5383B'
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

const SPR = 4;            // sprite pixels per world unit
const SW = 16;            // sprite size, world units
const FS = 1.3;           // figures are drawn a little larger than their spacing: a crowd reads as a mob
const cache = new Map();
function sprite(color, frame) {
  const key = color + frame;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = SW * SPR;
  const g = c.getContext('2d');
  g.scale(SPR, SPR);
  const cx = 8, cy = 8.6;
  // shadow
  g.fillStyle = 'rgba(40,30,60,0.16)';
  g.beginPath(); g.ellipse(cx + 0.8, cy + 3.6, 4.6, 2.2, 0, 0, 7); g.fill();
  // feet, alternating
  g.fillStyle = shade(color, -0.45);
  const f = frame ? 1 : -1;
  g.beginPath(); g.ellipse(cx - 1.6, cy + 2.6 + f * 0.9, 1.2, 1.4, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx + 1.6, cy + 2.6 - f * 0.9, 1.2, 1.4, 0, 0, 7); g.fill();
  // body: shoulders
  g.fillStyle = color;
  g.beginPath(); g.ellipse(cx, cy + 0.6, 3.7, 2.9, 0, 0, 7); g.fill();
  // head
  g.fillStyle = shade(color, 0.22);
  g.beginPath(); g.arc(cx, cy - 1.6, 2.6, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.arc(cx - 0.9, cy - 2.5, 0.9, 0, 7); g.fill();
  cache.set(key, c);
  return c;
}

/** Draws a leader's banner in world units, centred above (x, y). */
export function drawBanner(g, kind, color, x, y, s = 1, t = 0) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const dark = shade(color, -0.35);
  const pole = () => { g.strokeStyle = PAL.ink; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -15); g.stroke(); };
  const wave = Math.sin(t * 6) * 1.2;
  switch (kind) {
    case 'balloon':
      g.strokeStyle = PAL.ink; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(2 + wave, -8, 0, -14); g.stroke();
      g.fillStyle = color; g.beginPath(); g.ellipse(0, -19, 4.6, 5.6, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-1.6, -21, 1.2, 2, 0, 0, 7); g.fill();
      break;
    case 'cap':
      g.fillStyle = dark; g.beginPath(); g.ellipse(0, -4, 6, 2.2, 0, 0, 7); g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(0, -5, 4.6, Math.PI, 0); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -9.4, 1.2, 0, 7); g.fill();
      break;
    case 'star':
      pole(); g.fillStyle = color; g.strokeStyle = dark; g.lineWidth = 0.8;
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + wave * 0.04, r = i % 2 ? 2.6 : 6; g.lineTo(Math.cos(a) * r, -19 + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.stroke();
      break;
    case 'crown': case 'trophy':
      if (kind === 'trophy') {
        pole();
        g.fillStyle = color; g.strokeStyle = dark; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(-4.5, -24); g.lineTo(4.5, -24); g.quadraticCurveTo(4.5, -17, 0, -16.5); g.quadraticCurveTo(-4.5, -17, -4.5, -24); g.fill(); g.stroke();
        g.fillRect(-2.6, -16, 5.2, 1.6);
        g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-2.6, -23, 1.2, 4);
      } else {
        g.fillStyle = color; g.strokeStyle = dark; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(-5, -4); g.lineTo(-5.5, -11); g.lineTo(-2.5, -7.5); g.lineTo(0, -12); g.lineTo(2.5, -7.5); g.lineTo(5.5, -11); g.lineTo(5, -4); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -6.5, 1, 0, 7); g.fill();
      }
      break;
    case 'heart':
      pole(); g.fillStyle = color; g.strokeStyle = dark; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(0, -14.5);
      g.bezierCurveTo(-7, -19, -4, -25, 0, -21.5); g.bezierCurveTo(4, -25, 7, -19, 0, -14.5); g.fill(); g.stroke();
      break;
    case 'lantern':
      pole(); g.fillStyle = '#FFE08A'; g.globalAlpha = 0.35 + 0.15 * Math.sin(t * 4);
      g.beginPath(); g.arc(0, -18, 7, 0, 7); g.fill(); g.globalAlpha = 1;
      g.fillStyle = color; g.fillRect(-2.6, -21.5, 5.2, 7); g.fillStyle = '#FFE08A'; g.fillRect(-1.4, -20, 2.8, 4);
      break;
    default: // flag
      pole(); g.fillStyle = color;
      g.beginPath(); g.moveTo(0, -15); g.quadraticCurveTo(5, -16.5 + wave, 10, -13 + wave); g.lineTo(0, -10); g.closePath(); g.fill();
  }
  g.restore();
}

function drawBlock(g, b, t) {
  const x = b.x, y = b.y, w = b.w, h = b.h;
  // sidewalk
  g.fillStyle = PAL.curb; rr(g, x - 2, y - 2, w + 4, h + 4, 9); g.fill();
  g.fillStyle = PAL.walk; rr(g, x, y, w, h, 8); g.fill();
  if (b.kind === 'park') {
    g.fillStyle = PAL.grass; rr(g, x + 6, y + 6, w - 12, h - 12, 10); g.fill();
    g.strokeStyle = '#E8DCC2'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + 8, y + h * 0.7); g.quadraticCurveTo(x + w * 0.5, y + h * 0.35, x + w - 8, y + h * 0.55); g.stroke();
    for (const tr of b.trees) {
      g.fillStyle = 'rgba(40,60,40,.16)'; g.beginPath(); g.arc(tr.x + 3, tr.y + 3, tr.r, 0, 7); g.fill();
      g.fillStyle = PAL.tree; g.beginPath(); g.arc(tr.x, tr.y, tr.r, 0, 7); g.fill();
      g.fillStyle = PAL.treeHi; g.beginPath(); g.arc(tr.x - tr.r * 0.3, tr.y - tr.r * 0.3, tr.r * 0.5, 0, 7); g.fill();
    }
    return;
  }
  if (b.kind === 'plaza') {
    g.fillStyle = PAL.plaza; rr(g, x + 6, y + 6, w - 12, h - 12, 10); g.fill();
    g.strokeStyle = 'rgba(160,140,110,.18)'; g.lineWidth = 1;
    for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x + 6 + k * (w - 12) / 6, y + 6); g.lineTo(x + 6 + k * (w - 12) / 6, y + h - 6); g.stroke(); }
    const cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = '#D9CDB9'; g.beginPath(); g.arc(cx, cy, 20, 0, 7); g.fill();
    g.fillStyle = PAL.water; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.4;
    const ph = (t * 0.8) % 1;
    g.globalAlpha = 1 - ph; g.beginPath(); g.arc(cx, cy, 4 + ph * 11, 0, 7); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 2.4, 0, 7); g.fill();
    return;
  }
  // building: drop shadow to the south-east, then the roof
  const roof = PAL.roofs[b.tone];
  const ix = x + 7, iy = y + 7, iw = w - 14, ih = h - 14;
  const sh = b.height * 0.5;
  g.fillStyle = 'rgba(70,50,90,.14)';
  g.beginPath(); g.moveTo(ix + iw, iy + 4); g.lineTo(ix + iw + sh, iy + 4 + sh); g.lineTo(ix + iw + sh, iy + ih + sh); g.lineTo(ix + 4 + sh, iy + ih + sh); g.lineTo(ix + 4, iy + ih); g.closePath(); g.fill();
  g.fillStyle = shade(roof, -0.16); rr(g, ix, iy + 3, iw, ih, 6); g.fill();
  g.fillStyle = roof; rr(g, ix, iy, iw, ih - 1, 6); g.fill();
  g.strokeStyle = shade(roof, 0.35); g.lineWidth = 2; rr(g, ix + 5, iy + 5, iw - 10, ih - 11, 4); g.stroke();
  const dk = shade(roof, -0.2);
  switch (b.style) {
    case 0: g.fillStyle = dk; g.fillRect(ix + 16, iy + 16, 16, 12); g.fillRect(ix + iw - 32, iy + ih - 30, 14, 14);
      g.fillStyle = shade(roof, 0.45); g.fillRect(ix + 18, iy + 18, 12, 3); break;
    case 1: g.fillStyle = '#5B6C9A';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) g.fillRect(ix + 16 + c * 15, iy + 18 + r * 18, 12, 13);
      break;
    case 2: g.fillStyle = PAL.grass; rr(g, ix + 14, iy + 14, iw - 28, ih - 30, 8); g.fill();
      g.fillStyle = PAL.tree; g.beginPath(); g.arc(ix + iw / 2 - 10, iy + ih / 2 - 4, 7, 0, 7); g.arc(ix + iw / 2 + 12, iy + ih / 2 + 2, 6, 0, 7); g.fill(); break;
    default: // a round water tank with its lid
      g.fillStyle = 'rgba(70,50,90,.16)'; g.beginPath(); g.arc(ix + iw / 2 + 4, iy + ih / 2 + 4, 19, 0, 7); g.fill();
      g.fillStyle = dk; g.beginPath(); g.arc(ix + iw / 2, iy + ih / 2, 19, 0, 7); g.fill();
      g.fillStyle = shade(roof, 0.3); g.beginPath(); g.arc(ix + iw / 2, iy + ih / 2, 13, 0, 7); g.fill();
      g.fillStyle = dk; g.beginPath(); g.arc(ix + iw / 2, iy + ih / 2, 3, 0, 7); g.fill();
  }
}

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Draws one frame. view = { W, H, dpr, cam: {x, y, z}, t, fx, skin } */
export function drawWorld(g, round, view) {
  const { W, H, dpr, cam, t } = view;
  const z = cam.z;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#D8CDBB'; g.fillRect(0, 0, W, H);
  const sx = view.shakeX || 0, sy = view.shakeY || 0;
  g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z + sx), dpr * (H / 2 - cam.y * z + sy));
  const vx0 = cam.x - W / 2 / z - 40, vx1 = cam.x + W / 2 / z + 40;
  const vy0 = cam.y - H / 2 / z - 40, vy1 = cam.y + H / 2 / z + 40;
  const city = round.city;
  g.fillStyle = PAL.street; g.fillRect(0, 0, city.W, city.H);
  // lane markings
  g.strokeStyle = PAL.mark; g.lineWidth = 2.2; g.setLineDash([12, 12]);
  g.beginPath();
  for (let k = 0; k <= city.cols; k++) { const x = line(k); if (x < vx0 || x > vx1) continue; g.moveTo(x, Math.max(0, vy0)); g.lineTo(x, Math.min(city.H, vy1)); }
  for (let k = 0; k <= city.rows; k++) { const y = line(k); if (y < vy0 || y > vy1) continue; g.moveTo(Math.max(0, vx0), y); g.lineTo(Math.min(city.W, vx1), y); }
  g.stroke(); g.setLineDash([]);
  // zebra crossings beside each intersection
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (let j = 0; j <= city.rows; j++) for (let i = 0; i <= city.cols; i++) {
    const x = line(i), y = line(j);
    if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
    for (let s = -2; s <= 2; s++) {
      if (j < city.rows) g.fillRect(x - 3 + s * 9 - 2, y + STREET / 2 + 3, 5, 9);
      if (i < city.cols) g.fillRect(x + STREET / 2 + 3, y - 3 + s * 9 - 2, 9, 5);
    }
  }
  for (const b of city.blocks) {
    if (b.x + b.w + 30 < vx0 || b.x - 10 > vx1 || b.y + b.h + 30 < vy0 || b.y - 10 > vy1) continue;
    drawBlock(g, b, t);
  }
  // edge of the city
  g.strokeStyle = '#CBBFA9'; g.lineWidth = 8; g.strokeRect(-4, -4, city.W + 8, city.H + 8);

  // rush-hour stop
  if (round.rush) {
    const r = round.rush, k = (t * 1.6) % 1;
    g.strokeStyle = '#FF9F1C'; g.lineWidth = 3;
    g.globalAlpha = 1 - k; g.beginPath(); g.arc(r.x, r.y, 26 + k * 40, 0, 7); g.stroke(); g.globalAlpha = 1;
  }
  // power-ups
  for (const pu of round.powerups) drawPower(g, pu, t);

  // people: walkers first, then every crowd, smallest on top so you can read them
  const ppl = round.people;
  for (const p of ppl) {
    if (p.owner !== -1) continue;
    if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1) continue;
    const fr = (p.ph % 6.28) < 3.14 ? 0 : 1;
    if (p.spawnT !== undefined && p.spawnT < 1) g.globalAlpha = p.spawnT;
    g.drawImage(sprite(PAL.neutral, fr), p.x - 8 * FS, p.y - 9 * FS, SW * FS, SW * FS);
    g.globalAlpha = 1;
  }
  const order = round.crowds.filter(c => c.alive).sort((a, b) => sizeOf(b) - sizeOf(a));
  for (const c of order) {
    // reach ring when a megaphone is on
    if (c.boost.mega > 0) {
      g.strokeStyle = c.color; g.globalAlpha = 0.28; g.lineWidth = 3; g.setLineDash([6, 8]);
      g.beginPath(); g.arc(c.x, c.y, radiusOf(sizeOf(c)) + 52, t * 0.5, t * 0.5 + 6.283); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
    }
    const s0 = sprite(c.color, 0), s1 = sprite(c.color, 1);
    for (const p of c.members) {
      if (p.x < vx0 || p.x > vx1 || p.y < vy0 || p.y > vy1) continue;
      const spr = (p.ph % 6.28) < 3.14 ? s0 : s1;
      if (p.joinT < 1) {
        const k = FS * (1 + 0.6 * Math.sin(p.joinT * Math.PI));
        g.drawImage(spr, p.x - 8 * k, p.y - 9 * k, SW * k, SW * k);
      } else g.drawImage(spr, p.x - 8 * FS, p.y - 9 * FS, SW * FS, SW * FS);
    }
    // leader: larger, with a white ring and the banner
    const L = 2.1;
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(c.x, c.y + 5, 12, 6, 0, 0, 7); g.fill();
    g.strokeStyle = c.color; g.lineWidth = 2; g.stroke();
    const fr = (c.walk % 6.28) < 3.14 || !c.moving ? s0 : s1;
    g.drawImage(fr, c.x - 8 * L, c.y - 9 * L - 2, SW * L, SW * L);
    const banner = c.isPlayer ? view.skin.banner : 'flag';
    drawBanner(g, banner, c.color, c.x + (banner === 'flag' || banner === 'star' || banner === 'heart' || banner === 'lantern' || banner === 'trophy' ? 6 : 0), c.y - 10, 1.45, t + c.id);
  }

  view.fx.drawWorld(g);

  // screen space: tags, edge arrows
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const me = round.crowds[0];
  const mySize = sizeOf(me);
  for (const c of order) {
    const px = (c.x - cam.x) * z + W / 2 + sx, py = (c.y - cam.y) * z + H / 2 + sy;
    const n = sizeOf(c);
    const danger = !c.isPlayer && me.alive && n >= evenLimit(mySize);
    const prey = !c.isPlayer && me.alive && mySize >= evenLimit(n);
    const on = px > 12 && px < W - 12 && py > 70 && py < H - 20;
    if (on) {
      tag(g, px, py - 50 * Math.min(1.2, Math.max(0.7, z)) - 8, n, c, danger, prey, t);
    } else if (!c.isPlayer) {
      edgeArrow(g, W, H, px, py, c.color, n, danger);
    }
  }
  if (round.rush) {
    const px = (round.rush.x - cam.x) * z + W / 2, py = (round.rush.y - cam.y) * z + H / 2;
    if (px < 0 || px > W || py < 60 || py > H) edgeArrow(g, W, H, px, py, '#FF9F1C', null, false, 'RUSH');
  }
}

function tag(g, x, y, n, c, danger, prey, t) {
  const txt = String(n);
  g.font = '800 14px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  const w = Math.max(30, g.measureText(txt).width + 18), h = 22;
  const pulse = danger ? 1 + 0.08 * Math.sin(t * 10) : 1;
  g.save(); g.translate(x, y); g.scale(pulse, pulse);
  g.fillStyle = 'rgba(34,34,59,.18)'; rr(g, -w / 2, -h / 2 + 2, w, h, 11); g.fill();
  g.fillStyle = c.isPlayer ? c.color : danger ? PAL.ink : '#fff';
  rr(g, -w / 2, -h / 2, w, h, 11); g.fill();
  if (!c.isPlayer) { g.lineWidth = 2.5; g.strokeStyle = danger ? PAL.danger : c.color; g.stroke(); }
  g.fillStyle = c.isPlayer ? '#fff' : danger ? '#fff' : PAL.ink;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(txt, 0, 1);
  // a small arrow under a crowd you can take
  if (prey) { g.fillStyle = c.color; g.beginPath(); g.moveTo(-5, h / 2 + 1); g.lineTo(5, h / 2 + 1); g.lineTo(0, h / 2 + 7); g.fill(); }
  if (danger) { g.fillStyle = PAL.danger; g.beginPath(); g.arc(w / 2 - 1, -h / 2 + 1, 6, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '900 10px system-ui, sans-serif'; g.fillText('!', w / 2 - 1, -h / 2 + 1.5); }
  g.restore();
}

function edgeArrow(g, W, H, px, py, color, n, danger, label) {
  const cx = W / 2, cy = H / 2 + 20;
  const dx = px - cx, dy = py - cy;
  const mx = W / 2 - 26, my = H / 2 - 96;
  const k = Math.min(mx / Math.abs(dx || 1e-6), my / Math.abs(dy || 1e-6));
  const x = cx + dx * k, y = cy + dy * k;
  const a = Math.atan2(dy, dx);
  g.save(); g.translate(x, y);
  g.rotate(a);
  g.fillStyle = color; g.beginPath(); g.moveTo(24, 0); g.lineTo(12, -8); g.lineTo(12, 8); g.fill();
  g.rotate(-a);
  g.beginPath(); g.arc(0, 0, label ? 18 : 15, 0, 7);
  g.fillStyle = danger ? PAL.ink : color; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = danger ? PAL.danger : '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 ${label ? 10 : (n > 999 ? 9 : 11)}px ui-rounded, system-ui, sans-serif`;
  g.fillText(label || String(n), 0, 1);
  g.restore();
}

function drawPower(g, pu, t) {
  const bob = Math.sin(t * 3 + pu.x) * 2;
  g.fillStyle = 'rgba(40,30,60,.16)'; g.beginPath(); g.ellipse(pu.x, pu.y + 9, 9, 3.5, 0, 0, 7); g.fill();
  g.save(); g.translate(pu.x, pu.y - 4 + bob);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill();
  g.lineWidth = 2.5; g.strokeStyle = pu.kind === 'mega' ? '#FF9F1C' : '#3A86FF'; g.stroke();
  g.fillStyle = g.strokeStyle;
  if (pu.kind === 'mega') {
    // megaphone
    g.beginPath(); g.moveTo(-6, -3); g.lineTo(2, -7); g.lineTo(2, 7); g.lineTo(-6, 3); g.closePath(); g.fill();
    g.fillRect(-8, -3, 2.5, 6);
    g.lineWidth = 1.6; g.beginPath(); g.arc(3, 0, 5, -0.8, 0.8); g.stroke();
  } else {
    // sneaker
    g.beginPath(); g.moveTo(-7, 3); g.lineTo(-6, -4); g.lineTo(-1, -4); g.lineTo(1, -1); g.lineTo(7, 1); g.lineTo(7, 4); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.fillRect(-7, 3, 14, 1.6);
  }
  g.restore();
}

export function drawFigure(g, color, x, y, s = 1, frame = 0) {
  g.drawImage(sprite(color, frame), x - 8 * s, y - 9 * s, SW * s, SW * s);
}
