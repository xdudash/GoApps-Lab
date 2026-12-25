// Keepfall — the battlefield. A grid of blocks on destructible earth; shots
// fly under gravity and wind, blast and burn blocks, and anything no longer
// standing on the ground falls as one rigid piece and lands hard.
// Pure logic: no DOM, and all randomness comes from the match seed.
import { COLS, ROWS, GROUND, G, VMAX, MAT, unitById } from './data.js';
import { mulberry32 } from './rng.js';

export const idx = (c, r) => r * COLS + c;
const STRUCT = m => m === 'wood' || m === 'stone' || m === 'iron' || m === 'keep';

export function createField(def, opts = {}) {
  const rng = mulberry32((def.seed ^ 0x9e3779b9) >>> 0);
  const cells = new Array(COLS * ROWS).fill(null);
  const f = {
    cells, rng, def, shots: [], bodies: [], events: [], wind: 0, round: 1,
    keeps: [{ hp: opts.myKeep || 10, max: opts.myKeep || 10, side: 0, alive: true },
            { hp: def.keep, max: def.keep, side: 1, alive: true }],
    needSettle: false, stats: [{ broken: 0, dealt: 0 }, { broken: 0, dealt: 0 }],
    banner: [opts.myBanner || 'royal', def.banner]
  };

  /* ---- terrain */
  const heights = terrain(def, rng);
  for (let c = 0; c < COLS; c++) {
    for (let r = heights[c]; r < ROWS; r++) {
      cells[idx(c, r)] = r >= ROWS - 2 ? mk('rock', -1) : mk('dirt', -1);
    }
  }
  f.heights = heights;
  /* ---- castles */
  place(f, def.mine, 0);
  place(f, def.enemy, 1);

  function mk(m, side) { return { m, hp: MAT[m].hp, max: MAT[m].hp, side, burn: 0, k: (rng() * 1e6) | 0 }; }
  f.mk = mk;
  return f;
}

function terrain(def, rng) {
  const h = new Array(COLS).fill(GROUND);
  const H = def.hill || 0, shape = def.shape || 'mound';
  for (let c = 8; c <= COLS - 9; c++) {
    const t = (c - 7.5) / (COLS - 15);              // 0..1 across no-man's land
    let v;
    if (shape === 'twin') v = Math.max(Math.sin(t * Math.PI * 2 - 0.2), Math.sin(t * Math.PI * 2 - Math.PI + 0.2)) * 0.85;
    else if (shape === 'ridge') v = 1 - Math.abs(t - 0.5) * 2.2;
    else if (shape === 'valley') v = Math.abs(Math.sin(t * Math.PI * 2)) * 0.9 - (t > 0.35 && t < 0.65 ? 0.5 : 0);
    else if (shape === 'mesa') v = t > 0.25 && t < 0.75 ? 1 : Math.sin(t * Math.PI) * 0.6;
    else v = Math.sin(t * Math.PI);
    h[c] = GROUND - Math.max(0, Math.round(v * H));
  }
  return h;
}

function place(f, bp, side) {
  const H = bp.length, W = bp[0].length;
  const keepCells = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const m = bp[r][c]; if (!m) continue;
    const col = side === 0 ? c : COLS - 1 - c;
    const row = GROUND - H + r;
    f.cells[idx(col, row)] = { m, hp: MAT[m].hp, max: MAT[m].hp, side, burn: 0, k: (f.rng() * 1e6) | 0 };
    if (m === 'keep') keepCells.push(idx(col, row));
  }
  f.keeps[side].cellsAt = keepCells;
}

/* ------------------------------------------------------------- queries */
export const at = (f, c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? null : f.cells[idx(c, r)];
export const solidAt = (f, x, y) => {
  const c = Math.floor(x), r = Math.floor(y);
  if (c < 0 || c >= COLS || r >= ROWS) return false;
  if (r < 0) return false;
  return !!f.cells[idx(c, r)];
};

/** Launch point for a side: on top of the keep tower's column. */
export function launcher(f, side) {
  const col = side === 0 ? 1 : COLS - 2;
  let r = 0;
  while (r < ROWS && !f.cells[idx(col, r)]) r++;
  return { x: col + 0.5, y: r - 0.55, col, row: r };
}

export function keepCenter(f, side) {
  const list = (f.keeps[side].cellsAt || []).filter(i => f.cells[i] && f.cells[i].m === 'keep');
  if (!list.length) return null;
  let x = 0, y = 0;
  for (const i of list) { x += i % COLS + 0.5; y += Math.floor(i / COLS) + 0.5; }
  return { x: x / list.length, y: y / list.length };
}
function refreshKeep(f, side) {
  const list = [];
  for (let i = 0; i < f.cells.length; i++) { const c = f.cells[i]; if (c && c.m === 'keep' && c.side === side) list.push(i); }
  f.keeps[side].cellsAt = list;
}

/* --------------------------------------------------------------- shots */
export function velocity(unit, side, angle, power) {
  const v = VMAX * unit.speed * power, dir = side === 0 ? 1 : -1;
  return { vx: Math.cos(angle) * v * dir, vy: -Math.sin(angle) * v };
}
/** Fire from a side. angle: radians above horizontal toward the enemy. */
export function fire(f, side, unitId, angle, power) {
  const u = unitById(unitId), o = launcher(f, side);
  const { vx, vy } = velocity(u, side, angle, power);
  if (unitId === 'volley') {
    for (let k = -2; k <= 2; k++) {
      const a = angle + k * 0.045, p = power * (1 + k * 0.025);
      const v = velocity(u, side, a, p);
      f.shots.push(shot('arrow', side, o.x, o.y, v.vx, v.vy, u.wind));
    }
  } else f.shots.push(shot(unitId, side, o.x, o.y, vx, vy, u.wind));
  f.events.push({ type: 'fire', side, unit: unitId });
}
function shot(kind, side, x, y, vx, vy, wind) {
  return { kind, side, x, y, vx, vy, wind, t: 0, px: x, py: y, bounced: false, fuse: 0, pierced: 0, trail: [], dead: false, apex: false };
}

const SUB = 1 / 240;
export function stepShots(f, dt) {
  let left = dt;
  while (left > 1e-9) {
    const s = Math.min(SUB, left); left -= s;
    for (const p of f.shots) if (!p.dead) advance(f, p, s);
  }
  for (const p of f.shots) {
    if (p.dead) continue;
    p.trail.push(p.x, p.y);
    if (p.trail.length > 60) p.trail.splice(0, 2);
  }
  f.shots = f.shots.filter(p => !p.dead);
}

function advance(f, p, s) {
  p.t += s;
  p.px = p.x; p.py = p.y;
  p.vx += f.wind * p.wind * s;
  p.vy += G * s;
  p.x += p.vx * s; p.y += p.vy * s;
  if (p.kind === 'cluster' && !p.apex && p.vy >= 0 && p.t > 0.15) {
    p.apex = true; p.dead = true;
    for (const k of [0.72, 1, 1.28]) f.shots.push(shot('pellet', p.side, p.x, p.y, p.vx * k, p.vy - 1 + (k - 1) * 3, p.wind));
    f.events.push({ type: 'split', x: p.x, y: p.y });
    return;
  }
  if (p.kind === 'bomb' && p.bounced) {
    p.fuse -= s;
    if (p.fuse <= 0) { p.dead = true; explode(f, p.x, p.y, 2.7, 4, p.side, 'bomb'); return; }
  }
  if (p.x < -4 || p.x > COLS + 4 || p.y > ROWS + 1 || p.t > 9) { p.dead = true; f.events.push({ type: 'miss', side: p.side }); return; }
  if (!solidAt(f, p.x, p.y)) return;
  hit(f, p);
}

function hit(f, p) {
  const c = Math.floor(p.x), r = Math.floor(p.y);
  const cell = at(f, c, r);
  switch (p.kind) {
    case 'catapult': p.dead = true; explode(f, p.px, p.py, 1.75, 3, p.side, 'stone'); break;
    case 'pellet': p.dead = true; explode(f, p.px, p.py, 1.35, 2, p.side, 'pellet'); break;
    case 'cluster': p.dead = true; explode(f, p.px, p.py, 1.5, 2, p.side, 'pellet'); break;
    case 'arrow': {
      p.dead = true;
      const d = { wood: 2, stone: 1, iron: 1, dirt: 1, keep: 1, rock: 0 }[cell.m] || 0;
      if (d) damage(f, c, r, d, p.side);
      f.events.push({ type: 'arrow', x: p.px, y: p.py, m: cell.m });
      break;
    }
    case 'bomb': {
      if (p.bounced) { p.dead = true; explode(f, p.px, p.py, 2.7, 4, p.side, 'bomb'); break; }
      p.bounced = true; p.fuse = 0.85;
      const hor = solidAt(f, p.x, p.py) && !solidAt(f, p.px, p.y);
      p.x = p.px; p.y = p.py;
      if (hor) { p.vx = -p.vx * 0.42; p.vy *= 0.6; } else { p.vy = -Math.abs(p.vy) * 0.42; p.vx *= 0.62; }
      f.events.push({ type: 'bounce', x: p.x, y: p.y });
      break;
    }
    case 'ram': {
      const m = cell.m;
      if (m === 'rock') { p.dead = true; explode(f, p.px, p.py, 1, 1, p.side, 'ram'); break; }
      const before = m === 'keep' ? 99 : cell.hp;
      damage(f, c, r, m === 'keep' ? 4 : 5, p.side);
      f.events.push({ type: 'ram', x: p.x, y: p.y, m });
      p.pierced++;
      if (before <= 5 && m !== 'keep' && p.pierced < 4) { p.vx *= 0.8; p.vy *= 0.8; }
      else { p.dead = true; explode(f, p.px, p.py, 1.1, 1, p.side, 'ram'); }
      break;
    }
    case 'firepot': {
      p.dead = true;
      explode(f, p.px, p.py, 1.25, 1, p.side, 'fire');
      ignite(f, p.px, p.py, 2.7);
      break;
    }
    case 'mason': {
      p.dead = true;
      build(f, Math.floor(p.px), Math.floor(p.py), p.side);
      break;
    }
    default: p.dead = true;
  }
}

/* --------------------------------------------------------- destruction */
export function damage(f, c, r, amount, bySide) {
  const i = idx(c, r), cell = f.cells[i];
  if (!cell || cell.m === 'rock') return;
  if (cell.m === 'keep') {
    const K = f.keeps[cell.side];
    if (!K.alive) return;
    const d = Math.min(K.hp, amount);
    K.hp -= d;
    if (bySide !== cell.side && bySide >= 0) f.stats[bySide].dealt += d;
    f.events.push({ type: 'keep', side: cell.side, dmg: d, x: c + 0.5, y: r + 0.5 });
    if (K.hp <= 0) topple(f, cell.side);
    return;
  }
  cell.hp -= amount;
  if (cell.hp <= 0) {
    f.cells[i] = null;
    if (bySide >= 0 && STRUCT(cell.m)) f.stats[bySide].broken++;
    f.events.push({ type: 'break', x: c + 0.5, y: r + 0.5, m: cell.m, side: cell.side });
    f.needSettle = true;
  }
}

function topple(f, side) {
  const K = f.keeps[side];
  K.alive = false; K.hp = 0;
  for (let i = 0; i < f.cells.length; i++) {
    const c = f.cells[i];
    if (c && c.m === 'keep' && c.side === side) {
      f.cells[i] = null;
      f.events.push({ type: 'break', x: i % COLS + 0.5, y: Math.floor(i / COLS) + 0.5, m: 'keep', side });
    }
  }
  f.events.push({ type: 'topple', side });
  f.needSettle = true;
}

export function explode(f, x, y, R, dmg, side, kind) {
  const c0 = Math.floor(x - R), c1 = Math.floor(x + R), r0 = Math.floor(y - R), r1 = Math.floor(y + R);
  const hitKeep = new Set();
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const cell = at(f, c, r); if (!cell) continue;
    const d = Math.hypot(c + 0.5 - x, r + 0.5 - y);
    if (d > R) continue;
    const amt = d < R * 0.45 ? dmg : Math.max(1, Math.round(dmg * (1 - d / R) + 0.4));
    if (cell.m === 'keep') {
      // a keep takes one blast once, at its strongest point, not once per cell
      const prev = [...hitKeep].find(k => k.side === cell.side);
      if (prev) { if (amt > prev.amt) { prev.amt = amt; prev.c = c; prev.r = r; } continue; }
      hitKeep.add({ side: cell.side, amt, c, r });
      continue;
    }
    damage(f, c, r, amt, side);
  }
  for (const k of hitKeep) damage(f, k.c, k.r, k.amt, side);
  f.events.push({ type: 'boom', x, y, R, kind });
  f.needSettle = true;
}

function ignite(f, x, y, R) {
  for (let r = Math.floor(y - R); r <= Math.floor(y + R); r++) for (let c = Math.floor(x - R); c <= Math.floor(x + R); c++) {
    const cell = at(f, c, r);
    if (!cell || (cell.m !== 'wood' && cell.m !== 'keep')) continue;
    if (Math.hypot(c + 0.5 - x, r + 0.5 - y) > R) continue;
    cell.burn = Math.max(cell.burn, cell.m === 'keep' ? 1 : 3);
  }
  f.events.push({ type: 'ignite', x, y });
}

function build(f, c, r, side) {
  const dir = side === 0 ? 1 : -1;
  let n = 0;
  for (const cc of [c, c + dir]) {
    if (cc < 0 || cc >= COLS) continue;
    // find the first empty cell going up from the landing point
    let rr = r;
    while (rr > 0 && at(f, cc, rr)) rr--;
    for (let k = 0; k < 3; k++) {
      const row = rr - k;
      if (row < 1 || at(f, cc, row)) continue;
      f.cells[idx(cc, row)] = f.mk('stone', side);
      n++;
    }
  }
  f.events.push({ type: 'build', x: c + 0.5, y: r + 0.5, n });
  f.needSettle = true;
}

/** End of a round: fire burns and spreads, and a long siege wears both keeps. */
export function endRound(f, drag) {
  const burning = [];
  for (let i = 0; i < f.cells.length; i++) if (f.cells[i] && f.cells[i].burn > 0) burning.push(i);
  for (const i of burning) {
    const cell = f.cells[i]; if (!cell) continue;
    const c = i % COLS, r = Math.floor(i / COLS);
    cell.burn--;
    damage(f, c, r, 1, -1);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      const n = at(f, c + dc, r + dr);
      if (n && n.m === 'wood' && n.burn <= 0 && f.rng() < 0.45) n.burn = 2;
      if (n && n.m === 'keep' && n.burn <= 0 && f.rng() < 0.3) n.burn = 1;
    }
  }
  if (drag) for (const K of f.keeps) if (K.alive) {
    K.hp = Math.max(0, K.hp - 1);
    f.events.push({ type: 'drag', side: K.side });
    if (K.hp <= 0) topple(f, K.side);
  }
  f.round++;
  f.needSettle = true;
}

/* ------------------------------------------------------------- collapse */
/** Find every block that no longer rests on the ground and turn each
 *  connected group of them into one falling body. */
export function settle(f) {
  f.needSettle = false;
  const N = COLS * ROWS, ok = new Uint8Array(N), stack = [];
  for (let i = 0; i < N; i++) {
    const cell = f.cells[i]; if (!cell || !STRUCT(cell.m)) continue;
    const r = Math.floor(i / COLS);
    const below = r + 1 >= ROWS ? { m: 'rock' } : f.cells[i + COLS];
    if (below && !STRUCT(below.m)) { ok[i] = 1; stack.push(i); }
  }
  // bodies already resting count as support too
  while (stack.length) {
    const i = stack.pop(), c = i % COLS;
    for (const j of [i - 1, i + 1, i - COLS, i + COLS]) {
      if (j < 0 || j >= N) continue;
      if ((j === i - 1 && c === 0) || (j === i + 1 && c === COLS - 1)) continue;
      const cell = f.cells[j];
      if (!ok[j] && cell && STRUCT(cell.m)) { ok[j] = 1; stack.push(j); }
    }
  }
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const cell = f.cells[i];
    if (!cell || !STRUCT(cell.m) || ok[i] || seen[i]) continue;
    const comp = [], st = [i]; seen[i] = 1;
    while (st.length) {
      const k = st.pop(), c = k % COLS;
      comp.push(k);
      for (const j of [k - 1, k + 1, k - COLS, k + COLS]) {
        if (j < 0 || j >= N || seen[j]) continue;
        if ((j === k - 1 && c === 0) || (j === k + 1 && c === COLS - 1)) continue;
        const cj = f.cells[j];
        if (cj && STRUCT(cj.m) && !ok[j]) { seen[j] = 1; st.push(j); }
      }
    }
    const body = { cells: comp.map(k => ({ c: k % COLS, r: Math.floor(k / COLS), cell: f.cells[k] })), off: 0, d: 0, vy: 0 };
    for (const k of comp) f.cells[k] = null;
    f.bodies.push(body);
  }
  return f.bodies.length;
}

export function stepBodies(f, dt) {
  for (const b of f.bodies) {
    b.vy += G * 0.85 * dt;
    b.off += b.vy * dt;
    for (;;) {
      const blocked = b.cells.some(o => o.r + b.d + 1 >= ROWS || f.cells[idx(o.c, o.r + b.d + 1)]);
      if (blocked) { if (b.off >= b.d) land(f, b); break; }
      if (b.d + 1 <= b.off) b.d++; else break;
    }
  }
  f.bodies = f.bodies.filter(b => !b.done);
}

function land(f, b) {
  b.done = true;
  const fall = b.d;
  for (const o of b.cells) f.cells[idx(o.c, o.r + fall)] = o.cell;
  if (b.cells.some(o => o.cell.m === 'keep')) refreshKeep(f, b.cells.find(o => o.cell.m === 'keep').cell.side);
  f.events.push({ type: 'land', n: b.cells.length, fall, x: b.cells[0].c + 0.5, y: b.cells[0].r + fall + 0.5 });
  if (fall >= 2) {
    const keepSide = new Set();
    for (const o of b.cells) {
      if (o.cell.m === 'keep') { keepSide.add(o.cell.side); continue; }
      damage(f, o.c, o.r + fall, fall >= 5 ? 2 : 1, -1);
    }
    for (const s of keepSide) {
      const kc = b.cells.find(o => o.cell.m === 'keep');
      damage(f, kc.c, kc.r + fall, Math.min(4, fall - 1), -1);
    }
  }
  f.needSettle = true;
}

export const busy = f => f.shots.length > 0 || f.bodies.length > 0 || f.needSettle;

/** One fixed-step tick of everything that moves. */
export function tick(f, dt) {
  stepShots(f, dt);
  if (f.needSettle) settle(f);
  stepBodies(f, dt);
}

/** Trace a shot without changing the field: the first solid cell it reaches. */
export function trace(f, side, unitId, angle, power, maxT = 6, collect = false) {
  const u = unitById(unitId), o = launcher(f, side);
  let { vx, vy } = velocity(u, side, angle, power);
  let x = o.x, y = o.y, t = 0;
  const pts = collect ? [] : null;
  const w = f.wind * u.wind, s = 1 / 120;
  while (t < maxT) {
    t += s;
    const px = x, py = y;
    vx += w * s; vy += G * s; x += vx * s; y += vy * s;
    if (collect && ((t * 120) | 0) % 3 === 0) pts.push(x, y);
    if (x < -4 || x > COLS + 4 || y > ROWS + 1) return { x, y, t, out: true, pts };
    if (solidAt(f, x, y)) {
      const cell = at(f, Math.floor(x), Math.floor(y));
      return { x: px, y: py, t, cell, c: Math.floor(x), r: Math.floor(y), pts };
    }
  }
  return { x, y, t, out: true, pts };
}
