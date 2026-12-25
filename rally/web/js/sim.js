// Rally — the simulation. Pure logic, no DOM: the browser build draws it and
// tools/balance.js runs it headless to check that every city is winnable.
//
// The city is a grid of blocks separated by streets. A crowd is a leader and
// the people who follow it in a sunflower formation. Neutral walkers who come
// inside a crowd's reach join it. When two crowds touch, the bigger one takes
// the smaller one's people, a few at a time, until it is gone.
import { mulberry32 } from './rng.js';

export const CELL = 172;          // block + street, in world units
export const STREET = 66;         // street width
export const BLOCK = CELL - STREET;
export const SPEED = 150;         // leader speed, units per second
export const SPACING = 5.4;       // formation spacing
const GOLDEN = 2.399963;
const MAX_PEOPLE = 1500;

export const BOT_NAMES = ['Mango Mob', 'Night Owls', 'Blue Wave', 'Pepper Pack', 'Kiwi Club',
  'Tide Riders', 'Lilac Gang', 'Rust Crew', 'Static', 'Comet Kids', 'Paper Planes', 'Moss'];
export const CROWD_COLORS = ['#FF5D5D', '#FF9F1C', '#FFC83D', '#7CC843', '#22B5A6', '#3A86FF',
  '#5E60CE', '#9B5DE5', '#F15BB5', '#8D6346', '#0E7C86', '#3D405B'];

export const line = k => STREET / 2 + k * CELL;          // centre of street k
export const radiusOf = n => SPACING * Math.sqrt(Math.max(1, n)) + 9;

/** Builds the city for a level spec. Everything visual is decided here too so
 *  the drawing is the same each time the level is played. */
export function buildCity(spec) {
  const rnd = mulberry32(spec.seed);
  const { cols, rows } = spec;
  const W = cols * CELL + STREET, H = rows * CELL + STREET;
  const blocks = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = line(i) + STREET / 2, y = line(j) + STREET / 2;
    const r = rnd();
    let kind = 'building';
    if (r < 0.11) kind = 'park'; else if (r < 0.17) kind = 'plaza';
    // the tutorial city has no shortcuts to explain
    if (spec.noParks) kind = 'building';
    const b = { i, j, x, y, w: BLOCK, h: BLOCK, kind, solid: kind === 'building',
      tone: Math.floor(rnd() * 5), height: 10 + Math.floor(rnd() * 18), style: Math.floor(rnd() * 4),
      trees: [] };
    if (kind === 'park') {
      const n = 4 + Math.floor(rnd() * 4);
      for (let t = 0; t < n; t++) b.trees.push({ x: x + 14 + rnd() * (BLOCK - 28), y: y + 14 + rnd() * (BLOCK - 28), r: 8 + rnd() * 7 });
    }
    blocks.push(b);
  }
  return { W, H, cols, rows, blocks };
}

export function blockAt(city, x, y) {
  const i = Math.floor((x - STREET / 2) / CELL), j = Math.floor((y - STREET / 2) / CELL);
  if (i < 0 || j < 0 || i >= city.cols || j >= city.rows) return null;
  return city.blocks[j * city.cols + i];
}

/** Pushes a circle out of the one block it could touch and inside the city. */
function collide(city, p, rad) {
  if (p.x < rad) p.x = rad; else if (p.x > city.W - rad) p.x = city.W - rad;
  if (p.y < rad) p.y = rad; else if (p.y > city.H - rad) p.y = city.H - rad;
  const b = blockAt(city, p.x, p.y);
  if (!b || !b.solid) return false;
  const cx = Math.max(b.x, Math.min(p.x, b.x + b.w));
  const cy = Math.max(b.y, Math.min(p.y, b.y + b.h));
  let dx = p.x - cx, dy = p.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rad * rad) return false;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2), k = (rad - d) / d;
    p.x += dx * k; p.y += dy * k;
  } else {
    // centre inside the block: leave by the nearest face
    const l = p.x - b.x, r = b.x + b.w - p.x, t = p.y - b.y, bo = b.y + b.h - p.y;
    const m = Math.min(l, r, t, bo);
    if (m === l) p.x = b.x - rad; else if (m === r) p.x = b.x + b.w + rad;
    else if (m === t) p.y = b.y - rad; else p.y = b.y + b.h + rad;
  }
  return true;
}

function isOpen(city, x, y, rad = 6) {
  if (x < rad || y < rad || x > city.W - rad || y > city.H - rad) return false;
  const b = blockAt(city, x, y);
  if (!b || !b.solid) return true;
  return !(x > b.x - rad && x < b.x + b.w + rad && y > b.y - rad && y < b.y + b.h + rad);
}

function randomStreetPoint(city, rnd) {
  for (let tries = 0; tries < 30; tries++) {
    let x, y;
    const r = rnd();
    if (r < 0.44) { x = 10 + rnd() * (city.W - 20); y = line(Math.floor(rnd() * (city.rows + 1))) + (rnd() - 0.5) * (STREET - 16); }
    else if (r < 0.88) { y = 10 + rnd() * (city.H - 20); x = line(Math.floor(rnd() * (city.cols + 1))) + (rnd() - 0.5) * (STREET - 16); }
    else { x = 10 + rnd() * (city.W - 20); y = 10 + rnd() * (city.H - 20); }
    if (isOpen(city, x, y, 7)) return { x, y };
  }
  return { x: line(0), y: line(0) };
}

/** Picks n intersections far from each other: the first goes to the player. */
function spreadSpawns(city, n, rnd) {
  const pts = [];
  for (let j = 0; j <= city.rows; j++) for (let i = 0; i <= city.cols; i++) pts.push({ x: line(i), y: line(j) });
  const chosen = [];
  const inner = pts.filter(p => p.x > CELL * 0.9 && p.x < city.W - CELL * 0.9 && p.y > CELL * 0.9 && p.y < city.H - CELL * 0.9);
  chosen.push((inner.length ? inner : pts)[Math.floor(rnd() * (inner.length || pts.length))]);
  while (chosen.length < n) {
    let best = null, bd = -1;
    for (const p of pts) {
      let d = Infinity;
      for (const c of chosen) d = Math.min(d, Math.hypot(p.x - c.x, p.y - c.y));
      d += rnd() * CELL * 0.6;
      if (d > bd) { bd = d; best = p; }
    }
    chosen.push(best);
  }
  return chosen;
}

/** A new round. opts: { spec, skinColor, rnd? } */
export function createRound(spec, skinColor) {
  const rnd = mulberry32(spec.seed ^ 0x5bd1e995);
  const city = buildCity(spec);
  const spawns = spreadSpawns(city, 1 + spec.bots, rnd);
  // rivals never wear a colour close to yours
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mine = rgb(skinColor);
  const palette = CROWD_COLORS.filter(c => { const o = rgb(c); return Math.hypot(o[0] - mine[0], o[1] - mine[1], o[2] - mine[2]) > 90; });
  const names = BOT_NAMES.slice();
  // shuffle names and colours from the seed so each city has its own rivals
  for (let i = names.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [names[i], names[k]] = [names[k], names[i]]; }
  for (let i = palette.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [palette[i], palette[k]] = [palette[k], palette[i]]; }

  const crowds = [];
  for (let c = 0; c <= spec.bots; c++) {
    const s = spawns[c];
    crowds.push({
      id: c, isPlayer: c === 0, name: c === 0 ? 'You' : names[c - 1],
      color: c === 0 ? skinColor : palette[(c - 1) % palette.length],
      x: s.x, y: s.y, dx: 0, dy: -1, moving: false, members: [], alive: true,
      peak: 1, outAt: 0, takenBy: null, boost: { mega: 0, dash: 0 },
      ai: { cool: 0, chaseT: 0, t: rnd() * 0.3, tx: s.x, ty: s.y, mode: 'roam', axis: 0, stuck: 0, lx: s.x, ly: s.y },
      walk: rnd() * 10, absorbedCount: 0
    });
  }
  const people = [];
  const round = {
    spec, city, crowds, people, rnd, time: 0, duration: spec.time, over: false, result: null,
    events: [], powerups: [], puTimer: 4, spawnTimer: 0, targetNeutrals: spec.neutrals,
    input: { dx: 0, dy: 0, active: false }, outCount: 0
  };
  for (let i = 0; i < spec.neutrals; i++) spawnNeutral(round, true);
  // the first neutrals of the tutorial sit along the first street, so the very
  // first drag in any direction finds someone
  if (spec.tutorial) {
    const p = crowds[0];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const pt = { x: p.x + Math.cos(a) * (40 + k * 4), y: p.y + Math.sin(a) * (40 + k * 4) };
      if (isOpen(city, pt.x, pt.y, 7)) addPerson(round, pt.x, pt.y, -1);
    }
  }
  if (spec.powerups) for (let i = 0; i < 2; i++) spawnPowerup(round);
  return round;
}

function addPerson(round, x, y, owner) {
  if (round.people.length >= MAX_PEOPLE) return null;
  const p = { x, y, vx: 0, vy: 0, owner, wx: 0, wy: 0, wt: 0, ph: Math.random() * 6.28, joinT: 0, alive: true };
  round.people.push(p);
  return p;
}

function spawnNeutral(round, initial) {
  const { city, rnd } = round;
  for (let t = 0; t < 8; t++) {
    const pt = randomStreetPoint(city, rnd);
    if (!initial) {
      // never pop into existence right next to a crowd
      let ok = true;
      for (const c of round.crowds) if (c.alive && Math.hypot(pt.x - c.x, pt.y - c.y) < radiusOf(c.members.length + 1) + 140) { ok = false; break; }
      if (!ok) continue;
    }
    const p = addPerson(round, pt.x, pt.y, -1);
    if (p) { p.spawnT = initial ? 1 : 0; }
    return p;
  }
  return null;
}

function spawnPowerup(round) {
  const pt = randomStreetPoint(round.city, round.rnd);
  round.powerups.push({ x: pt.x, y: pt.y, kind: round.rnd() < 0.5 ? 'mega' : 'dash', t: 0 });
}

export const sizeOf = c => c.alive ? c.members.length + 1 : 0;
/** The size a crowd must reach to take a crowd of size n: a clear edge. */
export const evenLimit = n => n + Math.max(1, Math.ceil(n * 0.06));

function reach(c) {
  // the player's crowd reaches a little further than a bot's: rivals are
  // tuned to be beatable, and this is the lever that keeps them so
  return radiusOf(c.members.length + 1) + (c.isPlayer ? 9 : 3) + (c.boost.mega > 0 ? 46 : 0);
}

// ----- the bots --------------------------------------------------------------

/** Moves toward a target along the street grid: across a block only where the
 *  block is open, otherwise along the street that lines up first. */
export function navDir(city, x, y, tx, ty, ai) {
  const dx = tx - x, dy = ty - y;
  const ad = Math.hypot(dx, dy);
  if (ad < 4) return [0, 0];
  const here = blockAt(city, x, y);
  // Inside a street band of each axis?
  const nearLine = v => { const k = Math.round((v - STREET / 2) / CELL); return line(Math.max(0, k)); };
  const inH = Math.abs(y - nearLine(y)) < STREET / 2 - 8;  // on a horizontal street
  const inV = Math.abs(x - nearLine(x)) < STREET / 2 - 8;  // on a vertical street
  // straight line is clear? sample along it
  let clear = true;
  const steps = Math.min(12, Math.ceil(ad / 24));
  for (let s = 1; s <= steps; s++) {
    const f = s / steps;
    if (!isOpen(city, x + dx * f, y + dy * f, 8)) { clear = false; break; }
  }
  if (clear) return [dx / ad, dy / ad];
  const wantH = Math.abs(dx) >= Math.abs(dy);
  if (wantH) {
    if (inH) return [Math.sign(dx), 0];
    if (inV) return [0, Math.sign(nearestLineToward(y, ty) - y) || Math.sign(dy) || 1];
  } else {
    if (inV) return [0, Math.sign(dy)];
    if (inH) return [Math.sign(nearestLineToward(x, tx) - x) || Math.sign(dx) || 1, 0];
  }
  if (inH) return [Math.sign(dx) || 1, 0];
  if (inV) return [0, Math.sign(dy) || 1];
  // in a park or plaza: head for the closest street
  const cy = nearLine(y), cx = nearLine(x);
  if (Math.abs(cy - y) < Math.abs(cx - x)) return [0, Math.sign(cy - y) || 1];
  return [Math.sign(cx - x) || 1, 0];
  function nearestLineToward(v, t) {
    // the street line nearest to v, preferring the side the target is on
    const k = (v - STREET / 2) / CELL;
    const lo = line(Math.floor(k)), hi = line(Math.ceil(k));
    if (lo === hi) return lo;
    // the street that makes the shorter detour; stable as we walk toward it
    if (t <= lo) return lo; if (t >= hi) return hi;
    return (v - lo) + (t - lo) <= (hi - v) + (hi - t) ? lo : hi;
  }
}

const DG = 86;   // density grid cell
function density(round) {
  if (round.densT === round.time && round.dens) return round.dens;
  const gw = Math.ceil(round.city.W / DG), gh = Math.ceil(round.city.H / DG);
  const g = round.dens && round.dens.length === gw * gh ? round.dens.fill(0) : new Uint16Array(gw * gh);
  for (const p of round.people) if (p.owner === -1 && !(p.spawnT < 1)) {
    const i = Math.min(gw - 1, Math.floor(p.x / DG)), j = Math.min(gh - 1, Math.floor(p.y / DG));
    g[j * gw + i]++;
  }
  round.dens = g; round.densW = gw; round.densH = gh; round.densT = round.time;
  return g;
}

/** The brain of a crowd. Used by every bot, and by the autopilot that the
 *  balance check and the headless tests use to play as the player. */
export function think(round, c, skill) {
  const ai = c.ai;
  const me = sizeOf(c), myR = radiusOf(me);
  const sense = 200 + skill * 160;
  let threat = null, td = Infinity, prey = null, pscore = -Infinity;
  const threats = [];
  for (const o of round.crowds) {
    if (o === c || !o.alive) continue;
    const so = sizeOf(o), d = Math.hypot(o.x - c.x, o.y - c.y);
    if (so >= evenLimit(me) || (skill >= 1 && so > me)) {
      threats.push(o);
      // only run from a bigger crowd that is close: running from everything
      // means never gathering anyone
      const danger = 60 + skill * 40 + radiusOf(so) + myR;
      // a bot does not always look over its shoulder; the autopilot does
      if (d < danger && d < td && (skill >= 1 || round.rnd() < 0.45 + 0.5 * skill)) { td = d; threat = o; }
    } else if (evenLimit(so) <= me && so < me * (0.7 + 0.15 * skill) && d < sense * 1.25 && ai.cool <= 0) {
      const sc = so * 2 - d * 0.06;
      if (sc > pscore) { pscore = sc; prey = o; }
    }
  }
  if (threat && skill > 0.1) {
    ai.mode = 'flee';
    // try eight escape points and take the one furthest from every bigger
    // crowd; a careless bot only looks at the closest one
    const W = round.city.W, H = round.city.H;
    const watch = skill > 0.5 ? threats : [threat];
    let bx = c.x, by = c.y, bsc = -Infinity;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const tx = Math.max(40, Math.min(W - 40, c.x + Math.cos(a) * 280));
      const ty = Math.max(40, Math.min(H - 40, c.y + Math.sin(a) * 280));
      let sc = Infinity;
      for (const t of watch) sc = Math.min(sc, Math.hypot(t.x - tx, t.y - ty) - radiusOf(sizeOf(t)));
      sc += Math.hypot(tx - c.x, ty - c.y) * 0.4;          // edges shorten the run
      if (sc > bsc) { bsc = sc; bx = tx; by = ty; }
    }
    ai.tx = bx; ai.ty = by;
    return;
  }
  if (prey && (skill > 0.3 || sizeOf(prey) < me * 0.6)) {
    if (ai.mode !== 'chase') ai.chaseT = 0;
    // a bot that cannot close the gap gives up for a while
    if (ai.chaseT > 2.5 + skill * 4) { ai.cool = 4 - skill * 2; ai.chaseT = 0; }
    else { ai.mode = 'chase'; ai.tx = prey.x; ai.ty = prey.y; return; }
  }
  // the player sees the rush-hour arrow at once
  if (skill >= 1 && round.rush && round.time - round.rush.t < 9) { ai.mode = 'rush'; ai.tx = round.rush.x; ai.ty = round.rush.y; return; }
  for (const pu of round.powerups) {
    if (Math.hypot(pu.x - c.x, pu.y - c.y) < 120 + skill * 120) { ai.mode = 'power'; ai.tx = pu.x; ai.ty = pu.y; return; }
  }
  // otherwise the richest patch of walkers within reach, away from danger
  const g = density(round), gw = round.densW, gh = round.densH;
  let bi = -1, bs = -Infinity;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const n = g[j * gw + i]; if (!n) continue;
    const x = (i + 0.5) * DG, y = (j + 0.5) * DG;
    const d = Math.hypot(x - c.x, y - c.y);
    let s = n * (6 + skill * 8) - d * 0.09 + (round.rnd() - 0.5) * (1 - skill) * 40;
    if (skill > 0.2) for (const t of threats) {
      const dt = Math.hypot(t.x - x, t.y - y);
      if (dt < 150 + radiusOf(sizeOf(t))) s -= (60 + sizeOf(t)) * skill;
    }
    if (s > bs) { bs = s; bi = j * gw + i; }
  }
  if (bi >= 0) {
    const cx = (bi % gw + 0.5) * DG, cy = (Math.floor(bi / gw) + 0.5) * DG;
    // aim at an actual walker in that patch so the crowd walks through people
    let best = null, bd = Infinity;
    for (const p of round.people) if (p.owner === -1 && Math.abs(p.x - cx) < DG && Math.abs(p.y - cy) < DG) {
      const d = Math.hypot(p.x - c.x, p.y - c.y); if (d < bd) { bd = d; best = p; }
    }
    ai.mode = 'gather'; ai.tx = best ? best.x : cx; ai.ty = best ? best.y : cy;
  } else if (ai.mode !== 'roam' || Math.hypot(ai.tx - c.x, ai.ty - c.y) < 30) {
    const pt = randomStreetPoint(round.city, round.rnd); ai.mode = 'roam'; ai.tx = pt.x; ai.ty = pt.y;
  }
}

export function botDir(round, c, skill, dt) {
  const ai = c.ai;
  ai.t -= dt; ai.cool = (ai.cool || 0) - dt; if (ai.mode === 'chase') ai.chaseT = (ai.chaseT || 0) + dt;
  if (ai.t <= 0) { think(round, c, skill); ai.t = 0.7 - skill * 0.36 + round.rnd() * 0.14; }
  if (ai.mode === 'chase') {
    // keep tracking the prey between decisions
    const prey = round.crowds.find(o => o.alive && o !== c && Math.hypot(o.x - ai.tx, o.y - ai.ty) < 60);
    if (prey) { ai.tx = prey.x; ai.ty = prey.y; }
  }
  let [dx, dy] = navDir(round.city, c.x, c.y, ai.tx, ai.ty, ai);
  // unstick: if barely moved for a while, try the other axis
  const moved = Math.hypot(c.x - ai.lx, c.y - ai.ly);
  ai.lx = c.x; ai.ly = c.y;
  if (moved < SPEED * dt * 0.25 && (dx || dy)) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt);
  if (ai.stuck > 0.35) { const t = dx; dx = dy || (round.rnd() < 0.5 ? 1 : -1); dy = t; if (ai.stuck > 0.9) { ai.stuck = 0; ai.t = 0; } }
  return [dx, dy];
}

// ----- the step --------------------------------------------------------------

function moveCrowd(round, c, dx, dy, speedMul, dt) {
  const l = Math.hypot(dx, dy);
  c.moving = l > 0.05;
  if (c.moving) {
    const k = Math.min(1, l);
    c.dx = dx / l; c.dy = dy / l;
    const sp = SPEED * speedMul * (c.boost.dash > 0 ? 1.4 : 1) * k;
    c.x += c.dx * sp * dt; c.y += c.dy * sp * dt;
    collide(round.city, c, 8);
    c.walk += dt * 9;
  }
}

function emit(round, e) { round.events.push(e); }

export function step(round, dt) {
  if (round.over) return;
  round.time += dt;
  const { crowds, people, city, spec } = round;

  // leaders
  for (const c of crowds) {
    if (!c.alive) continue;
    c.boost.mega = Math.max(0, c.boost.mega - dt);
    c.boost.dash = Math.max(0, c.boost.dash - dt);
    if (c.isPlayer) {
      if (round.autopilot) { const [dx, dy] = botDir(round, c, 1, dt); moveCrowd(round, c, dx, dy, 1, dt); }
      else moveCrowd(round, c, round.input.active ? round.input.dx : 0, round.input.active ? round.input.dy : 0, 1, dt);
    } else {
      const [dx, dy] = botDir(round, c, spec.skill, dt);
      moveCrowd(round, c, dx, dy, 0.8 + spec.skill * 0.06, dt);
    }
  }

  // followers: each heads for its seat in the formation
  for (const c of crowds) {
    if (!c.alive) continue;
    const m = c.members;
    const maxV = SPEED * 1.6 * (c.boost.dash > 0 ? 1.4 : 1);
    for (let i = 0; i < m.length; i++) {
      const p = m[i];
      const r = SPACING * Math.sqrt(i + 1.5), a = (i + 1) * GOLDEN;
      let tx = c.x + Math.cos(a) * r, ty = c.y + Math.sin(a) * r;
      let dx = tx - p.x, dy = ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 70) {
        // fallen behind a corner: walk the streets back to the leader
        const [nx, ny] = navDir(city, p.x, p.y, c.x, c.y, null);
        dx = nx * maxV; dy = ny * maxV;
      } else {
        const k = Math.min(1, dt * 7);
        dx = dx / dt * k; dy = dy / dt * k;
        const v = Math.hypot(dx, dy);
        if (v > maxV) { dx *= maxV / v; dy *= maxV / v; }
      }
      p.vx += (dx - p.vx) * Math.min(1, dt * 14); p.vy += (dy - p.vy) * Math.min(1, dt * 14);
      p.x += p.vx * dt; p.y += p.vy * dt;
      collide(city, p, 4);
      p.ph += dt * (4 + Math.hypot(p.vx, p.vy) * 0.06);
      if (p.joinT < 1) p.joinT = Math.min(1, p.joinT + dt * 3);
    }
  }

  // neutrals wander
  for (const p of people) {
    if (p.owner !== -1) continue;
    if (p.spawnT < 1) p.spawnT = Math.min(1, (p.spawnT || 0) + dt * (round.rush && Math.abs(p.x - round.rush.x) < 60 && Math.abs(p.y - round.rush.y) < 60 ? 0.4 : 2));
    p.wt -= dt;
    if (p.wt <= 0) {
      p.wt = 1.2 + round.rnd() * 2.6;
      if (round.rnd() < 0.35) { p.wx = 0; p.wy = 0; }
      else { const a = round.rnd() * 6.283; p.wx = Math.cos(a) * 22; p.wy = Math.sin(a) * 22; }
    }
    p.x += p.wx * dt; p.y += p.wy * dt;
    if (collide(city, p, 4)) { p.wx = -p.wx; p.wy = -p.wy; }
    if (p.wx || p.wy) p.ph += dt * 5;
  }

  // joining
  for (const c of crowds) {
    if (!c.alive) continue;
    const R = reach(c), R2 = R * R;
    for (const p of people) {
      if (p.owner !== -1 || (p.spawnT !== undefined && p.spawnT < 0.6)) continue;
      const dx = p.x - c.x, dy = p.y - c.y;
      if (dx * dx + dy * dy < R2) {
        p.owner = c.id; p.joinT = 0; c.members.push(p);
        if (c.isPlayer) emit(round, { type: 'join', x: p.x, y: p.y, n: c.members.length + 1 });
      }
    }
  }

  // crowds meet
  for (let a = 0; a < crowds.length; a++) for (let b = a + 1; b < crowds.length; b++) {
    const A = crowds[a], B = crowds[b];
    if (!A.alive || !B.alive) continue;
    const sa = sizeOf(A), sb = sizeOf(B);
    const big = sa >= sb ? A : B, small = sa >= sb ? B : A;
    const R = radiusOf(sizeOf(big)) + 6;
    const d = Math.hypot(big.x - small.x, big.y - small.y);
    if (d > R + radiusOf(sizeOf(small))) continue;
    // a near-even meeting is a stand-off: neither can take the other, they
    // shoulder each other apart. Taking needs a clear edge.
    if (sizeOf(big) < evenLimit(sizeOf(small))) {
      const want = (R + radiusOf(sizeOf(small))) * 0.85;
      if (d < want) {
        const ux = (small.x - big.x) / (d || 1), uy = (small.y - big.y) / (d || 1), push = Math.min(4, (want - d) * 0.5);
        small.x += ux * push; small.y += uy * push; big.x -= ux * push; big.y -= uy * push;
        collide(city, small, 8); collide(city, big, 8);
        if (A.isPlayer || B.isPlayer) emit(round, { type: 'even', x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 });
      }
      continue;
    }
    // take the small crowd's people who are inside the big one's reach
    const R2 = (R + 6) * (R + 6);
    let quota = 2 + Math.ceil(small.members.length / 14);
    for (let i = small.members.length - 1; i >= 0 && quota > 0; i--) {
      const p = small.members[i];
      const dx = p.x - big.x, dy = p.y - big.y;
      if (dx * dx + dy * dy < R2) {
        small.members.splice(i, 1); p.owner = big.id; p.joinT = 0; big.members.push(p); quota--;
        emit(round, { type: 'steal', x: p.x, y: p.y, from: small.id, to: big.id, color: big.color });
      }
    }
    // the leader alone is caught: the crowd is out, the leader joins too
    if (small.members.length === 0 && d < R) {
      small.alive = false; small.outAt = round.time; small.takenBy = big.id; round.outCount++;
      small.place = crowds.filter(c => c.alive).length + 1;
      const p = addPerson(round, small.x, small.y, big.id);
      if (p) big.members.push(p);
      big.absorbedCount++;
      emit(round, { type: 'out', id: small.id, by: big.id, x: small.x, y: small.y, color: small.color });
    }
  }

  for (const c of crowds) if (c.alive) c.peak = Math.max(c.peak, sizeOf(c));

  // compact the people list now and then: people who left a crowd stay in it
  // as members of another, so only nothing is ever removed — the cap is enough

  // keep the streets busy
  round.spawnTimer -= dt;
  let neutrals = 0;
  for (const p of people) if (p.owner === -1) neutrals++;
  const want = round.targetNeutrals * (round.time < round.duration * 0.6 ? 0.7 : 0.45);
  if (round.spawnTimer <= 0 && neutrals < want) {
    round.spawnTimer = 0.12;
    spawnNeutral(round, false);
  }

  // rush hour: twice a round a tram drops a big group at one stop. The arrow
  // on screen points at it the moment it lands; bots hear about it later.
  if (spec.bots > 0) for (const at of [28, 58]) {
    if (round.time - dt < at && round.time >= at) {
      const pts = [];
      for (let j = 0; j <= city.rows; j++) for (let i = 0; i <= city.cols; i++) pts.push({ x: line(i), y: line(j) });
      // somewhere away from every crowd
      let best = pts[0], bs = -1;
      for (const pt of pts) {
        let d = Infinity;
        for (const c of crowds) if (c.alive) d = Math.min(d, Math.hypot(pt.x - c.x, pt.y - c.y));
        d = Math.min(d, 900) + round.rnd() * 300;
        if (d > bs) { bs = d; best = pt; }
      }
      const n = 26 + spec.bots * 5;
      for (let k = 0; k < n; k++) {
        const a = round.rnd() * 6.283, r = 10 + round.rnd() * 30;
        const p = addPerson(round, best.x + Math.cos(a) * r, best.y + Math.sin(a) * r, -1);
        if (p) { p.spawnT = 0; collide(city, p, 4); }
      }
      round.rush = { x: best.x, y: best.y, t: round.time, n };
      emit(round, { type: 'rush', x: best.x, y: best.y, n });
    }
  }
  if (round.rush && round.time - round.rush.t > 14) round.rush = null;

  // power-ups
  if (spec.powerups) {
    round.puTimer -= dt;
    if (round.puTimer <= 0 && round.powerups.length < 3) { spawnPowerup(round); round.puTimer = 9 + round.rnd() * 5; }
    for (let i = round.powerups.length - 1; i >= 0; i--) {
      const pu = round.powerups[i]; pu.t += dt;
      for (const c of crowds) {
        if (!c.alive) continue;
        if (Math.hypot(pu.x - c.x, pu.y - c.y) < radiusOf(sizeOf(c)) + 12) {
          c.boost[pu.kind] = pu.kind === 'mega' ? 7 : 5;
          round.powerups.splice(i, 1);
          emit(round, { type: 'power', kind: pu.kind, x: pu.x, y: pu.y, player: c.isPlayer, color: c.color });
          break;
        }
      }
    }
  }

  // the round ends
  const player = crowds[0];
  const alive = crowds.filter(c => c.alive);
  if (!player.alive) return finish(round, 'absorbed');
  if (spec.goal.type === 'count' && sizeOf(player) >= spec.goal.value) return finish(round, 'goal');
  if (spec.bots > 0 && alive.length === 1) return finish(round, 'last');
  if (round.time >= round.duration) return finish(round, 'time');
}

export function standings(round) {
  const alive = round.crowds.filter(c => c.alive).sort((a, b) => sizeOf(b) - sizeOf(a) || a.id - b.id);
  const out = round.crowds.filter(c => !c.alive).sort((a, b) => b.outAt - a.outAt);
  return alive.concat(out);
}

function finish(round, why) {
  round.over = true;
  const table = standings(round);
  const player = round.crowds[0];
  const place = table.indexOf(player) + 1;
  const size = sizeOf(player);
  const g = round.spec.goal;
  let passed;
  if (g.type === 'count') passed = size >= g.value || (why === 'time' && place === 1 && size >= g.value);
  else passed = player.alive && place <= g.value;
  const second = table.find(c => c !== player);
  let stars = 0;
  if (passed) {
    stars = 1;
    if (g.type === 'count') { if (round.time < round.duration * 0.5) stars++; if (round.time < round.duration * 0.3) stars++; }
    else {
      if (place === 1) stars++;
      if (place === 1 && (!second || size >= sizeOf(second) * 2)) stars++;
    }
  }
  round.result = { why, place, size, peak: player.peak, passed, stars, time: round.time,
    absorbed: player.absorbedCount, takenBy: player.takenBy,
    table: table.map(c => ({ name: c.name, color: c.color, size: sizeOf(c), peak: c.peak, alive: c.alive, isPlayer: c.isPlayer })) };
  emit(round, { type: 'over' });
}
