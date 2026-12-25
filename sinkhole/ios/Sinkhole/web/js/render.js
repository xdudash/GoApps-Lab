// Sinkhole — drawing. A flat isometric town: every object is a prism lifted
// up and slightly to the right, lit from the upper left, with a hard shadow
// on the ground. The hole is a cut in that ground, so everything that falls
// in is drawn behind its near rim.
import { PITCH, ROAD } from './world.js';

export const K = 0.8;          // depth squash of the ground plane
const HX = 0.2, HY = 0.66;     // how far one unit of height lifts a point

/* ------------------------------------------------------------------ skins */
export const SKINS = [
  { id: 'ink',     name: 'Ink',      price: 0,    rim: '#2B2350', rim2: '#5A4E9A', inner: '#1A1433', swirl: '#4C3F8F' },
  { id: 'lava',    name: 'Magma',    price: 150,  rim: '#FF6A3D', rim2: '#FFC25A', inner: '#3A0B06', swirl: '#FF8A3D' },
  { id: 'toxic',   name: 'Slime',    price: 250,  rim: '#62E36B', rim2: '#C6FF7A', inner: '#05260F', swirl: '#3FCB5B' },
  { id: 'ocean',   name: 'Tide',     price: 350,  rim: '#33BDE8', rim2: '#A8ECFF', inner: '#032338', swirl: '#2A9CD0' },
  { id: 'candy',   name: 'Candy',    price: 450,  rim: '#FF6FA8', rim2: '#FFFFFF', inner: '#3B0A24', swirl: '#FF9CC6', stripes: true },
  { id: 'galaxy',  name: 'Galaxy',   price: 600,  rim: '#8D7BFF', rim2: '#E3DCFF', inner: '#0B0930', swirl: '#6A56F0', stars: true },
  { id: 'gold',    name: 'Gilded',   price: 800,  rim: '#F7C948', rim2: '#FFF1B8', inner: '#2A1C03', swirl: '#E0A92A', sparkle: true },
  { id: 'prism',   name: 'Prism',    price: 1100, rim: '#FF5E5B', rim2: '#FFFFFF', inner: '#120E24', swirl: '#FFFFFF', rainbow: true },
  { id: 'void',    name: 'Void',     price: 1500, rim: '#FFFFFF', rim2: '#B9B2FF', inner: '#000000', swirl: '#2A2550', pulse: true }
];

/* ------------------------------------------------------------- colours */
const cache = new Map();
export function shade(hex, f) {
  const k = hex + f;
  if (cache.has(k)) return cache.get(k);
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  const v = `rgb(${r | 0},${g | 0},${b | 0})`;
  cache.set(k, v);
  return v;
}

/* ----------------------------------------------------------- the camera */
export function makeView(c, w, h) {
  return { c, w, h, cx: 0, cy: 0, z: 1, t: 0 };
}
export function P(v, x, y, hh = 0) {
  return [(x - v.cx + hh * HX) * v.z + v.w / 2, ((y - v.cy) * K - hh * HY) * v.z + v.h / 2];
}

function poly(c, pts) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

/* --------------------------------------------------------------- ground */
const BLOCK_GROUND = {
  park: '#B4DC9E', plaza: null, lot: '#A7A4B9', yard: '#CEC7BA', houses: null,
  shops: null, flats: null, tower: null
};
export function drawGround(v, world) {
  const c = v.c, T = world.theme;
  // beyond the town: open country with a scatter of trees, so a small town
  // on a tall screen never sits in an empty void
  c.fillStyle = T.ground;
  c.fillRect(0, 0, v.w, v.h);
  if (!world.deco) {
    world.deco = [];
    let k = world.seed >>> 0;
    const rnd = () => { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; return k / 4294967296; };
    for (let i = 0; i < 420; i++) {
      const x = -700 + rnd() * (world.W + 1400), y = -900 + rnd() * (world.H + 1800);
      if (x > -30 && x < world.W + 30 && y > -30 && y < world.H + 30) continue;
      world.deco.push({ x, y, r: 7 + rnd() * 9, col: ['#4FA36B', '#5DB37A', '#3F9467', '#79BF6B'][i % 4] });
    }
    world.deco.sort((a, b) => a.y - b.y);
  }
  for (const d of world.deco) {
    const [x, y] = P(v, d.x, d.y, d.r * 1.6);
    const r = d.r * v.z;
    if (x < -r || x > v.w + r || y < -r * 3 || y > v.h + r * 3) continue;
    c.fillStyle = 'rgba(40,30,70,.12)';
    c.beginPath(); c.ellipse(x + r * 0.5, y + r * 1.6, r, r * 0.6, 0, 0, 7); c.fill();
    c.fillStyle = shade(d.col, -0.12); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.fillStyle = shade(d.col, 0.22); c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 7); c.fill();
  }
  // the map itself is road; blocks sit on top
  let a = P(v, 0, 0), b = P(v, world.W, world.H);
  c.fillStyle = T.road;
  c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  const z = v.z;
  // lane dashes
  c.fillStyle = 'rgba(255,247,226,.55)';
  const dash = 14 * z, gap = 12 * z;
  for (const r of world.roads) {
    if (r.dir === 'v') {
      const [sx] = P(v, r.x + r.w / 2, 0);
      if (sx < -10 || sx > v.w + 10) continue;
      const [, y0] = P(v, 0, 0), [, y1] = P(v, 0, world.H);
      const st = Math.max(y0, -dash) - ((Math.max(y0, -dash) - y0) % (dash + gap));
      for (let y = st; y < Math.min(y1, v.h); y += dash + gap) c.fillRect(sx - 1.2 * z, y, 2.4 * z, dash * K);
    } else {
      const [, sy] = P(v, 0, r.y + r.h / 2);
      if (sy < -10 || sy > v.h + 10) continue;
      const [x0] = P(v, 0, 0), [x1] = P(v, world.W, 0);
      const st = Math.max(x0, -dash) - ((Math.max(x0, -dash) - x0) % (dash + gap));
      for (let x = st; x < Math.min(x1, v.w); x += dash + gap) c.fillRect(x, sy - 1 * z, dash, 2 * z);
    }
  }
  for (const bl of world.blocks) {
    a = P(v, bl.x, bl.y); b = P(v, bl.x + bl.w, bl.y + bl.h);
    if (b[0] < 0 || a[0] > v.w || b[1] < 0 || a[1] > v.h) continue;
    // kerb, pavement, then the block's own ground
    c.fillStyle = shade(T.walk, -0.22);
    c.fillRect(a[0], a[1] + 2 * z, b[0] - a[0], b[1] - a[1]);
    c.fillStyle = T.walk;
    c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    const ia = P(v, bl.x + 10, bl.y + 10), ib = P(v, bl.x + bl.w - 10, bl.y + bl.h - 10);
    const g = BLOCK_GROUND[bl.kind] || (bl.kind === 'houses' ? T.ground : T.plaza);
    c.fillStyle = g;
    c.fillRect(ia[0], ia[1], ib[0] - ia[0], ib[1] - ia[1]);
    const iw = ib[0] - ia[0], ih = ib[1] - ia[1];
    if (bl.kind === 'park') {
      c.fillStyle = '#E9DDB8';
      c.fillRect(ia[0] + iw / 2 - 5 * z, ia[1], 10 * z, ih);
      c.fillRect(ia[0], ia[1] + ih / 2 - 4 * z, iw, 8 * z);
    } else if (bl.kind === 'lot') {
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = Math.max(1, 1.2 * z);
      c.beginPath();
      const inner = bl.w - 20, sp = (inner - 36) / 5;
      for (let j = 0; j < 3; j++) for (let i = 0; i <= 6; i++) {
        const lx = bl.x + 10 + 18 + (i - 0.5) * sp, ly = bl.y + 10 + 30 + j * (inner - 60) / 2;
        const p0 = P(v, lx, ly - 9), p1 = P(v, lx, ly + 9);
        c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]);
      }
      c.stroke();
    } else if (bl.kind === 'yard') {
      c.strokeStyle = 'rgba(245,190,60,.7)'; c.lineWidth = Math.max(1, 2 * z);
      c.strokeRect(ia[0] + 6 * z, ia[1] + 6 * z, iw - 12 * z, ih - 12 * z);
    } else if (bl.kind === 'plaza' || bl.kind === 'shops' || bl.kind === 'flats' || bl.kind === 'tower') {
      c.strokeStyle = 'rgba(120,100,80,.08)'; c.lineWidth = 1;
      c.beginPath();
      for (let i = 1; i < 8; i++) { const x = ia[0] + iw * i / 8; c.moveTo(x, ia[1]); c.lineTo(x, ib[1]); }
      for (let i = 1; i < 8; i++) { const y = ia[1] + ih * i / 8; c.moveTo(ia[0], y); c.lineTo(ib[0], y); }
      c.stroke();
    }
  }
}

/* ------------------------------------------------------------- shadows */
export function drawShadow(v, o) {
  if (o.kind === 'person' || o.h < 3) return;
  const c = v.c;
  const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y - o.d / 2, y1 = o.y + o.d / 2;
  const sx = o.h * 0.34, sy = o.h * 0.22;
  c.fillStyle = 'rgba(40,30,70,.16)';
  poly(c, [P(v, x0, y0), P(v, x1, y0), P(v, x1 + sx, y0 + sy), P(v, x1 + sx, y1 + sy),
           P(v, x0 + sx, y1 + sy), P(v, x0, y1)]);
  c.fill();
}

/* --------------------------------------------------------------- prisms */
function prism(v, x0, y0, x1, y1, h0, h1, col, topCol) {
  const c = v.c;
  // left face
  c.fillStyle = shade(col, -0.26);
  poly(c, [P(v, x0, y0, h0), P(v, x0, y1, h0), P(v, x0, y1, h1), P(v, x0, y0, h1)]); c.fill();
  // front face
  c.fillStyle = col;
  poly(c, [P(v, x0, y1, h0), P(v, x1, y1, h0), P(v, x1, y1, h1), P(v, x0, y1, h1)]); c.fill();
  // top
  c.fillStyle = topCol || shade(col, 0.3);
  poly(c, [P(v, x0, y0, h1), P(v, x1, y0, h1), P(v, x1, y1, h1), P(v, x0, y1, h1)]); c.fill();
}

function cylinder(v, x, y, r, h0, h1, col, topCol) {
  const c = v.c, z = v.z;
  const [bx, by] = P(v, x, y, h0), [tx, ty] = P(v, x, y, h1);
  const rx = r * z, ry = r * z * K;
  c.fillStyle = shade(col, -0.18);
  c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, Math.PI); c.lineTo(tx - rx, ty);
  c.ellipse(tx, ty, rx, ry, 0, Math.PI, 0, true); c.lineTo(bx + rx, by); c.fill();
  c.fillStyle = col;
  c.beginPath(); c.moveTo(bx - rx, by); c.lineTo(tx - rx, ty); c.lineTo(tx, ty); c.lineTo(bx, by); c.fill();
  c.fillStyle = topCol || shade(col, 0.28);
  c.beginPath(); c.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2); c.fill();
}

function windows(v, o, x0, x1, y1, h0, h1, rows, cols, lit) {
  const c = v.c;
  const fw = (x1 - x0), fh = h1 - h0;
  const ww = fw / cols * 0.5, wh = fh / rows * 0.48;
  c.fillStyle = lit;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const wx = x0 + fw * (i + 0.25) / cols, wy = h0 + fh * (j + 0.28) / rows;
    poly(c, [P(v, wx, y1, wy), P(v, wx + ww, y1, wy), P(v, wx + ww, y1, wy + wh), P(v, wx, y1, wy + wh)]);
    c.fill();
  }
}
function sideWindows(v, x0, y0, y1, h0, h1, rows, cols, lit) {
  const c = v.c;
  const fd = (y1 - y0), fh = h1 - h0;
  const wd = fd / cols * 0.5, wh = fh / rows * 0.48;
  c.fillStyle = lit;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const wy0 = y0 + fd * (i + 0.25) / cols, wz = h0 + fh * (j + 0.28) / rows;
    poly(c, [P(v, x0, wy0, wz), P(v, x0, wy0 + wd, wz), P(v, x0, wy0 + wd, wz + wh), P(v, x0, wy0, wz + wh)]);
    c.fill();
  }
}

/* ------------------------------------------------------------ objects */
export function drawObject(v, o, t) {
  const c = v.c;
  const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, y0 = o.y - o.d / 2, y1 = o.y + o.d / 2;
  const col = o.color;
  switch (o.kind) {
    case 'house': {
      const h = o.h, rh = Math.min(o.w, o.d) * 0.42, ym = o.y;
      prism(v, x0, y0, x1, y1, 0, h, col);
      // door and windows
      c.fillStyle = shade(col, -0.45);
      const dx = o.x - 2.5;
      poly(c, [P(v, dx, y1, 0), P(v, dx + 5, y1, 0), P(v, dx + 5, y1, 9), P(v, dx, y1, 9)]); c.fill();
      c.fillStyle = '#FFF4C9';
      for (const wx of [x0 + o.w * 0.14, x1 - o.w * 0.14 - 5]) {
        poly(c, [P(v, wx, y1, 10), P(v, wx + 5, y1, 10), P(v, wx + 5, y1, 15), P(v, wx, y1, 15)]); c.fill();
      }
      const roof = o.roof;
      c.fillStyle = shade(roof, -0.25);
      poly(c, [P(v, x0, y0, h), P(v, x1, y0, h), P(v, x1, ym, h + rh), P(v, x0, ym, h + rh)]); c.fill();
      c.fillStyle = shade(col, -0.12);
      poly(c, [P(v, x0, y0, h), P(v, x0, y1, h), P(v, x0, ym, h + rh)]); c.fill();
      c.fillStyle = roof;
      poly(c, [P(v, x0, y1, h), P(v, x1, y1, h), P(v, x1, ym, h + rh), P(v, x0, ym, h + rh)]); c.fill();
      c.strokeStyle = shade(roof, 0.25); c.lineWidth = Math.max(1, v.z);
      c.beginPath(); const r0 = P(v, x0, ym, h + rh), r1 = P(v, x1, ym, h + rh);
      c.moveTo(r0[0], r0[1]); c.lineTo(r1[0], r1[1]); c.stroke();
      break;
    }
    case 'flats': case 'tower': case 'shop': {
      prism(v, x0, y0, x1, y1, 0, o.h, col);
      const lit = o.kind === 'tower' ? 'rgba(225,245,255,.75)' : 'rgba(255,246,214,.8)';
      const rows = Math.max(1, Math.round(o.h / (o.kind === 'tower' ? 14 : 13)));
      const cols = Math.max(2, Math.round(o.w / 12));
      windows(v, o, x0, x1, y1, o.kind === 'shop' ? 13 : 4, o.h - 3, o.kind === 'shop' ? 1 : rows, cols, lit);
      sideWindows(v, x0, y0, y1, o.kind === 'shop' ? 13 : 4, o.h - 3, o.kind === 'shop' ? 1 : rows,
                  Math.max(2, Math.round(o.d / 14)), 'rgba(255,246,214,.35)');
      if (o.kind === 'shop') {
        // a striped awning and a dark shop window
        c.fillStyle = 'rgba(40,30,70,.55)';
        poly(c, [P(v, x0 + 3, y1, 2), P(v, x1 - 3, y1, 2), P(v, x1 - 3, y1, 10), P(v, x0 + 3, y1, 10)]); c.fill();
        const n = Math.max(3, Math.round(o.w / 6));
        for (let i = 0; i < n; i++) {
          c.fillStyle = i % 2 ? '#FFFFFF' : o.awning;
          const a0 = x0 + o.w * i / n, a1 = x0 + o.w * (i + 1) / n;
          poly(c, [P(v, a0, y1, 11), P(v, a1, y1, 11), P(v, a1, y1 + 5, 9), P(v, a0, y1 + 5, 9)]); c.fill();
        }
      }
      if (o.kind === 'tower') {
        prism(v, o.x - o.w * 0.18, o.y - o.d * 0.18, o.x + o.w * 0.12, o.y + o.d * 0.12, o.h, o.h + 10, '#C9CFE6');
        const [sx, sy] = P(v, o.x + o.w * 0.25, o.y - o.d * 0.25, o.h + 22);
        const [bx, by] = P(v, o.x + o.w * 0.25, o.y - o.d * 0.25, o.h);
        c.strokeStyle = '#5A5F7A'; c.lineWidth = Math.max(1, v.z * 1.2);
        c.beginPath(); c.moveTo(bx, by); c.lineTo(sx, sy); c.stroke();
        c.fillStyle = (t % 1.2) < 0.6 ? '#FF5E5B' : '#7A2A35';
        c.beginPath(); c.arc(sx, sy, Math.max(1.5, 2 * v.z), 0, 7); c.fill();
      } else if (o.kind === 'flats') {
        prism(v, x0 + o.w * 0.15, y0 + o.d * 0.2, x0 + o.w * 0.35, y0 + o.d * 0.4, o.h, o.h + 5, '#B8BCD0');
      }
      break;
    }
    case 'tree': {
      const r = o.w / 2;
      prism(v, o.x - 1.2, o.y - 1.2, o.x + 1.2, o.y + 1.2, 0, o.h * 0.5, '#8A5A3B');
      const [cx, cy] = P(v, o.x, o.y, o.h * 0.62);
      c.fillStyle = shade(col, -0.15);
      c.beginPath(); c.arc(cx, cy, r * v.z, 0, 7); c.fill();
      c.fillStyle = col;
      c.beginPath(); c.arc(cx - r * v.z * 0.12, cy - r * v.z * 0.14, r * v.z * 0.84, 0, 7); c.fill();
      c.fillStyle = shade(col, 0.28);
      c.beginPath(); c.arc(cx - r * v.z * 0.35, cy - r * v.z * 0.38, r * v.z * 0.36, 0, 7); c.fill();
      break;
    }
    case 'bush': {
      const [cx, cy] = P(v, o.x, o.y, 3);
      c.fillStyle = shade(col, -0.12);
      c.beginPath(); c.ellipse(cx, cy, o.w / 2 * v.z, o.w / 2 * v.z * 0.8, 0, 0, 7); c.fill();
      c.fillStyle = shade(col, 0.2);
      c.beginPath(); c.arc(cx - o.w * 0.12 * v.z, cy - o.w * 0.12 * v.z, o.w * 0.22 * v.z, 0, 7); c.fill();
      break;
    }
    case 'person': {
      const step = Math.sin((o.step || 0) * 0.8) * 0.9;
      const [fx, fy] = P(v, o.x, o.y, 0);
      const z = v.z;
      c.strokeStyle = '#3B3456'; c.lineWidth = Math.max(1, 1.3 * z); c.lineCap = 'round';
      c.beginPath(); c.moveTo(fx - 0.8 * z, fy); c.lineTo(fx - 0.6 * z + step * z, fy - 3 * z);
      c.moveTo(fx + 0.8 * z, fy); c.lineTo(fx + 0.6 * z - step * z, fy - 3 * z); c.stroke();
      const [bx, by] = P(v, o.x, o.y, 3);
      c.fillStyle = col;
      c.beginPath(); c.ellipse(bx + 0.3 * z, by - 2.2 * z, 1.9 * z, 2.6 * z, 0, 0, 7); c.fill();
      c.fillStyle = '#F2C6A0';
      c.beginPath(); c.arc(bx + 0.6 * z, by - 6.2 * z, 1.6 * z, 0, 7); c.fill();
      if (o.panic > 0.2) {
        c.fillStyle = '#FFFFFF';
        c.font = `800 ${Math.max(7, 7 * z)}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.fillText('!', bx + 0.6 * z, by - 9.5 * z);
      }
      break;
    }
    case 'car': case 'bus': {
      const hb = o.kind === 'bus' ? o.h : 4;
      prism(v, x0, y0, x1, y1, 0.8, hb, col);
      if (o.kind === 'car') {
        const ix = o.w > o.d ? o.w * 0.22 : 0.6, iy = o.w > o.d ? 0.6 : o.d * 0.22;
        prism(v, x0 + ix, y0 + iy, x1 - ix, y1 - iy, hb, hb + 3, '#2F3550', shade(col, 0.15));
      } else {
        c.fillStyle = '#2F3550';
        poly(c, [P(v, x0 + 2, y1, 7), P(v, x1 - 2, y1, 7), P(v, x1 - 2, y1, 11), P(v, x0 + 2, y1, 11)]); c.fill();
      }
      break;
    }
    case 'lamp': {
      const [bx, by] = P(v, o.x, o.y, 0), [tx, ty] = P(v, o.x, o.y, o.h);
      c.strokeStyle = col; c.lineWidth = Math.max(1, 1.4 * v.z);
      c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
      c.fillStyle = '#FFE9A8';
      c.beginPath(); c.arc(tx, ty, Math.max(1.4, 2.2 * v.z), 0, 7); c.fill();
      break;
    }
    case 'fountain': {
      cylinder(v, o.x, o.y, o.w / 2, 0, 5, '#D8D2C6', '#BFE6F2');
      cylinder(v, o.x, o.y, o.w * 0.14, 5, 12, '#D8D2C6', '#E9F7FB');
      const [wx, wy] = P(v, o.x, o.y, 12 + Math.sin(t * 6) * 1.5);
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.beginPath(); c.arc(wx, wy, 2.2 * v.z, 0, 7); c.fill();
      break;
    }
    case 'statue': {
      prism(v, x0, y0, x1, y1, 0, 12, '#D6CFC1');
      prism(v, o.x - 3, o.y - 3, o.x + 3, o.y + 3, 12, 28, '#9AA4B5');
      const [hx, hy] = P(v, o.x, o.y, 32);
      c.fillStyle = '#9AA4B5'; c.beginPath(); c.arc(hx, hy, 3.2 * v.z, 0, 7); c.fill();
      break;
    }
    case 'kiosk': {
      prism(v, x0, y0, x1, y1, 0, o.h * 0.7, col);
      prism(v, x0 - 1.5, y0 - 1.5, x1 + 1.5, y1 + 1.5, o.h * 0.7, o.h, '#FFFFFF', shade(col, 0.35));
      break;
    }
    case 'container': {
      prism(v, x0, y0, x1, y1, 0, o.h, col);
      c.strokeStyle = shade(col, -0.3); c.lineWidth = Math.max(0.6, 0.8 * v.z);
      c.beginPath();
      const n = Math.max(3, Math.round(o.w / 4));
      for (let i = 1; i < n; i++) {
        const a = P(v, x0 + o.w * i / n, y1, 1), b = P(v, x0 + o.w * i / n, y1, o.h - 1);
        c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
      }
      c.stroke();
      if (o.h > 20) {
        c.strokeStyle = shade(col, -0.4);
        c.beginPath(); const a = P(v, x0, y1, o.h / 2), b = P(v, x1, y1, o.h / 2);
        c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      }
      break;
    }
    case 'forklift': {
      prism(v, x0, y0, x1, y1, 1, 6, col);
      prism(v, x0 + 1, y0 + 1, x1 - 1, y0 + o.d * 0.5, 6, 11, '#2F3550', shade(col, 0.2));
      prism(v, x0, y1, x1, y1 + 3, 0, 1.2, '#5A5F7A');
      break;
    }
    case 'cone': {
      const [bx, by] = P(v, o.x, o.y, 0), [tx, ty] = P(v, o.x, o.y, o.h);
      c.fillStyle = col;
      c.beginPath(); c.moveTo(bx - 2.2 * v.z, by); c.lineTo(bx + 2.2 * v.z, by); c.lineTo(tx, ty); c.fill();
      c.fillStyle = '#FFFFFF';
      c.fillRect((bx + tx) / 2 - 1.2 * v.z, (by + ty) / 2 - 0.6 * v.z, 2.4 * v.z, 1.2 * v.z);
      break;
    }
    case 'hydrant': case 'barrel': case 'pot': case 'bin': case 'post': {
      cylinder(v, o.x, o.y, o.w / 2, 0, o.h, col);
      if (o.kind === 'pot') {
        const [tx, ty] = P(v, o.x, o.y, o.h + 2);
        c.fillStyle = '#5DB37A'; c.beginPath(); c.arc(tx, ty, o.w * 0.45 * v.z, 0, 7); c.fill();
      }
      break;
    }
    case 'bike': {
      const [a0, a1] = P(v, x0 + 1, o.y, 2.2), [b0, b1] = P(v, x1 - 1, o.y, 2.2);
      c.strokeStyle = '#2F3550'; c.lineWidth = Math.max(0.8, 0.9 * v.z);
      c.beginPath(); c.arc(a0, a1, 2.2 * v.z, 0, 7); c.moveTo(b0 + 2.2 * v.z, b1); c.arc(b0, b1, 2.2 * v.z, 0, 7); c.stroke();
      c.strokeStyle = col; c.lineWidth = Math.max(1, 1.3 * v.z);
      c.beginPath(); c.moveTo(a0, a1); c.lineTo((a0 + b0) / 2, a1 - 3 * v.z); c.lineTo(b0, b1); c.stroke();
      break;
    }
    default:
      prism(v, x0, y0, x1, y1, 0, o.h, col);
  }
}

/* ---------------------------------------------------------------- holes */
export function holeRim(v, h) {
  const [x, y] = P(v, h.x, h.y, 0);
  return { x, y, rx: h.r * v.z, ry: h.r * v.z * K };
}

export function drawHole(c, x, y, rx, ry, skin, t, alpha = 1) {
  if (!(rx > 1.5) || !(ry > 1)) return;          // a hole shrinking to nothing as it is swallowed
  const S = typeof skin === 'number' ? SKINS[skin] || SKINS[0] : skin;
  c.save();
  c.globalAlpha = alpha;
  // soft lip on the ground
  c.fillStyle = 'rgba(30,20,60,.18)';
  c.beginPath(); c.ellipse(x, y + ry * 0.06, rx * 1.1, ry * 1.12, 0, 0, 7); c.fill();
  // the pit
  const g = c.createRadialGradient(x, y + ry * 0.25, rx * 0.05, x, y, rx);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.7, S.inner);
  g.addColorStop(1, shade(S.inner.length === 7 ? S.inner : '#120E24', 0.12));
  c.fillStyle = g;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
  // the far inner wall, lit, so the pit has depth
  c.save();
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.clip();
  c.fillStyle = S.swirl; c.globalAlpha = alpha * 0.32;
  c.beginPath(); c.ellipse(x, y - ry * 0.05, rx * 0.98, ry * 0.98, 0, Math.PI, 0);
  c.ellipse(x, y + ry * 0.42, rx * 0.9, ry * 0.62, 0, 0, Math.PI, true); c.fill();
  // swirl
  c.globalAlpha = alpha * 0.28;
  c.strokeStyle = S.swirl; c.lineWidth = Math.max(1, rx * 0.06);
  for (let i = 0; i < 3; i++) {
    const a = t * 1.6 + i * 2.09;
    c.beginPath(); c.ellipse(x, y + ry * 0.1, rx * (0.35 + i * 0.18), ry * (0.35 + i * 0.18), 0, a, a + 1.3); c.stroke();
  }
  if (S.stars || S.sparkle) {
    c.globalAlpha = alpha * 0.9;
    c.fillStyle = S.sparkle ? '#FFE79A' : '#FFFFFF';
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + t * (S.sparkle ? 0.8 : 0.3), d = 0.2 + ((i * 37) % 70) / 100;
      const tw = 0.5 + 0.5 * Math.sin(t * 4 + i);
      c.beginPath(); c.arc(x + Math.cos(a) * rx * d * 0.8, y + Math.sin(a) * ry * d * 0.8, Math.max(0.8, rx * 0.025 * (1 + tw)), 0, 7); c.fill();
    }
  }
  c.restore();
  // rim
  const lw = Math.max(2, rx * 0.085);
  c.globalAlpha = alpha;
  if (S.rainbow) {
    const n = 12;
    for (let i = 0; i < n; i++) {
      c.strokeStyle = `hsl(${(i * 30 + t * 90) % 360},85%,62%)`;
      c.lineWidth = lw;
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, i / n * 6.283, (i + 1.05) / n * 6.283); c.stroke();
    }
  } else if (S.stripes) {
    const n = 16;
    for (let i = 0; i < n; i++) {
      c.strokeStyle = i % 2 ? S.rim2 : S.rim; c.lineWidth = lw;
      const a = i / n * 6.283 + t * 0.6;
      c.beginPath(); c.ellipse(x, y, rx, ry, 0, a, a + 6.283 / n + 0.02); c.stroke();
    }
  } else {
    c.strokeStyle = S.rim; c.lineWidth = lw;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke();
    c.strokeStyle = S.rim2; c.lineWidth = Math.max(1, lw * 0.35);
    c.globalAlpha = alpha * (S.pulse ? 0.5 + 0.5 * Math.sin(t * 5) : 0.8);
    c.beginPath(); c.ellipse(x, y - lw * 0.2, rx - lw * 0.1, ry - lw * 0.1, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  }
  c.restore();
}

/** Clip to the part of the screen that is "inside" a hole: below the far
 *  rim, above the near one. What falls is drawn here, so it disappears
 *  behind the near rim as it sinks. */
function clipHole(c, x, y, rx, ry) {
  c.beginPath();
  c.moveTo(x - rx, y);
  c.ellipse(x, y, rx, ry, 0, Math.PI, 0, true);
  c.lineTo(x + rx, -4000);
  c.lineTo(x - rx, -4000);
  c.closePath();
  c.clip();
}

/* --------------------------------------------------------------- scene */
export function drawScene(v, sim, opts = {}) {
  const c = v.c, t = v.t, world = sim.world;
  drawGround(v, world);
  const margin = 140 / v.z;
  const vx0 = v.cx - v.w / 2 / v.z - margin, vx1 = v.cx + v.w / 2 / v.z + margin;
  const vy0 = v.cy - v.h / 2 / v.z / K - margin, vy1 = v.cy + v.h / 2 / v.z / K + margin * 3;
  const vis = [];
  for (const o of sim.objects) {
    if (o.state !== 0) continue;
    if (o.x < vx0 || o.x > vx1 || o.y < vy0 || o.y > vy1) continue;
    vis.push(o);
  }
  for (const o of vis) drawShadow(v, o);
  // holes, then what is falling into each, clipped to it
  for (const h of sim.holes) {
    if (!h.alive) {
      if (h.into && h.intoT < 0.6) {
        const p = h.intoT / 0.6, a = h.into;
        const [x, y] = P(v, a.x + h.ix * (1 - p), a.y + h.iy * (1 - p));
        drawHole(c, x, y, h.r * v.z * (1 - p), h.r * v.z * K * (1 - p), h.skin, t, 1 - p * 0.5);
      }
      continue;
    }
    const rim = holeRim(v, h);
    if (rim.x + rim.rx < -50 || rim.x - rim.rx > v.w + 50 || rim.y + rim.ry < -50 || rim.y - rim.ry > v.h + 400) continue;
    const pulse = h.pulse ? 1 + h.pulse * 0.06 : 1;
    const guard = h.spawnGuard > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 8)) : 1;
    drawHole(c, rim.x, rim.y, rim.rx * pulse, rim.ry * pulse, h.skin, t + h.id, guard);
  }
  for (const o of sim.falling) {
    const f = o.fall, h = f.h;
    const rim = holeRim(v, h);
    const p = Math.min(1, f.t / f.dur);
    const [bx, by] = P(v, o.x, o.y, 0);
    c.save();
    clipHole(c, rim.x, rim.y, rim.rx * 0.985, rim.ry * 0.985);
    c.translate(bx, by + p * p * (o.h * HY + o.d + 26) * v.z * 1.15);
    c.rotate(f.spin * p * 0.95);
    c.scale(1 - p * 0.25, 1 - p * 0.25);
    c.translate(-bx, -by);
    drawObject(v, o, t);
    c.restore();
  }
  // standing objects back to front
  vis.sort((a, b) => (a.y + a.d / 2) - (b.y + b.d / 2) || a.x - b.x);
  for (const o of vis) {
    if (o.wob > 0.02) {
      const [bx, by] = P(v, o.x, o.y, 0);
      const dir = Math.sign(o.wx - o.x) || 1;
      c.save();
      c.translate(bx, by);
      c.rotate(o.wob * (0.05 * dir + 0.045 * Math.sin(t * 28 + o.id)));
      c.translate(-bx, -by);
      drawObject(v, o, t);
      c.restore();
    } else drawObject(v, o, t);
  }
  if (opts.labels) drawLabels(v, sim, opts.player);
}

function drawLabels(v, sim, player) {
  const c = v.c;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const h of sim.holes) {
    if (!h.alive) continue;
    const [x, y] = P(v, h.x, h.y - h.r, 0);
    if (x < -60 || x > v.w + 60 || y < -40 || y > v.h + 40) continue;
    const me = h === player;
    const txt = me ? 'YOU' : h.name;
    c.font = `800 ${me ? 12 : 11}px system-ui, -apple-system, sans-serif`;
    const tw = c.measureText(txt).width + 14;
    const ly = y - 14;
    c.fillStyle = me ? '#FF5E5B' : 'rgba(43,35,80,.78)';
    roundRect(c, x - tw / 2, ly - 9, tw, 18, 9); c.fill();
    c.fillStyle = '#FFFFFF';
    c.fillText(txt, x, ly + 0.5);
  }
  // danger arrows: bigger holes just off screen
  if (!player || !player.alive) return;
  for (const h of sim.holes) {
    if (h === player || !h.alive || h.r < player.r * 1.18) continue;
    const [x, y] = P(v, h.x, h.y, 0);
    if (x > 0 && x < v.w && y > 0 && y < v.h) continue;
    const d = Math.hypot(h.x - player.x, h.y - player.y);
    if (d > 700) continue;
    const a = Math.atan2(y - v.h / 2, x - v.w / 2);
    const ex = v.w / 2 + Math.cos(a) * (v.w / 2 - 22), ey = v.h / 2 + Math.sin(a) * (v.h / 2 - 22);
    const px = Math.max(18, Math.min(v.w - 18, ex)), py = Math.max(70, Math.min(v.h - 90, ey));
    c.save(); c.translate(px, py); c.rotate(a);
    c.fillStyle = '#FF5E5B';
    c.beginPath(); c.moveTo(11, 0); c.lineTo(-7, -8); c.lineTo(-3, 0); c.lineTo(-7, 8); c.closePath(); c.fill();
    c.restore();
  }
}

/** Arrows to the last few things left in a solo town. */
export function drawLeftovers(v, sim, player) {
  const c = v.c;
  const left = [];
  for (const o of sim.objects) if (o.state === 0) { left.push(o); if (left.length > 14) return; }
  for (const o of left) {
    const [x, y] = P(v, o.x, o.y, o.h * 0.5);
    if (x > 8 && x < v.w - 8 && y > 60 && y < v.h - 60) {
      c.strokeStyle = 'rgba(255,94,91,.9)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 10 + Math.sin(v.t * 6) * 2, 0, 7); c.stroke();
      continue;
    }
    const a = Math.atan2(y - v.h / 2, x - v.w / 2);
    const px = Math.max(16, Math.min(v.w - 16, v.w / 2 + Math.cos(a) * v.w));
    const py = Math.max(80, Math.min(v.h - 100, v.h / 2 + Math.sin(a) * v.h));
    c.save(); c.translate(px, py); c.rotate(a);
    c.fillStyle = 'rgba(255,94,91,.95)';
    c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -7); c.lineTo(-2, 0); c.lineTo(-6, 7); c.closePath(); c.fill();
    c.restore();
  }
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

export { PITCH, ROAD };
