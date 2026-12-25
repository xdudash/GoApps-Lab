// Sinkhole — the simulation. Pure logic, no DOM and no Math.random, so a level
// can be played out in a few milliseconds by the reference bot that sets its
// targets, and the daily town behaves the same for everyone.
import { mulberry32 } from './rng.js';

export const R0 = 14;               // starting radius
const CELL = 80;
export const TIERS = [
  ['POTHOLE', 0], ['SINKHOLE', 24], ['CRATER', 40], ['CHASM', 62], ['ABYSS', 92], ['VOID', 130]
];
export const tierOf = r => TIERS.reduce((a, t, i) => r >= t[1] ? i : a, 0);
export const canEat = (r, s) => s <= r * 0.9;
const speedOf = r => 74 + Math.min(r, 110) * 0.42;
// Radius from swallowed mass. A power law below a square root: the first
// mouthfuls swell the hole fast, the last towers less so, which keeps a
// two-minute rush from ending with the whole town gone in the first minute.
export const LAWS = { rush: [180, 0.34], solo: [110, 0.41] };
export const radiusOf = (G, law = LAWS.rush) => R0 * Math.pow(1 + G / law[0], law[1]);

export function createSim(world, opts) {
  const rng = mulberry32((opts.seed ^ 0x5bd1e995) >>> 0);
  const W = world.W, H = world.H;
  const objects = world.objects;
  const grid = new Map();
  const movers = [];
  let totalMass = 0;
  for (const o of objects) {
    totalMass += o.m;
    if (o.walker || o.vx || o.vy) { movers.push(o); continue; }
    const k = key(o.x, o.y);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(o);
  }
  function key(x, y) { return (Math.floor(x / CELL) & 0xffff) * 65536 + (Math.floor(y / CELL) & 0xffff); }
  function near(x, y, rad, fn) {
    const x0 = Math.floor((x - rad) / CELL), x1 = Math.floor((x + rad) / CELL);
    const y0 = Math.floor((y - rad) / CELL), y1 = Math.floor((y + rad) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      const list = grid.get((i & 0xffff) * 65536 + (j & 0xffff));
      if (list) for (const o of list) if (o.state === 0) fn(o);
    }
    for (const o of movers) if (o.state === 0 && Math.abs(o.x - x) < rad && Math.abs(o.y - y) < rad) fn(o);
  }

  const law = opts.mode === 'rush' ? LAWS.rush : LAWS.solo;
  const holes = opts.holes.map((h, i) => ({
    id: i, name: h.name, bot: !!h.bot, skill: h.skill || 1, skin: h.skin || 0,
    x: 0, y: 0, vx: 0, vy: 0, r: R0, G: 0, score: 0, eaten: 0, kills: 0, deaths: 0,
    alive: true, respawn: 0, into: null, intoT: 0, tier: 0, combo: 0, comboT: 0,
    think: rng() * 0.25, tx: 0, ty: 0, wander: null, maxR: R0, spawnGuard: 0
  }));
  // spawn spread around the map, on roads so nothing is swallowed at t=0
  holes.forEach((h, i) => {
    if (holes.length === 1) { h.x = opts.spawn ? opts.spawn.x : W / 2; h.y = opts.spawn ? opts.spawn.y : H - 22; return; }
    const a = (i / holes.length) * Math.PI * 2 + 0.3;
    h.x = clamp(W / 2 + Math.cos(a) * W * 0.32, 30, W - 30);
    h.y = clamp(H / 2 + Math.sin(a) * H * 0.32, 30, H - 30);
  });

  const sim = {
    world, W, H, holes, objects, movers, time: opts.time, elapsed: 0, totalMass, eatenMass: 0,
    events: [], over: false, falling: [], mode: opts.mode,
    get pct() { return totalMass ? this.eatenMass / totalMass * 100 : 0; },
    step, near
  };

  function emit(e) { if (sim.events.length < 200) sim.events.push(e); }

  function step(dt, input) {
    if (sim.over) return;
    sim.elapsed += dt;
    sim.time -= dt;
    // ---- holes move
    for (const h of holes) {
      if (!h.alive) {
        if (h.into) { h.intoT += dt; }
        h.respawn -= dt;
        if (h.respawn <= 0) respawn(h);
        continue;
      }
      let ix = 0, iy = 0;
      if (h.bot) { brain(h, dt); ix = h.tx; iy = h.ty; }
      else if (input) { ix = input.x; iy = input.y; }
      const sp = speedOf(h.r) * (h.bot ? 0.56 + h.skill * 0.3 : 1);
      const k = Math.min(1, dt * 9);
      h.vx += (ix * sp - h.vx) * k;
      h.vy += (iy * sp - h.vy) * k;
      h.x = clamp(h.x + h.vx * dt, h.r * 0.4, W - h.r * 0.4);
      h.y = clamp(h.y + h.vy * dt, h.r * 0.4, H - h.r * 0.4);
      // radius eases toward its mass, so growth reads as a swell, not a jump
      const target = radiusOf(h.G, law);
      h.r += (target - h.r) * Math.min(1, dt * 5);
      h.maxR = Math.max(h.maxR, h.r);
      const t = tierOf(h.r);
      if (t > h.tier) { h.tier = t; emit({ type: 'tier', hole: h, tier: t }); }
      h.comboT -= dt;
      if (h.comboT <= 0) h.combo = 0;
      h.spawnGuard -= dt;
    }
    // ---- movers
    for (const o of movers) {
      if (o.state !== 0) continue;
      if (o.walker) walk(o, dt);
      else drive(o, dt);
    }
    // ---- swallowing objects
    for (const h of holes) {
      if (!h.alive) continue;
      near(h.x, h.y, h.r + 40, o => {
        const d = Math.hypot(o.x - h.x, o.y - h.y);
        if (canEat(h.r, o.s)) {
          if (d < h.r - o.s * 0.35) startFall(o, h);
        } else if (d < h.r + o.s * 0.6) {
          o.wob = Math.min(1, o.wob + dt * 4);
          o.wx = h.x; o.wy = h.y;
        }
      });
    }
    for (let i = sim.falling.length - 1; i >= 0; i--) {
      const o = sim.falling[i], f = o.fall;
      f.t += dt;
      const p = Math.min(1, f.t / f.dur);
      const hh = f.h;
      o.x = hh.x + f.ox * (1 - p * 0.9);
      o.y = hh.y + f.oy * (1 - p * 0.9);
      if (p >= 1) {
        o.state = 2;
        sim.falling.splice(i, 1);
        gain(hh, o);
      }
    }
    // ---- holes swallowing holes
    for (const a of holes) {
      if (!a.alive) continue;
      for (const b of holes) {
        if (a === b || !b.alive || b.spawnGuard > 0) continue;
        if (a.r > b.r * 1.18 && Math.hypot(a.x - b.x, a.y - b.y) < a.r - b.r * 0.3) {
          b.alive = false; b.into = a; b.intoT = 0; b.respawn = 3; b.deaths++;
          b.ix = b.x - a.x; b.iy = b.y - a.y;
          a.G += b.G * 0.18 + 120; a.score += Math.round(60 + b.G * 0.04); a.kills++;
          emit({ type: 'kill', by: a, hole: b });
        }
      }
    }
    for (const o of objects) if (o.wob > 0 && o.state === 0) o.wob = Math.max(0, o.wob - dt * 2);
    if (sim.time <= 0 || (opts.mode !== 'rush' && sim.pct >= 99.6)) { sim.time = Math.max(0, sim.time); sim.over = true; emit({ type: 'over' }); }
  }

  function startFall(o, h) {
    o.state = 1;
    o.fall = { h, t: 0, dur: 0.34 + Math.min(0.42, o.s / 90), ox: o.x - h.x, oy: o.y - h.y,
               spin: (o.x - h.x) >= 0 ? 1 : -1 };
    sim.falling.push(o);
    h.combo = h.comboT > 0 ? h.combo + 1 : 1;
    h.comboT = 0.45;
    emit({ type: 'fall', hole: h, o });
  }

  function gain(h, o) {
    h.G += o.m;
    const mult = 1 + Math.min(h.combo, 20) * 0.03;
    const pts = Math.max(1, Math.round(o.m * mult / 4));
    h.score += pts; h.eaten++;
    sim.eatenMass += o.m;
    emit({ type: 'gulp', hole: h, o, pts });
  }

  function respawn(h) {
    h.G = h.G * 0.55;
    h.r = radiusOf(h.G, law);
    h.alive = true; h.into = null; h.vx = h.vy = 0; h.spawnGuard = 2.2;
    let best = null, bestD = -1;
    for (let k = 0; k < 12; k++) {
      const x = 40 + rng() * (W - 80), y = 40 + rng() * (H - 80);
      let dmin = 1e9;
      for (const o of holes) if (o !== h && o.alive) dmin = Math.min(dmin, Math.hypot(o.x - x, o.y - y) - o.r);
      if (dmin > bestD) { bestD = dmin; best = { x, y }; }
    }
    h.x = best.x; h.y = best.y;
    emit({ type: 'respawn', hole: h });
  }

  function walk(o, dt) {
    let sp = 11, flee = null;
    for (const h of holes) {
      if (!h.alive || !canEat(h.r, o.s)) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      if (d < h.r + 46) { flee = h; break; }
    }
    if (flee) { o.hd = Math.atan2(o.y - flee.y, o.x - flee.x) + (rng() - 0.5) * 0.6; sp = 30; o.panic = 1; }
    else { if (rng() < dt * 0.4) o.hd += (rng() - 0.5) * 2; o.panic = Math.max(0, (o.panic || 0) - dt); }
    o.x += Math.cos(o.hd) * sp * dt; o.y += Math.sin(o.hd) * sp * dt;
    if (o.x < 6 || o.x > W - 6) { o.hd = Math.PI - o.hd; o.x = clamp(o.x, 6, W - 6); }
    if (o.y < 6 || o.y > H - 6) { o.hd = -o.hd; o.y = clamp(o.y, 6, H - 6); }
    o.step = (o.step || 0) + dt * sp;
  }
  function drive(o, dt) {
    o.x += o.vx * dt; o.y += o.vy * dt;
    if (o.vx && (o.x < 12 || o.x > W - 12)) { o.vx = -o.vx; o.y += o.vx > 0 ? -20 : 20; o.x = clamp(o.x, 12, W - 12); }
    if (o.vy && (o.y < 12 || o.y > H - 12)) { o.vy = -o.vy; o.x += o.vy > 0 ? 20 : -20; o.y = clamp(o.y, 12, H - 12); }
  }

  /** Bots: flee bigger holes, chase smaller ones, otherwise go for the best
   *  mass-per-distance they can eat. The reference run uses the same brain. */
  function brain(h, dt) {
    h.think -= dt;
    if (h.think > 0) return;
    h.think = 0.22 + rng() * 0.08 + (1 - h.skill) * 0.9;
    const lazy = rng() > h.skill;
    let fx = 0, fy = 0, threat = false;
    for (const o of holes) {
      if (o === h || !o.alive) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y) || 1;
      if (o.r > h.r * 1.18 && d < o.r + 120 + h.r) {
        const w = 1 - d / (o.r + 120 + h.r);
        fx += (h.x - o.x) / d * w * 2; fy += (h.y - o.y) / d * w * 2; threat = true;
      }
    }
    let tx = null, ty = null, best = 0;
    for (const o of holes) {
      if (o === h || !o.alive || o.spawnGuard > 0) continue;
      if (h.r > o.r * 1.25) {
        const d = Math.hypot(o.x - h.x, o.y - h.y);
        if (d < 240) { const v = (o.G + 400) / (d + 60) * 1.4 * h.skill; if (v > best) { best = v; tx = o.x; ty = o.y; } }
      }
    }
    near(h.x, h.y, 230 + h.r, o => {
      if (!canEat(h.r, o.s) || o.state !== 0) return;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      const v = lazy ? rng() * o.m / (d + 120) : o.m / (d + 30);
      if (v > best) { best = v; tx = o.x; ty = o.y; }
    });
    if (tx === null) {
      if (!h.wander || Math.hypot(h.wander.x - h.x, h.wander.y - h.y) < 40 || rng() < 0.05)
        h.wander = { x: 60 + rng() * (W - 120), y: 60 + rng() * (H - 120) };
      tx = h.wander.x; ty = h.wander.y;
    }
    let dx = tx - h.x, dy = ty - h.y;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    if (threat) { dx = dx * 0.35 + fx; dy = dy * 0.35 + fy; }
    // a weaker bot wobbles off its line
    const n = (1 - h.skill) * 1.6;
    dx += (rng() - 0.5) * n; dy += (rng() - 0.5) * n;
    const l = Math.hypot(dx, dy) || 1;
    const slow = dl < 10 ? dl / 10 : 1;
    h.tx = dx / l * slow; h.ty = dy / l * slow;
  }

  return sim;
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/** Plays a whole level with the reference bot, at 20 Hz, without drawing.
 *  Returns the share of the town it swallowed. */
export function referenceRun(world, def) {
  const sim = createSim(world, { seed: def.seed, time: 400, mode: 'solo',
                                  holes: [{ name: 'ref', bot: true, skill: 1 }], spawn: spawnOf(world) });
  const dt = 1 / 20;
  let guard = 0;
  while (!sim.over && guard++ < 20 * 400) { sim.step(dt, null); sim.events.length = 0; }
  return { pct: sim.pct, time: sim.elapsed };
}

/** Can every object in the town be eaten, if you eat the smallest first?
 *  A town that fails this would leave a level you can never clean. */
export function feasible(world) {
  const objs = world.objects.slice().sort((a, b) => a.s - b.s);
  let G = 0;
  for (const o of objs) {
    if (!canEat(radiusOf(G, LAWS.solo), o.s)) return false;
    G += o.m;
  }
  return true;
}

export function spawnOf(world) { return { x: world.W / 2, y: world.H - 22 }; }
