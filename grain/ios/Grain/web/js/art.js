// Grain — drawing: buckets in every finish, frames, the hand hint.
import { SANDS } from './pictures.js';

export const BUCKETS = [
  { id: 'clay',     name: 'Clay pail',   price: 0,   note: 'Sun-dried and plain' },
  { id: 'tin',      name: 'Tin pail',    price: 120, note: 'Rivets and a shine' },
  { id: 'woven',    name: 'Woven basket', price: 220, note: 'Palm-leaf weave' },
  { id: 'copper',   name: 'Copper pot',  price: 340, note: 'A warm metal rim' },
  { id: 'painted',  name: 'Painted pail', price: 480, note: 'Hand-dotted band' },
  { id: 'speckled', name: 'Speckled pot', price: 650, note: 'Glazed with flecks' }
];
export const FRAMES = [
  { id: 'drift',  name: 'Driftwood',  price: 0,   a: '#D9C3A5', b: '#B89E7E', line: '#9E8466' },
  { id: 'terra',  name: 'Terracotta', price: 200, a: '#D9896C', b: '#B5654B', line: '#94503B' },
  { id: 'brass',  name: 'Brass',      price: 380, a: '#E2C27A', b: '#B8964D', line: '#8E7034' },
  { id: 'indigo', name: 'Indigo',     price: 560, a: '#7E8DB8', b: '#5A6894', line: '#465277' }
];

export function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function shadeHex(h, k) {
  const [r, g, b] = hexRgb(h);
  const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export const MARKS = ['circle', 'square', 'tri', 'plus', 'diamond', 'bar', 'ring', 'x', 'dot2', 'wave', 'star', 'half', 'chev', 'moon', 'drop', 'hex'];
export function drawMark(c, i, x, y, s, col) {
  c.save(); c.translate(x, y); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = s * 0.28; c.lineCap = 'round';
  c.beginPath();
  switch (MARKS[i % MARKS.length]) {
    case 'circle': c.arc(0, 0, s * 0.5, 0, 7); c.fill(); break;
    case 'square': c.fillRect(-s * 0.45, -s * 0.45, s * 0.9, s * 0.9); break;
    case 'tri': c.moveTo(0, -s * 0.55); c.lineTo(s * 0.55, s * 0.45); c.lineTo(-s * 0.55, s * 0.45); c.fill(); break;
    case 'plus': c.moveTo(-s * 0.5, 0); c.lineTo(s * 0.5, 0); c.moveTo(0, -s * 0.5); c.lineTo(0, s * 0.5); c.stroke(); break;
    case 'diamond': c.moveTo(0, -s * 0.6); c.lineTo(s * 0.45, 0); c.lineTo(0, s * 0.6); c.lineTo(-s * 0.45, 0); c.fill(); break;
    case 'bar': c.fillRect(-s * 0.55, -s * 0.16, s * 1.1, s * 0.32); break;
    case 'ring': c.arc(0, 0, s * 0.42, 0, 7); c.stroke(); break;
    case 'x': c.moveTo(-s * 0.4, -s * 0.4); c.lineTo(s * 0.4, s * 0.4); c.moveTo(s * 0.4, -s * 0.4); c.lineTo(-s * 0.4, s * 0.4); c.stroke(); break;
    case 'dot2': c.arc(-s * 0.28, 0, s * 0.22, 0, 7); c.arc(s * 0.28, 0, s * 0.22, 0, 7); c.fill(); break;
    case 'wave': c.moveTo(-s * 0.55, 0); c.quadraticCurveTo(-s * 0.27, -s * 0.4, 0, 0); c.quadraticCurveTo(s * 0.27, s * 0.4, s * 0.55, 0); c.stroke(); break;
    case 'star': for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? s * 0.25 : s * 0.6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); break;
    case 'half': c.arc(0, 0, s * 0.5, Math.PI, 0); c.fill(); break;
    case 'chev': c.moveTo(-s * 0.45, -s * 0.2); c.lineTo(0, s * 0.25); c.lineTo(s * 0.45, -s * 0.2); c.stroke(); break;
    case 'moon': c.arc(0, 0, s * 0.5, 0.6, Math.PI * 2 - 0.6); c.fill(); break;
    case 'drop': c.moveTo(0, -s * 0.6); c.quadraticCurveTo(s * 0.55, s * 0.1, 0, s * 0.5); c.quadraticCurveTo(-s * 0.55, s * 0.1, 0, -s * 0.6); c.fill(); break;
    default: for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.lineTo(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5); } c.fill();
  }
  c.restore();
}

export function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

const SERIF = 'ui-serif, "New York", "Iowan Old Style", Georgia, "Lora", serif';
export const FONT = n => `600 ${n}px ${SERIF}`;

/**
 * A bucket standing with its base centred at (x, y).
 * o: { left (number shown), fill 0..1, hidden, marks (index or -1), skin, alpha, lid }
 */
export function drawBucket(c, x, y, w, h, key, o = {}) {
  const hex = SANDS[key] ? SANDS[key].hex : '#CFC3B4';
  const top = y - h, tw = w, bw = w * 0.74;
  c.save();
  if (o.alpha != null) c.globalAlpha = o.alpha;
  c.fillStyle = 'rgba(74,59,69,.16)'; c.beginPath(); c.ellipse(x, y + 1, bw * 0.6, 4, 0, 0, 7); c.fill();
  // handle
  c.strokeStyle = o.skin === 'copper' ? '#B0683E' : o.skin === 'tin' ? '#9AA3A8' : '#8B7766';
  c.lineWidth = 2.2; c.beginPath(); c.ellipse(x, top + 2, tw * 0.42, h * 0.45, 0, Math.PI, 0); c.stroke();
  if (o.hidden) {
    // linen cloth over the bucket
    c.fillStyle = '#F2E8D8';
    c.beginPath(); c.moveTo(x - tw / 2 - 3, top + 6); c.quadraticCurveTo(x, top - 12, x + tw / 2 + 3, top + 6);
    c.lineTo(x + bw / 2 + 4, y); c.quadraticCurveTo(x, y + 4, x - bw / 2 - 4, y); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(140,120,100,.35)'; c.lineWidth = 1.2;
    for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * 9, top + 2); c.quadraticCurveTo(x + k * 12, top + h * 0.5, x + k * 8, y - 2); c.stroke(); }
    c.fillStyle = '#9E8466'; c.font = FONT(18); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, top + h * 0.55);
    c.restore(); return;
  }
  // body
  const body = () => { c.beginPath(); c.moveTo(x - tw / 2, top + 4); c.lineTo(x + tw / 2, top + 4); c.lineTo(x + bw / 2, y - 2);
    c.quadraticCurveTo(x, y + 2, x - bw / 2, y - 2); c.closePath(); };
  const g = c.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
  const skin = o.skin || 'clay';
  g.addColorStop(0, shadeHex(hex, -0.12)); g.addColorStop(0.35, shadeHex(hex, skin === 'tin' || skin === 'speckled' ? 0.35 : 0.12));
  g.addColorStop(1, shadeHex(hex, -0.2));
  body(); c.fillStyle = g; c.fill();
  c.save(); body(); c.clip();
  if (skin === 'tin') {
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - tw * 0.22, top, 4, h);
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x - tw / 2, top + h * 0.55, tw, 2);
    c.fillStyle = 'rgba(255,255,255,.7)'; [-0.3, 0, 0.3].forEach(f => { c.beginPath(); c.arc(x + f * tw, top + 9, 1.3, 0, 7); c.fill(); });
  } else if (skin === 'woven') {
    c.strokeStyle = 'rgba(80,55,30,.28)'; c.lineWidth = 1.4;
    for (let yy = top + 8; yy < y; yy += 5) { c.beginPath(); c.moveTo(x - tw / 2, yy); c.lineTo(x + tw / 2, yy); c.stroke(); }
    for (let xx = x - tw / 2; xx < x + tw / 2; xx += 6) { c.beginPath(); c.moveTo(xx, top); c.lineTo(xx + 2, y); c.stroke(); }
  } else if (skin === 'copper') {
    c.fillStyle = 'rgba(176,104,62,.85)'; c.fillRect(x - tw / 2, y - 7, tw, 6);
  } else if (skin === 'painted') {
    c.fillStyle = 'rgba(255,252,245,.85)'; c.fillRect(x - tw / 2, top + h * 0.62, tw, 6);
    c.fillStyle = shadeHex(hex, -0.35);
    for (let xx = x - tw / 2 + 4; xx < x + tw / 2; xx += 6) { c.beginPath(); c.arc(xx, top + h * 0.62 + 3, 1.4, 0, 7); c.fill(); }
  } else if (skin === 'speckled') {
    c.fillStyle = 'rgba(74,59,69,.35)';
    for (let k = 0; k < 14; k++) { const a = (k * 2.39) % 1, b = (k * 0.618) % 1; c.beginPath(); c.arc(x - tw / 2 + a * tw, top + 6 + b * (h - 8), 0.9, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x - tw * 0.2, top + h * 0.4, 3, h * 0.25, 0.1, 0, 7); c.fill();
  } else {
    c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x - tw / 2, y - 9, tw, 9);
  }
  c.restore();
  // rim and the sand inside
  c.fillStyle = skin === 'copper' ? '#C47A4A' : skin === 'tin' ? '#C9D0D4' : shadeHex(hex, 0.3);
  c.beginPath(); c.ellipse(x, top + 4, tw / 2 + 1.5, 4.5, 0, 0, 7); c.fill();
  c.fillStyle = shadeHex(hex, -0.4); c.beginPath(); c.ellipse(x, top + 4, tw / 2 - 2, 3, 0, 0, 7); c.fill();
  if (o.fill > 0) {
    const m = Math.min(1, o.fill);
    c.fillStyle = hex; c.beginPath(); c.ellipse(x, top + 4, (tw / 2 - 2) * (0.5 + m * 0.5), 3 * (0.6 + m * 0.4), 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x - (tw / 2 - 3), top + 4); c.quadraticCurveTo(x, top + 4 - m * 12, x + (tw / 2 - 3), top + 4); c.fill();
  }
  if (o.left != null) {
    c.font = FONT(o.small ? 12 : 14); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3; c.strokeStyle = shadeHex(hex, -0.45); c.strokeText(String(o.left), x, top + h * 0.58);
    c.fillStyle = '#FFFCF6'; c.fillText(String(o.left), x, top + h * 0.58);
  }
  if (o.marks != null && o.marks >= 0) drawMark(c, o.marks, x + tw * 0.3, top + h * 0.3, 7, 'rgba(255,255,255,.9)');
  c.restore();
}

export function drawHand(c, x, y, t) {
  const press = (Math.sin(t * 6) + 1) / 2;
  c.save(); c.translate(x + 6, y + 8 + press * 6); c.rotate(-0.35);
  c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(-6, -10, 16 + press * 5, 0, 7); c.fill();
  c.fillStyle = '#FBE6D3'; c.strokeStyle = '#4A3B45'; c.lineWidth = 2.2; c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-4, -16); c.quadraticCurveTo(-4, -24, 1, -24); c.quadraticCurveTo(6, -24, 6, -16);
  c.lineTo(6, 0); c.quadraticCurveTo(12, -4, 16, 0); c.quadraticCurveTo(22, -1, 23, 6);
  c.quadraticCurveTo(28, 6, 28, 13); c.lineTo(27, 26); c.quadraticCurveTo(25, 38, 12, 40);
  c.lineTo(2, 40); c.quadraticCurveTo(-8, 38, -12, 28); c.lineTo(-18, 14);
  c.quadraticCurveTo(-19, 8, -13, 8); c.lineTo(-4, 16); c.closePath();
  c.fill(); c.stroke();
  c.restore();
}

/** A small picture thumbnail drawn from pixel data (for the gallery). */
export function drawPicture(c, pic, x, y, size, mode = 'full') {
  const n = Math.max(pic.rows.length, ...pic.rows.map(r => r.length)), px = size / n;
  for (let yy = 0; yy < n; yy++) {
    const row = pic.rows[yy] || pic.rows[pic.rows.length - 1];
    for (let xx = 0; xx < n; xx++) {
      const key = pic.legend[row[xx] || row[row.length - 1]];
      let col = SANDS[key].hex;
      if (mode === 'ghost') { const [r, g, b] = hexRgb(col); const l = Math.round((r + g + b) / 3); const v = 200 + Math.round((l - 128) * 0.25); col = `rgb(${v + 6},${v},${v - 8})`; }
      c.fillStyle = col; c.fillRect(Math.floor(x + xx * px), Math.floor(y + yy * px), Math.ceil(px), Math.ceil(px));
    }
  }
}
