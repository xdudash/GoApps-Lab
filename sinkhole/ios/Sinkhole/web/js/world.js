// Sinkhole — the town builder. Everything a hole can swallow is placed here,
// from a seed, on a grid of blocks separated by roads.
//
// World units: x to the east, y to the south, h straight up. One block pitch
// is 250 units: a 44-unit road, then a 206-unit block with a 10-unit pavement.
import { mulberry32, tools } from './rng.js';

export const PITCH = 250, ROAD = 44, WALK = 10;

/* ---------------------------------------------------------------- palette */
export const PAL = {
  coral: '#FF8A6B', teal: '#45B3A6', butter: '#F5C862', lilac: '#A892E2',
  sky: '#78B6E6', mint: '#86D3A0', cream: '#F2ECE2', rose: '#F49AB4',
  brick: '#D9745A', slate: '#8A93B8', sand: '#E8C9A0', plum: '#7D6BC2'
};
const BUILD = ['coral', 'teal', 'butter', 'lilac', 'sky', 'mint', 'cream', 'rose', 'slate'];
const CARS = ['#FF5E5B', '#3E8EDE', '#F7B32B', '#FFFFFF', '#5BC08F', '#7D6BC2', '#2B2F45'];
const SHIRTS = ['#FF5E5B', '#3E8EDE', '#F7B32B', '#5BC08F', '#A892E2', '#FF9F43', '#2B2F45'];

export const THEMES = {
  town:     { name: 'Old Town',   ground: '#CFE5C0', road: '#6D6890', walk: '#EEE4D3', plaza: '#E7D7C0',
              mix: { houses: 5, park: 2, plaza: 2, lot: 2, shops: 3, flats: 1 } },
  park:     { name: 'Greenbelt',  ground: '#BFE0AE', road: '#6A7290', walk: '#EAE6D2', plaza: '#E4DDBF',
              mix: { park: 5, houses: 3, plaza: 2, lot: 1, shops: 1 } },
  docks:    { name: 'The Docks',  ground: '#D7D2C8', road: '#5F6478', walk: '#E8E2D6', plaza: '#DCCFB9',
              mix: { yard: 5, lot: 2, shops: 2, plaza: 1, flats: 1 } },
  downtown: { name: 'Downtown',   ground: '#D3DCCB', road: '#5E5A7E', walk: '#ECE6DA', plaza: '#E2D6C8',
              mix: { flats: 4, tower: 2, shops: 3, plaza: 2, lot: 2, park: 1 } }
};

/* --------------------------------------------------------------- objects */
let nextId = 1;
function obj(kind, x, y, w, d, h, color, extra = {}) {
  const o = { id: nextId++, kind, x, y, w, d, h, color,
              s: Math.max(w, d) / 2, m: 0, state: 0, vx: 0, vy: 0, wob: 0, ...extra };
  // Mass is footprint area, lightly weighted by height: a tower is worth more
  // than a car park of the same size. It is also what the hole grows by.
  o.m = Math.round(w * d * 0.34 * (1 + Math.min(h, 160) / 160) * 10) / 10;
  return o;
}

/* ------------------------------------------------------------ block kinds */
const B = {
  houses(T, x, y, w, h, out) {
    const cols = T.pick([2, 3]), rows = 2;
    const cw = w / cols, ch = h / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const lx = x + i * cw, ly = y + j * ch;
      const hw = T.r(cw * 0.48, cw * 0.66), hd = T.r(ch * 0.42, ch * 0.58);
      const hx = lx + cw / 2 + T.r(-4, 4), hy = ly + ch / 2 + (j === 0 ? -6 : 6);
      out.push(obj('house', hx, hy, hw, hd, T.r(18, 26), PAL[T.pick(BUILD)],
                   { roof: T.pick(['#B5524A', '#5D5A86', '#3E7F74', '#C77D3A']) }));
      // a tree or a bin in the yard
      const yx = lx + (T.chance(0.5) ? 8 : cw - 8), yy = ly + (j === 0 ? ch - 9 : 9);
      if (T.chance(0.7)) out.push(tree(T, yx, yy, T.r(5, 7)));
      else out.push(obj('bin', yx, yy, 5, 5, 7, '#4E8A63'));
      if (T.chance(0.35)) out.push(person(T, lx + cw / 2, ly + (j === 0 ? ch - 6 : 6)));
    }
  },
  park(T, x, y, w, h, out) {
    const fx = x + w / 2, fy = y + h / 2;
    out.push(obj('fountain', fx, fy, 30, 30, 8, '#9FD3E6'));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      out.push(obj('bench', fx + Math.cos(a) * 34, fy + Math.sin(a) * 34,
                   k % 2 ? 4 : 12, k % 2 ? 12 : 4, 4, '#B07A4E'));
    }
    const n = T.i(12, 18);
    for (let k = 0; k < n; k++) {
      let tx, ty, tries = 0;
      do { tx = T.r(x + 10, x + w - 10); ty = T.r(y + 10, y + h - 10); tries++; }
      while (Math.hypot(tx - fx, ty - fy) < 50 && tries < 20);
      out.push(tree(T, tx, ty, T.r(6, 11)));
    }
    for (let k = 0; k < T.i(4, 8); k++) out.push(person(T, T.r(x, x + w), T.r(y, y + h)));
    if (T.chance(0.5)) out.push(obj('kiosk', x + 22, y + 22, 18, 14, 14, PAL.rose, { awning: '#FFFFFF' }));
  },
  plaza(T, x, y, w, h, out) {
    out.push(obj('statue', x + w / 2, y + h / 2, 16, 16, 34, '#C9C2B4'));
    for (let k = 0; k < 6; k++) {
      const lx = x + 14 + (k % 3) * (w - 28) / 2, ly = k < 3 ? y + 12 : y + h - 12;
      out.push(obj('lamp', lx, ly, 3, 3, 22, '#4C4A63'));
    }
    for (let k = 0; k < T.i(2, 3); k++)
      out.push(obj('kiosk', T.r(x + 26, x + w - 26), T.pick([y + 40, y + h - 40]), 20, 15, 15,
                   PAL[T.pick(['coral', 'teal', 'butter', 'lilac'])], { awning: '#FFFFFF' }));
    for (let k = 0; k < T.i(6, 11); k++) out.push(person(T, T.r(x, x + w), T.r(y, y + h)));
    for (let k = 0; k < 4; k++) out.push(obj('bench', T.r(x + 20, x + w - 20), T.r(y + 60, y + h - 60), 12, 4, 4, '#B07A4E'));
  },
  lot(T, x, y, w, h, out) {
    const rows = 3, per = 6;
    for (let j = 0; j < rows; j++) for (let i = 0; i < per; i++) {
      if (T.chance(0.25)) continue;
      out.push(car(T, x + 18 + i * (w - 36) / (per - 1), y + 30 + j * (h - 60) / (rows - 1), true));
    }
    out.push(obj('booth', x + w - 14, y + h - 12, 14, 12, 14, PAL.butter));
  },
  shops(T, x, y, w, h, out) {
    const n = T.pick([2, 3]);
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      const bw = sw - T.r(10, 18), bd = T.r(h * 0.32, h * 0.44);
      out.push(obj('shop', x + sw * i + sw / 2, y + bd / 2 + 6, bw, bd, T.r(26, 40),
                   PAL[T.pick(BUILD)], { awning: T.pick(['#FF5E5B', '#3E8EDE', '#F7B32B', '#5BC08F']) }));
    }
    for (let i = 0; i < 4; i++) out.push(car(T, x + 24 + i * (w - 48) / 3, y + h - 30, true));
    for (let k = 0; k < T.i(3, 6); k++) out.push(person(T, T.r(x, x + w), T.r(y + h * 0.5, y + h - 50)));
    out.push(obj('bin', x + 8, y + h * 0.55, 5, 5, 7, '#4E8A63'));
  },
  flats(T, x, y, w, h, out) {
    const two = T.chance(0.6);
    if (two) {
      for (let i = 0; i < 2; i++) {
        const bw = T.r(w * 0.36, w * 0.42), bd = T.r(h * 0.52, h * 0.7);
        out.push(obj('flats', x + (i ? w * 0.74 : w * 0.26), y + h / 2 + T.r(-10, 10), bw, bd,
                     T.r(60, 95), PAL[T.pick(BUILD)]));
      }
    } else {
      out.push(obj('flats', x + w / 2, y + h / 2, w * 0.66, h * 0.5, T.r(70, 100), PAL[T.pick(BUILD)]));
      for (let i = 0; i < 5; i++) out.push(tree(T, x + 14 + i * (w - 28) / 4, y + h - 12, T.r(5, 8)));
    }
    for (let k = 0; k < T.i(2, 5); k++) out.push(person(T, T.r(x, x + w), T.pick([y + 6, y + h - 6])));
  },
  tower(T, x, y, w, h, out) {
    const s = T.r(0.6, 0.72);
    out.push(obj('tower', x + w / 2, y + h / 2, w * s, h * s, T.r(150, 200), PAL[T.pick(['sky', 'teal', 'lilac', 'slate'])]));
    for (let k = 0; k < 4; k++) {
      const cx = k % 2 ? x + 10 : x + w - 10, cy = k < 2 ? y + 10 : y + h - 10;
      out.push(tree(T, cx, cy, 7));
    }
  },
  yard(T, x, y, w, h, out) {
    // shipping containers in stacks, crates and a forklift or two
    const cols = 3;
    for (let i = 0; i < cols; i++) for (let j = 0; j < 4; j++) {
      if (T.chance(0.2)) continue;
      const vertical = i === 1;
      out.push(obj('container', x + 30 + i * (w - 60) / 2, y + 24 + j * (h - 48) / 3,
                   vertical ? 14 : 36, vertical ? 34 : 14, T.pick([14, 14, 28]),
                   T.pick(['#E0573E', '#2F7FC1', '#F2A93B', '#3FA27A', '#8E6BC9'])));
    }
    for (let k = 0; k < T.i(5, 9); k++) out.push(obj('crate', T.r(x + 6, x + w - 6), T.r(y + 6, y + h - 6), 7, 7, 7, '#C89A60'));
    out.push(obj('forklift', x + w / 2, y + h / 2, 9, 13, 12, '#F7B32B'));
    for (let k = 0; k < T.i(2, 4); k++) out.push(person(T, T.r(x, x + w), T.r(y, y + h)));
  }
};

/** Small change between the big things: pots, bikes, crates, post boxes.
 *  They are placed only where nothing already stands, and they are what a
 *  pothole lives on in its first seconds. */
const PROPS = [
  ['pot', 5, 5, 6, '#D9745A'], ['bike', 9, 3, 5, '#3E8EDE'], ['crate', 7, 7, 7, '#C89A60'],
  ['post', 4, 4, 8, '#E5483F'], ['bin', 5, 5, 7, '#4E8A63'], ['bush', 8, 8, 6, '#5DB37A'],
  ['barrel', 6, 6, 8, '#7D6BC2']
];
function scatter(T, x, y, w, h, out, from, density) {
  const n = Math.round(T.i(9, 14) * density);
  for (let k = 0; k < n; k++) {
    for (let tries = 0; tries < 8; tries++) {
      const px = T.r(x + 5, x + w - 5), py = T.r(y + 5, y + h - 5);
      let clear = true;
      for (let i = from; i < out.length; i++) {
        const o = out[i];
        if (Math.abs(o.x - px) < o.w / 2 + 6 && Math.abs(o.y - py) < o.d / 2 + 6) { clear = false; break; }
      }
      if (!clear) continue;
      const [kind, pw, pd, ph, col] = T.pick(PROPS);
      out.push(obj(kind, px, py, pw, pd, ph, col));
      break;
    }
  }
  for (let k = 0; k < Math.round(3 * density); k++) out.push(person(T, T.r(x, x + w), T.r(y, y + h)));
}

function tree(T, x, y, r) {
  return obj('tree', x, y, r * 2, r * 2, r * 2.6, T.pick(['#4FA36B', '#5DB37A', '#3F9467', '#79BF6B']));
}
function person(T, x, y) {
  return obj('person', x, y, 4, 4, 9, T.pick(SHIRTS), { walker: true, hd: T.r(0, 6.28) });
}
function car(T, x, y, parked, vertical = false) {
  const c = T.pick(CARS);
  return vertical ? obj('car', x, y, 8, 15, 7, c, { parked })
                  : obj('car', x, y, 15, 8, 7, c, { parked });
}

/* ----------------------------------------------------------------- build */
/**
 * opts: { nx, ny, theme, mix?, cars, seed, sparse? }
 * Returns { W, H, theme, objects, roads:[{x,y,w,h,dir}], blocks:[{x,y,w,h,kind}] }
 */
export function buildTown(opts) {
  nextId = 1;
  const T = tools(mulberry32(opts.seed));
  const theme = THEMES[opts.theme] || THEMES.town;
  const nx = opts.nx, ny = opts.ny;
  const W = nx * PITCH + ROAD, H = ny * PITCH + ROAD;
  const objects = [], roads = [], blocks = [];

  for (let i = 0; i <= nx; i++) roads.push({ x: i * PITCH, y: 0, w: ROAD, h: H, dir: 'v' });
  for (let j = 0; j <= ny; j++) roads.push({ x: 0, y: j * PITCH, w: W, h: ROAD, dir: 'h' });

  const mix = opts.mix || theme.mix;
  const bag = [];
  for (const k in mix) for (let n = 0; n < mix[k]; n++) bag.push(k);
  const forced = (opts.kinds || []).slice();

  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const bx = ROAD + i * PITCH, by = ROAD + j * PITCH, bs = PITCH - ROAD;
    const kind = forced.length ? forced.shift() : T.pick(bag);
    blocks.push({ x: bx, y: by, w: bs, h: bs, kind });
    const inner = bs - WALK * 2;
    const before = objects.length;
    B[kind](T, bx + WALK, by + WALK, inner, inner, objects);
    scatter(T, bx + WALK, by + WALK, inner, inner, objects, before, opts.density || 1);
    // pavement furniture: lamps, hydrants and cones along the kerb
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4;
      if (T.chance(0.55)) objects.push(obj('lamp', bx + 4, by + bs * t, 3, 3, 22, '#4C4A63'));
      if (T.chance(0.3)) objects.push(obj('hydrant', bx + bs * t, by + bs - 4, 4, 4, 6, '#E5483F'));
      if (T.chance(0.25)) objects.push(obj('cone', bx + bs - 4, by + bs * t, 4, 4, 6, '#FF8A3D'));
    }
  }

  // traffic: cars driving the roads, kept to their lane
  const nCars = opts.cars != null ? opts.cars : Math.round((nx + ny) * 2.2);
  for (let k = 0; k < nCars; k++) {
    const vertical = T.chance(0.5);
    const lane = T.chance(0.5) ? 1 : -1;
    const sp = T.r(26, 46);
    if (vertical) {
      const ri = T.i(0, nx), x = ri * PITCH + ROAD / 2 + lane * 10;
      const c = car(T, x, T.r(20, H - 20), false, true);
      c.vy = sp * lane; objects.push(c);
    } else {
      const rj = T.i(0, ny), y = rj * PITCH + ROAD / 2 - lane * 10;
      const c = car(T, T.r(20, W - 20), y, false, false);
      c.vx = sp * lane; objects.push(c);
    }
  }
  if (opts.buses) for (let k = 0; k < opts.buses; k++) {
    const rj = T.i(1, ny - 1 || 1), y = rj * PITCH + ROAD / 2 + 10;
    const b = obj('bus', T.r(40, W - 40), y, 32, 11, 13, '#F7B32B');
    b.vx = -30; objects.push(b);
  }
  // people on the pavements
  const nPeople = opts.people != null ? opts.people : (nx * ny) * 4;
  for (let k = 0; k < nPeople; k++) {
    const i = T.i(0, nx - 1), j = T.i(0, ny - 1);
    const bx = ROAD + i * PITCH, by = ROAD + j * PITCH, bs = PITCH - ROAD;
    const side = T.i(0, 3);
    const x = side === 0 ? bx + 5 : side === 1 ? bx + bs - 5 : T.r(bx, bx + bs);
    const y = side === 2 ? by + 5 : side === 3 ? by + bs - 5 : T.r(by, by + bs);
    objects.push(person(T, x, y));
  }
  return { W, H, theme, themeId: opts.theme, objects, roads, blocks, seed: opts.seed };
}

/* ----------------------------------------------------------------- levels */
/** The first ten towns are set by hand: each one adds one new thing to eat
 *  and the space to learn it. From 11 on the generator takes over. */
const HAND = [
  { nx: 1, ny: 1, theme: 'town', kinds: ['park'],  time: 50,  cars: 2, people: 6, f: [0.55, 0.75, 0.92] },
  { nx: 2, ny: 1, theme: 'town', kinds: ['houses', 'park'], time: 60, cars: 3, f: [0.58, 0.76, 0.92] },
  { nx: 2, ny: 1, theme: 'town', kinds: ['lot', 'houses'], time: 60, cars: 4, f: [0.6, 0.78, 0.93] },
  { nx: 2, ny: 2, theme: 'town', kinds: ['houses', 'plaza', 'shops', 'park'], time: 75, f: [0.6, 0.78, 0.93] },
  { nx: 2, ny: 2, theme: 'park', time: 75, f: [0.62, 0.79, 0.93] },
  { nx: 2, ny: 2, theme: 'docks', time: 80, f: [0.62, 0.8, 0.94] },
  { nx: 3, ny: 2, theme: 'town', kinds: ['houses', 'shops', 'flats', 'lot', 'plaza', 'houses'], time: 90, f: [0.63, 0.8, 0.94] },
  { nx: 2, ny: 3, theme: 'downtown', kinds: ['shops', 'flats', 'plaza', 'flats', 'lot', 'park'], time: 90, f: [0.64, 0.81, 0.94] },
  { nx: 3, ny: 3, theme: 'docks', time: 100, buses: 1, f: [0.65, 0.82, 0.95] },
  { nx: 3, ny: 3, theme: 'downtown', kinds: ['flats', 'shops', 'plaza', 'lot', 'tower', 'lot', 'shops', 'park', 'flats'], time: 105, buses: 2, f: [0.66, 0.82, 0.95] }
];
const ROTATION = ['town', 'park', 'docks', 'downtown'];

/** Level n (1-based) -> town options. Past 10: towns get bigger, the clock
 *  tighter per block, and the share of the reference run you need rises. The
 *  targets themselves are set by a reference run on the same town, so a level
 *  can never ask for more than can be eaten in the time. */
export function levelDef(n) {
  if (n <= HAND.length) return { ...HAND[n - 1], n, seed: 9001 + n * 7919 };
  const k = n - HAND.length;
  const area = Math.min(16, 6 + Math.floor(k / 3));
  const nx = Math.min(4, Math.max(2, Math.round(Math.sqrt(area) + ((k % 2) ? 0.4 : -0.2))));
  const ny = Math.min(4, Math.max(2, Math.ceil(area / nx)));
  const perBlock = Math.max(9.5, 12.5 - k * 0.06);
  const time = Math.round(Math.min(150, nx * ny * perBlock + 30) / 5) * 5;
  const lift = Math.min(0.12, k * 0.004);
  return { n, nx, ny, theme: ROTATION[k % 4], time, buses: Math.min(3, Math.floor(k / 8)),
           seed: 9001 + n * 7919, f: [0.66 + lift, 0.82 + lift * 0.6, Math.min(0.97, 0.95 + lift * 0.2)] };
}

export const DAILY = seed => ({ nx: 3, ny: 3, theme: ROTATION[seed % 4], time: 90, buses: 1, seed, f: [0.6, 0.78, 0.92] });
export const RUSH = seed => ({ nx: 9, ny: 9, density: 1.3, cars: 48, theme: ROTATION[seed % 4], time: 120, buses: 4, seed });
