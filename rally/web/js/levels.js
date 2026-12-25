// Rally — levels. The first ten cities are set by hand to introduce one idea
// at a time; from 11 on, each city comes from its number, so level 40 is the
// same city for everyone, and the difficulty rises on a curve that stops short
// of what a careful player can beat (checked by tools/balance.js).
import { hash, mulberry32 } from './rng.js';

const HAND = [
  // n, cols, rows, bots, skill, neutrals, goal, extras
  { cols: 4, rows: 4, bots: 0, skill: 0, neutrals: 70, goal: { type: 'count', value: 25 }, tutorial: true, noParks: true,
    tip: 'Drag to lead. Walk into people to gather them.' },
  { cols: 5, rows: 5, bots: 1, skill: 0.15, neutrals: 95, goal: { type: 'place', value: 1 },
    tip: 'A bigger crowd takes a smaller one. Grow first, then hunt.' },
  { cols: 5, rows: 6, bots: 2, skill: 0.25, neutrals: 120, goal: { type: 'place', value: 2 },
    tip: 'Finish in the top 2. Red tags are bigger than you: keep away.' },
  { cols: 6, rows: 6, bots: 2, skill: 0.3, neutrals: 140, goal: { type: 'place', value: 1 }, powerups: true,
    tip: 'Grab a megaphone for a wider reach, sneakers for speed.' },
  { cols: 6, rows: 6, bots: 3, skill: 0.35, neutrals: 150, goal: { type: 'place', value: 2 }, powerups: true },
  { cols: 6, rows: 7, bots: 3, skill: 0.4, neutrals: 165, goal: { type: 'place', value: 1 }, powerups: true },
  { cols: 7, rows: 7, bots: 4, skill: 0.42, neutrals: 190, goal: { type: 'place', value: 2 }, powerups: true },
  { cols: 7, rows: 7, bots: 4, skill: 0.46, neutrals: 195, goal: { type: 'place', value: 1 }, powerups: true },
  { cols: 7, rows: 8, bots: 5, skill: 0.5, neutrals: 220, goal: { type: 'place', value: 2 }, powerups: true },
  { cols: 8, rows: 8, bots: 5, skill: 0.54, neutrals: 240, goal: { type: 'place', value: 1 }, powerups: true }
];

export const ROUND_TIME = 90;

export function levelSpec(n) {
  const seed = hash(`rally-level-${n}`);
  if (n <= HAND.length) {
    const h = HAND[n - 1];
    return { n, seed, time: ROUND_TIME, powerups: false, ...h };
  }
  const rnd = mulberry32(seed);
  const k = n - HAND.length;                       // 1, 2, 3 …
  // difficulty rises fast at first and flattens out
  const curve = 1 - Math.exp(-k / 22);             // 0 → 1
  const cols = 7 + Math.round(curve * 3 + rnd() * 1.4);
  const rows = cols + (rnd() < 0.5 ? 1 : 0);
  const bots = Math.min(8, 4 + Math.round(curve * 4 + rnd() * 0.8));
  const skill = Math.min(0.8, 0.5 + curve * 0.28 + (rnd() - 0.5) * 0.04);
  const neutrals = Math.round(cols * rows * (4.2 + rnd() * 0.6) + bots * 6);
  // most cities ask for the podium's top two; every third asks for first,
  // and every tenth is a capital: first place against a full field
  const capital = k % 10 === 0;
  const goal = { type: 'place', value: capital || k % 3 === 0 ? 1 : 2 };
  return { n, seed, time: ROUND_TIME, cols, rows, bots: capital ? 8 : bots, skill, neutrals, goal, powerups: true, capital };
}

export function dailySpec(seed, key) {
  const rnd = mulberry32(seed);
  const cols = 8 + Math.floor(rnd() * 2);
  return { n: 0, daily: true, key, seed, time: ROUND_TIME, cols, rows: cols + 1, bots: 6, skill: 0.62,
    neutrals: cols * (cols + 1) * 5, goal: { type: 'place', value: 3 }, powerups: true };
}

export function goalText(spec) {
  if (spec.goal.type === 'count') return `Gather ${spec.goal.value} people`;
  if (spec.goal.value === 1) return 'Finish 1st';
  return `Finish in the top ${spec.goal.value}`;
}

/** City names for the map: generated from the number, never real places. */
const A = ['North', 'Low', 'Old', 'New', 'East', 'West', 'High', 'Little', 'Upper', 'South', 'Bay', 'Mill'];
const B = ['Market', 'Harbor', 'Brick', 'Garden', 'Lantern', 'Copper', 'Maple', 'Signal', 'River', 'Clock', 'Velvet', 'Orchard', 'Station', 'Tram', 'Chalk', 'Cedar'];
const C = ['Town', 'Side', 'Square', 'Quarter', 'Heights', 'Row', 'Park', 'Yards', 'Gate', 'Point'];
const names = new Map();
export function cityName(n) {
  if (n === 0) return 'Daily City';
  if (names.has(n)) return names.get(n);
  // no repeat among the 40 cities before this one
  const recent = new Set();
  for (let k = Math.max(1, n - 40); k < n; k++) recent.add(cityName(k));
  const r = mulberry32(hash(`rally-name-${n}`));
  const pick = a => a[Math.floor(r() * a.length)];
  let name = '';
  for (let t = 0; t < 30; t++) {
    name = r() < 0.5 ? `${pick(A)} ${pick(B)}` : `${pick(B)} ${pick(C)}`;
    if (!recent.has(name)) break;
  }
  names.set(n, name);
  return name;
}
