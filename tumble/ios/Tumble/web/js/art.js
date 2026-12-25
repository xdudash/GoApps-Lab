// Tumble — drawing: marbles in every finish, jars, the belt and the hand hint.
// Marbles are pre-rendered once per colour and finish into small sprites.

export const COLORS = [
  { name: 'Tomato', base: '#E8483A', dark: '#A8261C', light: '#FF9A86', mark: 'circle' },
  { name: 'Sky',    base: '#3A7DDB', dark: '#1F4C98', light: '#9CC4FF', mark: 'square' },
  { name: 'Butter', base: '#F4BF2A', dark: '#B9850A', light: '#FFE69A', mark: 'tri' },
  { name: 'Clover', base: '#3DAA58', dark: '#1F6E33', light: '#9BE3A8', mark: 'plus' },
  { name: 'Plum',   base: '#8C56CF', dark: '#56308E', light: '#CDB0F5', mark: 'diamond' },
  { name: 'Tangerine', base: '#F2832A', dark: '#B0520E', light: '#FFC08C', mark: 'bar' },
  { name: 'Bubblegum', base: '#EE6DA8', dark: '#B03872', light: '#FFB5D6', mark: 'heart' },
  { name: 'Lagoon', base: '#20B2AE', dark: '#0E716E', light: '#8FE8E3', mark: 'ring' }
];
export const GREY = { base: '#A7A39B', dark: '#6E6A62', light: '#E4E0D8' };

export const MARBLES = [
  { id: 'glass',  name: 'Glass',  price: 0,   note: 'Clear toy-box glass' },
  { id: 'swirl',  name: 'Swirl',  price: 120, note: 'A twist of colour inside' },
  { id: 'candy',  name: 'Candy',  price: 200, note: 'Glossy hard candy' },
  { id: 'pearl',  name: 'Pearl',  price: 320, note: 'Soft satin shine' },
  { id: 'gem',    name: 'Gem',    price: 480, note: 'Cut facets' },
  { id: 'planet', name: 'Planet', price: 650, note: 'Tiny worlds with rings' },
  { id: 'star',   name: 'Starry', price: 900, note: 'Speckled with stars' }
];
export const BELTS = [
  { id: 'rubber', name: 'Rubber',  price: 0,   belt: '#2F4A52', edge: '#1D3036', dimple: '#22373D', roller: '#C9B79C' },
  { id: 'maple',  name: 'Maple',   price: 250, belt: '#B9824E', edge: '#7E5330', dimple: '#9A6A3E', roller: '#E9D7B8' },
  { id: 'mint',   name: 'Mint',    price: 400, belt: '#7FCDB8', edge: '#4E9C88', dimple: '#68B6A1', roller: '#F6EEDD' },
  { id: 'berry',  name: 'Berry',   price: 550, belt: '#7A3B5C', edge: '#4F223A', dimple: '#64304C', roller: '#F1C9D9' }
];

const sprites = new Map();
let spriteScale = 2;
export function setSpriteScale(s) { if (s !== spriteScale) { spriteScale = s; sprites.clear(); } }

function markPath(c, mark, r) {
  c.beginPath();
  const s = r * 0.42;
  switch (mark) {
    case 'circle': c.arc(0, 0, s * 0.8, 0, 7); break;
    case 'square': c.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4); break;
    case 'tri': c.moveTo(0, -s); c.lineTo(s * 0.9, s * 0.7); c.lineTo(-s * 0.9, s * 0.7); c.closePath(); break;
    case 'plus': c.rect(-s, -s * 0.3, s * 2, s * 0.6); c.rect(-s * 0.3, -s, s * 0.6, s * 2); break;
    case 'diamond': c.moveTo(0, -s); c.lineTo(s * 0.8, 0); c.lineTo(0, s); c.lineTo(-s * 0.8, 0); c.closePath(); break;
    case 'bar': c.rect(-s, -s * 0.32, s * 2, s * 0.64); break;
    case 'heart': c.moveTo(0, s * 0.8); c.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.5, -s * 1.1, 0, -s * 0.35);
      c.bezierCurveTo(s * 0.5, -s * 1.1, s * 1.3, -s * 0.1, 0, s * 0.8); break;
    case 'ring': c.arc(0, 0, s * 0.85, 0, 7); c.arc(0, 0, s * 0.42, 0, 7, true); break;
  }
}
export function drawMark(c, mark, x, y, r, color = 'rgba(255,255,255,.92)') {
  c.save(); c.translate(x, y); c.fillStyle = color; markPath(c, mark, r); c.fill('evenodd'); c.restore();
}

/** The body of a marble, drawn at the origin, without the fixed highlight. */
function body(c, r, col, skin, seed) {
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  switch (skin) {
    case 'swirl': {
      g.addColorStop(0, col.light); g.addColorStop(1, col.base);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = r * 0.22; c.lineCap = 'round';
      c.beginPath(); for (let a = 0; a < 5.2; a += 0.2) { const rr = r * (0.15 + a * 0.15); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke();
      c.strokeStyle = col.dark; c.lineWidth = r * 0.14;
      c.beginPath(); for (let a = 0; a < 5.2; a += 0.2) { const rr = r * (0.15 + a * 0.15); c.lineTo(Math.cos(a + 3.1) * rr, Math.sin(a + 3.1) * rr); } c.stroke();
      c.restore(); break;
    }
    case 'candy': {
      g.addColorStop(0, col.light); g.addColorStop(0.5, col.base); g.addColorStop(1, col.dark);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = -2; i <= 2; i++) { c.save(); c.rotate(0.6); c.fillRect(i * r * 0.62 - r * 0.13, -r, r * 0.26, r * 2); c.restore(); }
      c.restore(); break;
    }
    case 'pearl': {
      const p = c.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.05, 0, 0, r * 1.05);
      p.addColorStop(0, '#FFFFFF'); p.addColorStop(0.35, col.light); p.addColorStop(1, col.base);
      c.fillStyle = p; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); break;
    }
    case 'gem': {
      c.fillStyle = col.base; c.beginPath();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill();
      c.fillStyle = col.light; c.beginPath();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; c.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); }
      c.closePath(); c.fill();
      c.strokeStyle = col.dark; c.lineWidth = r * 0.08;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8;
        c.beginPath(); c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(0, 0);
      for (let i = 0; i <= 3; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill();
      break;
    }
    case 'planet': {
      g.addColorStop(0, col.light); g.addColorStop(1, col.dark);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 0.82, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(0, 0, r * 0.82, 0, 7); c.clip();
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-r, -r * 0.25, r * 2, r * 0.18); c.fillRect(-r, r * 0.2, r * 2, r * 0.12);
      c.restore();
      c.strokeStyle = 'rgba(255,248,230,.95)'; c.lineWidth = r * 0.13;
      c.beginPath(); c.ellipse(0, 0, r * 1.0, r * 0.32, -0.35, 0, 7); c.stroke();
      break;
    }
    case 'star': {
      g.addColorStop(0, col.base); g.addColorStop(1, col.dark);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      let s = seed;
      const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      c.fillStyle = '#FFF6D8';
      for (let i = 0; i < 9; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * r * 0.8, z = r * (0.05 + rnd() * 0.08);
        c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, z, 0, 7); c.fill(); }
      break;
    }
    default: { // glass
      const gg = c.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.15, r * 0.1, r * 0.1, r * 1.05);
      gg.addColorStop(0, col.light); gg.addColorStop(0.55, col.base); gg.addColorStop(1, col.dark);
      c.fillStyle = gg; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(r * 0.25, r * 0.3, r * 0.45, 0, 7); c.fill();
    }
  }
}

/** Returns a sprite canvas for a marble: body rotates, highlight is drawn after. */
export function marbleSprite(ci, skin, r) {
  const k = `${ci}|${skin}|${r}`;
  let s = sprites.get(k);
  if (s) return s;
  const col = ci < 0 ? GREY : COLORS[ci];
  const pad = Math.ceil(r * 0.4), size = Math.ceil((r + pad) * 2 * spriteScale);
  s = document.createElement('canvas'); s.width = s.height = size;
  const c = s.getContext('2d');
  c.scale(spriteScale, spriteScale); c.translate(r + pad, r + pad);
  body(c, r, col, ci < 0 ? 'glass' : skin, 17 + ci * 31);
  if (ci < 0) { c.fillStyle = 'rgba(255,255,255,.95)'; c.font = `800 ${r * 1.15}px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, r * 0.08); }
  s._off = r + pad;
  sprites.set(k, s);
  return s;
}

export function drawMarble(c, x, y, r, ci, skin, rot = 0, marks = false, sx = 1, sy = 1) {
  const s = marbleSprite(ci, skin, r);
  // soft contact shadow
  c.fillStyle = 'rgba(40,24,10,.18)';
  c.beginPath(); c.ellipse(x + r * 0.15, y + r * 0.85, r * 0.8 * sx, r * 0.28, 0, 0, 7); c.fill();
  c.save(); c.translate(x, y); c.scale(sx, sy);
  if (rot && ci >= 0) c.rotate(rot);
  c.drawImage(s, -s._off, -s._off, s.width / spriteScale, s.height / spriteScale);
  if (rot && ci >= 0) c.rotate(-rot);
  if (marks && ci >= 0) drawMark(c, COLORS[ci].mark, 0, 0, r, 'rgba(255,255,255,.9)');
  // fixed highlight, so the marble reads as rolling under a light
  c.fillStyle = 'rgba(255,255,255,.78)';
  c.beginPath(); c.ellipse(-r * 0.36, -r * 0.42, r * 0.3, r * 0.19, -0.6, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.beginPath(); c.arc(r * 0.42, r * 0.38, r * 0.1, 0, 7); c.fill();
  c.restore();
}

export function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/** A jar, centred on x, with its top at y. state: 'shelf' | 'dock' | 'done'. */
export function drawJar(c, x, y, w, h, ci, o = {}) {
  const col = ci < 0 ? GREY : COLORS[ci];
  const neck = 9;
  c.save();
  if (o.alpha != null) c.globalAlpha = o.alpha;
  // shadow
  c.fillStyle = 'rgba(60,36,16,.16)';
  c.beginPath(); c.ellipse(x, y + h + 2, w * 0.5, 5, 0, 0, 7); c.fill();
  if (o.wrapped) {
    // kraft paper wrap with twine and a tag
    c.fillStyle = '#D9B98C'; rr(c, x - w / 2, y + 2, w, h - 2, 11); c.fill();
    c.strokeStyle = '#B48E5E'; c.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x - w / 2 + 3, y + i * h / 4); c.lineTo(x + w / 2 - 3, y + i * h / 4 + 3); c.stroke(); }
    c.strokeStyle = '#A0522D'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x, y + h); c.stroke();
    c.beginPath(); c.moveTo(x - w / 2, y + h * 0.42); c.lineTo(x + w / 2, y + h * 0.42); c.stroke();
    c.fillStyle = '#A0522D';
    c.beginPath(); c.ellipse(x - 6, y + 2, 7, 4, -0.4, 0, 7); c.ellipse(x + 6, y + 2, 7, 4, 0.4, 0, 7); c.fill();
    c.fillStyle = '#FFF8EC'; rr(c, x + 2, y + h * 0.52, 15, 13, 3); c.fill();
    c.fillStyle = '#8A6A44'; c.font = '800 11px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x + 9.5, y + h * 0.52 + 7);
    c.restore(); return;
  }
  // glass body
  const gx = x - w / 2, gy = y + neck;
  const glass = c.createLinearGradient(gx, 0, gx + w, 0);
  glass.addColorStop(0, 'rgba(255,255,255,.55)'); glass.addColorStop(0.5, 'rgba(235,246,250,.28)'); glass.addColorStop(1, 'rgba(200,220,228,.5)');
  c.fillStyle = glass; rr(c, gx, gy, w, h - neck, 12); c.fill();
  c.strokeStyle = 'rgba(90,110,120,.45)'; c.lineWidth = 1.4; rr(c, gx, gy, w, h - neck, 12); c.stroke();
  // label band with the jar's colour
  c.fillStyle = col.base; rr(c, gx + 3, y + h - 20, w - 6, 13, 5); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(gx + 6, y + h - 18, w - 12, 3);
  if (o.marks && ci >= 0) drawMark(c, col.mark, x, y + h - 13.5, 12, 'rgba(255,255,255,.95)');
  // marbles inside
  if (o.inside) o.inside();
  // glass shine on top of the marbles
  c.fillStyle = 'rgba(255,255,255,.5)'; rr(c, gx + 4, gy + 6, 5, h - neck - 30, 3); c.fill();
  // neck rim
  c.fillStyle = 'rgba(225,238,242,.9)'; rr(c, x - w / 2 + 3, y + 3, w - 6, neck, 4); c.fill();
  c.strokeStyle = 'rgba(90,110,120,.45)'; c.lineWidth = 1.2; rr(c, x - w / 2 + 3, y + 3, w - 6, neck, 4); c.stroke();
  // lid
  if (o.lid != null) {
    const ly = y - 4 - (1 - o.lid) * 40;
    c.globalAlpha *= Math.min(1, o.lid * 3);
    c.fillStyle = col.dark; rr(c, x - w / 2 + 1, ly + 3, w - 2, 11, 5); c.fill();
    c.fillStyle = col.base; rr(c, x - w / 2 + 1, ly, w - 2, 10, 5); c.fill();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x - w / 2 + 6, ly + 2, w - 12, 2.5);
  }
  c.restore();
}

/** The pointing hand used for hints. */
export function drawHand(c, x, y, t) {
  const press = (Math.sin(t * 6) + 1) / 2;
  c.save(); c.translate(x + 6, y + 8 + press * 6); c.rotate(-0.35);
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-6, -10, 16 + press * 5, 0, 7); c.fill();
  c.fillStyle = '#FFE2C6'; c.strokeStyle = '#5A3A22'; c.lineWidth = 2.6; c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-4, -16); c.quadraticCurveTo(-4, -24, 1, -24); c.quadraticCurveTo(6, -24, 6, -16);
  c.lineTo(6, 0); c.quadraticCurveTo(12, -4, 16, 0); c.quadraticCurveTo(22, -1, 23, 6);
  c.quadraticCurveTo(28, 6, 28, 13); c.lineTo(27, 26); c.quadraticCurveTo(25, 38, 12, 40);
  c.lineTo(2, 40); c.quadraticCurveTo(-8, 38, -12, 28); c.lineTo(-18, 14);
  c.quadraticCurveTo(-19, 8, -13, 8); c.lineTo(-4, 16); c.closePath();
  c.fill(); c.stroke();
  c.restore();
}
