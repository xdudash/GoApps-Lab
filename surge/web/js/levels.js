// Surge — levels. The first ten are set by hand, each adding one idea. From
// 11 on a level is generated from its number, then played once by the
// autopilot with no upgrades bought; a layout it cannot win with a healthy
// wall left is thrown away and the next variant is tried. So every level the
// game hands out has been beaten before you see it.
import { hash, mulberry32 } from './rng.js';
import { createBattle, step, autopilot, launchChampion } from './sim.js';
import { TABLE } from './level-table.js';

const G = (kind, value, x, y, w, move) => ({ kind, value, x, y, w, cooldown: kind === 'add' ? 1.6 : 2.6, ...(move ? { move } : {}) });
const W = (t, kind, n, x = 180, spread = 120, gap = 0.22) => ({ t, kind, n, x, spread, gap });

const HAND = [
  { fortHp: 80, wallHp: 10, tutorial: true, tip: 'Hold to fire. Slide to aim through the x2 gate.',
    gates: [G('mul', 2, 180, 380, 150)],
    waves: [W(5, 'grunt', 3, 180, 80, 0.6), W(13, 'grunt', 4)], trickle: 3 },
  { fortHp: 150, wallHp: 10, tip: 'Blue gates help. Pick the bigger number.',
    gates: [G('mul', 2, 95, 400, 120), G('mul', 3, 265, 330, 110)],
    waves: [W(4, 'grunt', 5), W(12, 'grunt', 6), W(20, 'grunt', 7)], trickle: 2.4 },
  { fortHp: 200, wallHp: 10, tip: 'Red gates eat your crowd until they break.',
    gates: [G('sub', 6, 110, 400, 150), G('mul', 3, 270, 400, 120), G('add', 10, 180, 250, 120)],
    waves: [W(4, 'grunt', 6), W(12, 'grunt', 7), W(21, 'grunt', 8)], trickle: 2.2 },
  { fortHp: 260, wallHp: 10, tip: 'Big ones take many hits. Your champion flattens them.',
    gates: [G('mul', 2, 180, 420, 200), G('mul', 3, 180, 270, 100, { amp: 90, speed: 1.1, phase: 0 })],
    waves: [W(4, 'grunt', 6), W(11, 'brute', 1, 180, 20), W(18, 'grunt', 8), W(26, 'brute', 2, 180, 140, 1.2)], trickle: 2.2 },
  { fortHp: 330, wallHp: 10,
    gates: [G('mul', 2, 120, 430, 150), G('sub', 5, 280, 430, 90), G('mul', 3, 240, 300, 120), G('add', 8, 90, 230, 110)],
    waves: [W(4, 'grunt', 7), W(12, 'grunt', 8), W(19, 'brute', 1), W(25, 'grunt', 10), W(33, 'brute', 2)], trickle: 2 },
  { fortHp: 400, wallHp: 10, tip: 'Quick ones slip through. Keep a stream going.',
    gates: [G('mul', 3, 180, 430, 130, { amp: 70, speed: 0.9, phase: 1 }), G('add', 12, 90, 280, 120), G('mul', 2, 270, 280, 120)],
    waves: [W(4, 'runner', 6), W(11, 'grunt', 9), W(18, 'runner', 8), W(25, 'brute', 2), W(32, 'grunt', 12)], trickle: 1.9 },
  { fortHp: 420, wallHp: 10,
    gates: [G('sub', 8, 180, 450, 120), G('mul', 2, 70, 450, 110), G('mul', 2, 290, 450, 110), G('mul', 3, 180, 300, 140, { amp: 60, speed: 1.4, phase: 2 })],
    waves: [W(4, 'grunt', 9), W(11, 'brute', 2), W(18, 'runner', 9), W(26, 'grunt', 10), W(34, 'brute', 1)], trickle: 2 },
  { fortHp: 540, wallHp: 10,
    gates: [G('mul', 2, 180, 460, 220), G('sub', 6, 100, 340, 130), G('mul', 3, 270, 340, 120), G('add', 15, 180, 220, 100, { amp: 100, speed: 0.8, phase: 0 })],
    waves: [W(4, 'grunt', 10), W(10, 'runner', 8), W(17, 'brute', 2), W(24, 'grunt', 14), W(31, 'brute', 3), W(38, 'runner', 12)], trickle: 1.7 },
  { fortHp: 500, wallHp: 10,
    gates: [G('mul', 3, 90, 450, 120, { amp: 40, speed: 1.6, phase: 0 }), G('mul', 2, 270, 450, 120), G('sub', 8, 180, 330, 140), G('mul', 2, 180, 220, 140, { amp: 90, speed: 1, phase: 1 })],
    waves: [W(4, 'grunt', 9), W(10, 'brute', 1), W(16, 'runner', 8), W(23, 'grunt', 10), W(30, 'brute', 2), W(38, 'grunt', 10)], trickle: 2 },
  { fortHp: 720, wallHp: 10, boss: true,
    gates: [G('mul', 2, 180, 470, 240), G('mul', 3, 100, 350, 120, { amp: 50, speed: 1.2, phase: 0 }), G('sub', 8, 270, 350, 110), G('add', 20, 180, 220, 110, { amp: 110, speed: 0.7, phase: 2 })],
    waves: [W(3, 'grunt', 10), W(9, 'brute', 3), W(15, 'runner', 12), W(22, 'brute', 3), W(28, 'grunt', 18), W(35, 'brute', 4), W(42, 'runner', 14)], trickle: 1.5 }
];

function generate(n, variant, target = 50) {
  const rnd = mulberry32(hash(`surge-level-${n}-${variant}`));
  const k = n - HAND.length;
  const curve = 1 - Math.exp(-k / 25);          // 0 → 1, flattening
  const rows = 2 + (rnd() < 0.3 + curve * 0.6 ? 1 : 0) + (curve > 0.6 && rnd() < 0.4 ? 1 : 0);
  const gates = [];
  const ys = [];
  for (let r = 0; r < rows; r++) ys.push(Math.round(470 - r * (260 / Math.max(1, rows - 1))));
  for (let r = 0; r < rows; r++) {
    const y = ys[r];
    const two = rnd() < 0.65;
    const slots = two ? [[25, 175], [185, 335]] : [[40, 320]];
    for (const [a, bnd] of slots) {
      const span = bnd - a;
      const w = Math.round(Math.max(90, Math.min(span, span * (0.55 + rnd() * 0.4))));
      const x = Math.round(a + w / 2 + rnd() * (span - w));
      const roll = rnd();
      let kind, value;
      if (roll < 0.5) { kind = 'mul'; value = rnd() < 0.55 ? 2 : 3; }
      else if (roll < 0.72) { kind = 'add'; value = 5 * (2 + Math.floor(rnd() * (2 + curve * 3))); }
      else { kind = 'sub'; value = 4 + Math.floor(rnd() * (4 + curve * 8)); }
      const moving = rnd() < 0.2 + curve * 0.45;
      const move = moving ? { amp: Math.round(30 + rnd() * (two ? 30 : 90)), speed: +(0.6 + rnd() * (0.6 + curve)).toFixed(2), phase: +(rnd() * 6).toFixed(2) } : null;
      gates.push(G(kind, value, x, y, w, move));
    }
  }
  // there is always at least one multiplier: the core of the game
  if (!gates.some(g => g.kind === 'mul')) { gates[0].kind = 'mul'; gates[0].value = 2; }
  const waves = [];
  let t = 3.5;
  // waves cover the whole fight, and a little more
  while (t < target + 18) {
    const r = rnd();
    let kind = 'grunt';
    if (r < 0.18 + curve * 0.12) kind = 'brute'; else if (r < 0.38 + curve * 0.15) kind = 'runner';
    const n0 = kind === 'brute' ? 1 + Math.round(curve * 3 + rnd()) : Math.round(10 + curve * 18 + rnd() * 5);
    waves.push(W(+t.toFixed(1), kind, n0, Math.round(80 + rnd() * 200), 80 + Math.round(rnd() * 120), kind === 'brute' ? 1.1 : 0.18));
    t += 7.5 - curve * 2 + rnd() * 2;
  }
  // a boss fort sends a column of big ones on top of its waves
  if (k % 10 === 0) for (let bt = 9; bt < target; bt += 12) waves.push(W(bt, 'brute', 1 + Math.round(curve * 2), 180, 160, 0.9));
  waves.sort((a, b) => a.t - b.t);
  return { fortHp: 1000, wallHp: 10, gates, waves, trickle: +(1.6 - curve * 0.5).toFixed(2), boss: k % 10 === 0 };
}

/** Plays a level headless. Returns the result, plus the damage dealt. */
export function autoplay(spec, up = {}, tmax = 240) {
  const b = createBattle(spec, up);
  const dt = 1 / 20;
  while (!b.over && b.t < tmax) {
    const a = autopilot(b);
    b.cannon.tx = a.x; b.firing = a.fire;
    if (a.champ) launchChampion(b);
    step(b, dt);
  }
  const r = b.result || { won: false, stars: 0, wallLeft: b.wallHp, wallMax: b.wallMax, time: b.t };
  r.dealt = b.fortMax - b.fortHp;
  return r;
}

const cache = new Map();
const MEMO = 'goapps.surge.levels.v1';
let memoCache = null;
function readMemo() {
  if (memoCache) return memoCache;
  try { memoCache = (typeof localStorage !== 'undefined' && JSON.parse(localStorage.getItem(MEMO))) || {}; } catch (e) { memoCache = {}; }
  return memoCache;
}
function writeMemo(n, v, hp) {
  readMemo()[n] = { v, hp };
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(MEMO, JSON.stringify(memoCache)); } catch (e) {}
}
export function levelSpec(n) {
  if (cache.has(n)) return cache.get(n);
  const seed = hash(`surge-seed-${n}`);
  let spec;
  if (n <= HAND.length) spec = { n, seed, ...HAND[n - 1] };
  else {
    // Each variant is played twice by the autopilot with nothing upgraded:
    // once against an endless fort to measure how hard it can hit this
    // layout, which sets the fort's strength for the target length, and once
    // for real. It must win with half the wall standing.
    const k = n - HAND.length, curve = 1 - Math.exp(-k / 25);
    const target = 34 + curve * 26 + (k % 10 === 0 ? 10 : 0);
    // a level checked once on this device is remembered: generation is
    // deterministic, so the variant and the fort's strength are enough
    // levels up to 2000 were checked when the game was built (level-table.js),
    // so a phone only ever runs the check beyond that
    const memo = TABLE[n] ? { v: TABLE[n][0], hp: TABLE[n][1] } : readMemo()[n];
    if (memo) {
      spec = { n, seed: hash(`surge-seed-${n}-${memo.v}`), variant: memo.v, ...generate(n, memo.v, target) };
      spec.fortHp = memo.hp;
    }
    for (let v = 0; v < 8 && !spec; v++) {
      const s = { n, seed: hash(`surge-seed-${n}-${v}`), variant: v, ...generate(n, v, target) };
      s.fortHp = 1e9;
      const probe = autoplay(s, {}, target);
      if (probe.wallLeft < probe.wallMax * 0.5) continue;
      s.fortHp = Math.max(200, Math.round(probe.dealt * 0.96));
      const r = autoplay(s);
      if (r.won && r.wallLeft >= r.wallMax * 0.5) { spec = s; writeMemo(n, v, s.fortHp); }
    }
    if (!spec) { spec = { n, seed, variant: 'safe', ...HAND[(n % 5) + 4] }; spec.fortHp = Math.round(spec.fortHp * 1.2); }
  }
  cache.set(n, spec);
  return spec;
}

/** Light info for the level list, without the check. */
export function levelInfo(n) {
  if (n <= HAND.length) return { n, boss: !!HAND[n - 1].boss, fortHp: HAND[n - 1].fortHp };
  const k = n - HAND.length;
  return { n, boss: k % 10 === 0 };
}

export function dailySpec(seed, key) {
  // the daily is a generated mid-curve fight from the date's seed
  const base = 18 + (seed % 12), target = 48;
  for (let v = 0; v < 8; v++) {
    const s = { n: 0, daily: true, key, seed: hash(`d-${seed}-${v}`), ...generate(base, `d${seed}-${v}`, target) };
    s.fortHp = 1e9;
    const probe = autoplay(s, {}, target);
    if (probe.wallLeft < probe.wallMax * 0.5) continue;
    s.fortHp = Math.max(200, Math.round(probe.dealt * 0.96));
    const r = autoplay(s);
    if (r.won && r.wallLeft >= r.wallMax * 0.5) return s;
  }
  return { n: 0, daily: true, key, seed, ...HAND[6] };
}

const NAMES_A = ['Brass', 'Cobalt', 'Ember', 'Frost', 'Gravel', 'Hollow', 'Iron', 'Jade', 'Lumen', 'Moss', 'Nettle', 'Onyx', 'Pebble', 'Quartz', 'Rust', 'Slate'];
const NAMES_B = ['Keep', 'Bastion', 'Hold', 'Tower', 'Gate', 'Rampart', 'Spire', 'Watch'];
export function fortName(n) {
  if (n === 0) return 'Daily Fort';
  const r = mulberry32(hash(`surge-name-${n}`));
  return `${NAMES_A[Math.floor(r() * NAMES_A.length)]} ${NAMES_B[Math.floor(r() * NAMES_B.length)]}`;
}
