// Surge — the simulation. Pure logic, no DOM: the browser draws it and
// tools/balance.mjs runs it headless to prove every level can be won with no
// upgrades bought.
//
// The lane is 360 wide and 640 tall. Your cannon sits at the bottom; the
// enemy fort at the top. Units you fire run up the lane. Gates in between
// multiply them (x2, x3), add a batch (+N) or eat them (−N). Enemy units walk
// down; a unit meeting an enemy trades hit points with it. Units reaching the
// fort damage it; enemies reaching your line damage your wall.
import { mulberry32 } from './rng.js';

export const LANE_W = 360, LANE_H = 640;
export const FORT_Y = 74;          // the fort's front edge
export const LINE_Y = 566;         // your wall
export const CANNON_Y = 598;
const MAX_UNITS = 460;
const UNIT_SPEED = 128, CHAMP_SPEED = 84;

export const UNIT_TYPES = [
  { id: 'pip', name: 'Pip', hp: 1, r: 5 },
  { id: 'guard', name: 'Guard', hp: 2, r: 5.6 },
  { id: 'knight', name: 'Knight', hp: 3, r: 6.2 }
];
export const ENEMY_TYPES = {
  grunt: { hp: 1, r: 5.4, speed: 46, wall: 1 },
  runner: { hp: 1, r: 4.8, speed: 82, wall: 1 },
  brute: { hp: 26, r: 13, speed: 28, wall: 3 }
};

/** Upgrade levels → numbers. */
export function stats(up) {
  const rate = up.rate || 1, champ = up.champ || 1, armor = up.armor || 1;
  return {
    fireEvery: 0.24 - (rate - 1) * 0.0125,         // 240 ms → ~128 ms at level 10
    unit: UNIT_TYPES[Math.min(UNIT_TYPES.length, armor) - 1],
    champNeed: 70 - (champ - 1) * 5,                // units fired per champion
    champHp: 18 + (champ - 1) * 4
  };
}

export function createBattle(spec, up = {}) {
  const st = stats(up);
  const gates = spec.gates.map((g, i) => ({ ...g, id: i, ox: g.x, charge: g.kind === 'sub' ? g.value : 1, cool: 0, flash: 0, hits: 0 }));
  return {
    spec, st, gates, units: [], enemies: [], t: 0, over: false, won: false, result: null,
    fortHp: spec.fortHp, fortMax: spec.fortHp, wallHp: spec.wallHp, wallMax: spec.wallHp,
    cannon: { x: LANE_W / 2, tx: LANE_W / 2, fireT: 0, recoil: 0 },
    firing: false, champ: 0, champReady: false, fired: 0, events: [], waveI: 0,
    spawnQ: [], made: 0, killed: 0, peak: 0, champs: 0, fortFlash: 0,
    rnd: mulberry32(spec.seed ^ 0x9e3779b9)
  };
}

function emit(b, e) { b.events.push(e); }

function addUnit(b, x, y, kind, hp, passed) {
  if (b.units.length >= MAX_UNITS && kind !== 'champ') return null;
  const u = { x, y, kind, hp, r: kind === 'champ' ? 13 : b.st.unit.r, passed: passed ? passed.slice() : [],
    vx: 0, born: b.t, wob: b.rnd() * 6.28 };
  b.units.push(u);
  b.made++;
  return u;
}

export function launchChampion(b) {
  if (!b.champReady || b.over) return false;
  b.champReady = false; b.champ = 0; b.champs++;
  addUnit(b, b.cannon.x, CANNON_Y - 22, 'champ', b.st.champHp, null);
  b.cannon.recoil = 1;
  emit(b, { type: 'champ', x: b.cannon.x });
  return true;
}

export function gateX(g, t) {
  if (!g.move) return g.ox;
  return g.ox + Math.sin(t * g.move.speed + g.move.phase) * g.move.amp;
}

export function step(b, dt) {
  if (b.over) return;
  b.t += dt;
  const { spec, gates, units, enemies } = b;

  // cannon: follows the thumb quickly, fires while held
  const c = b.cannon;
  c.x += (c.tx - c.x) * Math.min(1, dt * 18);
  c.x = Math.max(22, Math.min(LANE_W - 22, c.x));
  c.recoil = Math.max(0, c.recoil - dt * 6);
  c.fireT -= dt;
  if (b.firing && c.fireT <= 0) {
    c.fireT = b.st.fireEvery;
    const u = addUnit(b, c.x + (b.rnd() - 0.5) * 6, CANNON_Y - 20, 'unit', b.st.unit.hp, null);
    if (u) {
      b.fired++; c.recoil = 1;
      if (!b.champReady) { b.champ++; if (b.champ >= b.st.champNeed) { b.champReady = true; emit(b, { type: 'champReady' }); } }
      emit(b, { type: 'fire', x: c.x });
    }
  }

  // gates move and recharge
  for (const g of gates) {
    g.x = gateX(g, b.t);
    g.flash = Math.max(0, g.flash - dt * 4);
    if (g.kind === 'add' && g.charge < 1) g.charge = Math.min(1, g.charge + dt / g.cooldown);
    if (g.kind === 'sub') {
      if (g.cool > 0) { g.cool -= dt; if (g.cool <= 0) g.charge = g.value; }
    }
  }

  // units run up
  const spawned = [];
  for (const u of units) {
    const sp = u.kind === 'champ' ? CHAMP_SPEED : UNIT_SPEED;
    const py = u.y;
    u.y -= sp * dt;
    // a slight pull to spread a column into a stream
    u.x += u.vx * dt; u.vx *= Math.pow(0.9, dt * 60);
    if (u.x < 8) { u.x = 8; u.vx = Math.abs(u.vx); } else if (u.x > LANE_W - 8) { u.x = LANE_W - 8; u.vx = -Math.abs(u.vx); }
    for (const g of gates) {
      if (u.passed.includes(g.id)) continue;
      // crossed the gate's line this step, inside its span
      if (py >= g.y && u.y < g.y && Math.abs(u.x - g.x) <= g.w / 2) {
        u.passed.push(g.id);
        if (g.kind === 'mul') {
          const extra = u.kind === 'champ' ? (g.value - 1) * 4 : g.value - 1;
          for (let k = 0; k < extra; k++) spawned.push({ x: u.x + (k % 2 ? 1 : -1) * (5 + 3 * k), y: u.y - 2 - (k >> 1) * 3, vx: (k % 2 ? 1 : -1) * (46 + k * 16) * (0.7 + b.rnd() * 0.6), passed: u.passed });
          g.flash = 1; g.hits++;
          emit(b, { type: 'mul', x: u.x, y: g.y, v: g.value, champ: u.kind === 'champ' });
        } else if (g.kind === 'add') {
          if (g.charge >= 1) {
            g.charge = 0; g.flash = 1; g.hits++;
            for (let k = 0; k < g.value; k++) spawned.push({ x: g.x + (k / Math.max(1, g.value - 1) - 0.5) * g.w * 0.8, y: g.y - 6 - (k % 3) * 5, vx: 0, passed: u.passed });
            emit(b, { type: 'add', x: g.x, y: g.y, v: g.value });
          }
        } else if (g.kind === 'sub') {
          if (g.charge > 0 && g.cool <= 0) {
            const take = u.kind === 'champ' ? Math.min(g.charge, 6) : 1;
            g.charge -= take; g.flash = 1;
            if (u.kind === 'champ') { u.hp -= take; if (u.hp <= 0) u.dead = true; }
            else u.dead = true;
            emit(b, { type: 'sub', x: u.x, y: g.y });
            if (g.charge <= 0) { g.cool = g.cooldown; emit(b, { type: 'gateBreak', x: g.x, y: g.y }); }
          }
        }
      }
    }
    // the fort
    if (!u.dead && u.y <= FORT_Y) {
      u.dead = true;
      const dmg = u.kind === 'champ' ? Math.max(6, u.hp) : 1;
      b.fortHp -= dmg; b.fortFlash = 1;
      emit(b, { type: 'fortHit', x: u.x, dmg, champ: u.kind === 'champ' });
    }
  }
  for (const s of spawned) {
    const u = addUnit(b, Math.max(8, Math.min(LANE_W - 8, s.x)), s.y, 'unit', b.st.unit.hp, s.passed);
    if (u) u.vx = s.vx;
  }

  // enemy waves: the schedule, then the fort keeps sending a trickle
  while (b.waveI < spec.waves.length && spec.waves[b.waveI].t <= b.t) {
    const w = spec.waves[b.waveI++];
    for (let k = 0; k < w.n; k++) b.spawnQ.push({ at: b.t + k * (w.gap || 0.16), kind: w.kind, x: w.x + (b.rnd() - 0.5) * (w.spread || 60) });
    emit(b, { type: 'wave', kind: w.kind, n: w.n });
  }
  if (b.waveI >= spec.waves.length && spec.trickle && b.spawnQ.length === 0) {
    b.trickleT = (b.trickleT || 0) - dt;
    if (b.trickleT <= 0) { b.trickleT = spec.trickle; b.spawnQ.push({ at: b.t, kind: 'grunt', x: 60 + b.rnd() * 240 }); }
  }
  for (let i = b.spawnQ.length - 1; i >= 0; i--) {
    const q = b.spawnQ[i];
    if (q.at > b.t) continue;
    b.spawnQ.splice(i, 1);
    const T = ENEMY_TYPES[q.kind];
    enemies.push({ x: Math.max(14, Math.min(LANE_W - 14, q.x)), y: FORT_Y + 8, kind: q.kind, hp: T.hp, max: T.hp, r: T.r, speed: T.speed, hit: 0, wob: b.rnd() * 6 });
  }

  // enemies walk down
  for (const e of enemies) {
    e.y += e.speed * dt; e.hit = Math.max(0, e.hit - dt * 5);
    if (e.y >= LINE_Y) {
      e.dead = true;
      b.wallHp -= ENEMY_TYPES[e.kind].wall;
      emit(b, { type: 'wallHit', x: e.x, dmg: ENEMY_TYPES[e.kind].wall });
    }
  }

  // clashes: a unit and an enemy that touch trade hit points
  for (const e of enemies) {
    if (e.dead) continue;
    for (const u of units) {
      if (u.dead) continue;
      const dx = u.x - e.x, dy = u.y - e.y, rr = u.r + e.r;
      if (dx * dx + dy * dy > rr * rr) continue;
      const t = Math.min(u.hp, e.hp);
      u.hp -= t; e.hp -= t; e.hit = 1;
      if (u.hp <= 0) u.dead = true;
      if (e.hp <= 0) { e.dead = true; b.killed++; emit(b, { type: 'kill', x: e.x, y: e.y, kind: e.kind }); break; }
      emit(b, { type: 'clash', x: e.x, y: e.y });
    }
  }

  // clean up
  if (units.some(u => u.dead)) b.units = units.filter(u => !u.dead);
  if (enemies.some(e => e.dead)) b.enemies = enemies.filter(e => !e.dead);
  b.peak = Math.max(b.peak, b.units.length);
  b.fortFlash = Math.max(0, b.fortFlash - dt * 5);

  if (b.fortHp <= 0) { b.fortHp = 0; return finish(b, true); }
  if (b.wallHp <= 0) { b.wallHp = 0; return finish(b, false); }
}

function finish(b, won) {
  b.over = true; b.won = won;
  const k = b.wallHp / b.wallMax;
  const stars = won ? (k >= 0.8 ? 3 : k >= 0.4 ? 2 : 1) : 0;
  b.result = { won, stars, time: b.t, fired: b.fired, made: b.made, killed: b.killed, peak: b.peak, champs: b.champs,
    fortLeft: b.fortHp, fortMax: b.fortMax, wallLeft: b.wallHp, wallMax: b.wallMax };
  emit(b, { type: won ? 'win' : 'lose' });
}

// ----- the autopilot: used by the balance check and the headless tests ------

/** Where a careful player would hold the cannon: under the gate path that
 *  multiplies the most, unless enemies are close to the wall. */
export function autopilot(b) {
  // threat: the lowest enemy below the halfway line gets shot at directly
  let low = null;
  for (const e of b.enemies) if (e.y > 360 && (!low || e.y > low.y)) low = e;
  if (low && low.y > 430) return { x: low.x, fire: true, champ: b.champReady && low.kind === 'brute' };
  // otherwise score columns by the gates a unit fired there would cross
  let bestX = LANE_W / 2, bs = -Infinity;
  for (let x = 24; x <= LANE_W - 24; x += 12) {
    let s = 1;
    for (const g of b.gates) {
      // where the gate will be when a unit arrives
      const tArr = (CANNON_Y - g.y) / UNIT_SPEED;
      const gx = gateX(g, b.t + tArr);
      if (Math.abs(x - gx) > g.w / 2 - 4) continue;
      if (g.kind === 'mul') s *= g.value;
      else if (g.kind === 'add') s += g.charge >= 0.8 ? g.value * 0.25 : 0;
      else if (g.kind === 'sub') s -= g.cool > 0 ? 0 : 3;
    }
    s -= Math.abs(x - b.cannon.x) * 0.002;
    if (s > bs) { bs = s; bestX = x; }
  }
  return { x: bestX, fire: true, champ: b.champReady };
}
