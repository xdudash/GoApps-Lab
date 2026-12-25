// Claim — islands. The first ten are laid out by hand to teach one idea each;
// from eleven on, islands come from a seed so level n is always the same
// island, with a slow, capped rise in size, rivals and rival cunning.
import { mulberry32, hash } from './rng.js';

// cells: 0 ground · 1 rock · 2 water
// goal: claim (own pct% of the island) · ko (cut down n rivals) · top (lead when the clock ends)
const HAND = [
  { name: 'First Landing', size: 38, bots: 6, ai: 0.0, goal: { type: 'claim', pct: 10 }, time: 180, gems: 6,
    shape: 'square', feats: [], tutorial: true },
  { name: 'Lily Pond', size: 42, bots: 6, ai: 0.08, goal: { type: 'claim', pct: 13 }, time: 180, gems: 8,
    shape: 'square', feats: [{ k: 2, t: 'disc', x: 0.5, y: 0.32, r: 3.6 }] },
  { name: 'Cutters Bay', size: 42, bots: 6, ai: 0.12, goal: { type: 'ko', n: 1 }, time: 150, gems: 8,
    shape: 'round', feats: [], hint: 'Cross a rival\u2019s trail to cut them down' },
  { name: 'Standing Stones', size: 46, bots: 6, ai: 0.2, goal: { type: 'claim', pct: 16 }, time: 180, gems: 9,
    shape: 'square', feats: [{ k: 1, t: 'disc', x: 0.25, y: 0.25, r: 2.2 }, { k: 1, t: 'disc', x: 0.75, y: 0.25, r: 2.2 },
      { k: 1, t: 'disc', x: 0.25, y: 0.75, r: 2.2 }, { k: 1, t: 'disc', x: 0.75, y: 0.75, r: 2.2 }] },
  { name: 'Hundred Seconds', size: 44, bots: 7, ai: 0.25, goal: { type: 'top' }, time: 100, gems: 8,
    shape: 'round', feats: [], hint: 'Hold the biggest share when the clock runs out' },
  { name: 'Twin Lakes', size: 48, bots: 7, ai: 0.3, goal: { type: 'claim', pct: 18 }, time: 180, gems: 10,
    shape: 'round', feats: [{ k: 2, t: 'disc', x: 0.32, y: 0.4, r: 3.2 }, { k: 2, t: 'disc', x: 0.68, y: 0.6, r: 3.2 }] },
  { name: 'Hunter\u2019s Moon', size: 46, bots: 7, ai: 0.36, goal: { type: 'ko', n: 2 }, time: 150, gems: 9,
    shape: 'square', feats: [{ k: 1, t: 'bar', x: 0.5, y: 0.5, w: 8, h: 2 }] },
  { name: 'The Long Walls', size: 50, bots: 8, ai: 0.42, goal: { type: 'claim', pct: 20 }, time: 190, gems: 11,
    shape: 'square', feats: [{ k: 1, t: 'bar', x: 0.3, y: 0.5, w: 2, h: 14 }, { k: 1, t: 'bar', x: 0.7, y: 0.5, w: 2, h: 14 }] },
  { name: 'Tide Clock', size: 48, bots: 8, ai: 0.48, goal: { type: 'top' }, time: 110, gems: 10,
    shape: 'round', feats: [{ k: 2, t: 'disc', x: 0.5, y: 0.5, r: 3 }] },
  { name: 'Crown Isle', size: 52, bots: 8, ai: 0.54, goal: { type: 'claim', pct: 22 }, time: 200, gems: 12,
    shape: 'round', feats: [{ k: 1, t: 'disc', x: 0.3, y: 0.3, r: 2 }, { k: 1, t: 'disc', x: 0.7, y: 0.7, r: 2 },
      { k: 2, t: 'disc', x: 0.7, y: 0.3, r: 2.6 }, { k: 2, t: 'disc', x: 0.3, y: 0.7, r: 2.6 }] }
];

const SYL_A = ['Drift', 'Salt', 'Amber', 'Coral', 'Marrow', 'Gull', 'Kelp', 'Ember', 'Fog', 'Reed', 'Brine', 'Cinder', 'Moss', 'Tern', 'Dune', 'Pearl', 'Shale', 'Cove', 'Ash', 'Wind'];
const SYL_B = ['Cay', 'Reach', 'Holm', 'Isle', 'Key', 'Spit', 'Atoll', 'Point', 'Shoal', 'Rock', 'Strand', 'Head', 'Mere', 'Ness', 'Bank'];

export const HAND_COUNT = HAND.length;

export function levelDef(n) {
  if (n <= HAND.length) return { n, ...structuredClone(HAND[n - 1]) };
  const r = mulberry32(hash(`claim-level-${n}`));
  const d = Math.min(1, (n - HAND.length) / 45);           // difficulty, 0..1, capped
  const size = 48 + Math.round(d * 12) + Math.floor(r() * 4);
  const bots = Math.min(10, 7 + Math.floor(d * 3 + r() * 1.2));
  const ai = Math.min(0.95, 0.55 + d * 0.4);
  const cycle = n % 4;
  const goal = cycle === 0 ? { type: 'ko', n: 2 + Math.floor(d * 2.5) }
             : cycle === 3 ? { type: 'top' }
             : { type: 'claim', pct: Math.round(20 + d * 8) };
  const time = goal.type === 'top' ? 110 + Math.floor(r() * 4) * 10 : goal.type === 'ko' ? 160 : 200;
  const feats = [];
  const nf = 1 + Math.floor(r() * (2 + d * 3));
  for (let i = 0; i < nf; i++) {
    // features stay off the middle ring where the player lands
    let x, y, tries = 0;
    do { x = 0.15 + r() * 0.7; y = 0.15 + r() * 0.7; tries++; }
    while (tries < 20 && Math.hypot(x - 0.5, y - 0.62) < 0.2);
    const k = r() < 0.5 ? 1 : 2;
    if (r() < 0.6) feats.push({ k, t: 'disc', x, y, r: 1.8 + r() * 2.2 });
    else {
      const horiz = r() < 0.5, len = 6 + Math.floor(r() * 8);
      feats.push({ k, t: 'bar', x, y, w: horiz ? len : 2, h: horiz ? 2 : len });
    }
  }
  return { n, name: `${SYL_A[Math.floor(r() * SYL_A.length)]} ${SYL_B[Math.floor(r() * SYL_B.length)]}`,
    size, bots, ai, goal, time, gems: 10 + Math.floor(size / 6), shape: r() < 0.5 ? 'round' : 'square', feats };
}

/** The daily island: one seed for the date, one round for score. */
export function dailyDef(seed) {
  const r = mulberry32(seed);
  const feats = [];
  for (let i = 0; i < 3 + Math.floor(r() * 3); i++) {
    let x, y; do { x = 0.15 + r() * 0.7; y = 0.15 + r() * 0.7; } while (Math.hypot(x - 0.5, y - 0.62) < 0.2);
    feats.push({ k: r() < 0.5 ? 1 : 2, t: 'disc', x, y, r: 1.8 + r() * 2 });
  }
  return { n: 0, daily: true, name: 'Daily Island', size: 54, bots: 8, ai: 0.5, goal: { type: 'score' }, time: 120,
    gems: 14, shape: r() < 0.5 ? 'round' : 'square', feats, seed };
}

/** The tile grid for a level: shape, rocks and water. */
export function buildGrid(def) {
  const N = def.size, g = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (def.shape === 'round') {
      const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1;
      if (Math.pow(Math.abs(u), 3.2) + Math.pow(Math.abs(v), 3.2) > 1) g[y * N + x] = 2;
    }
  }
  for (const f of def.feats) {
    const cx = f.x * N, cy = f.y * N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let hit;
      if (f.t === 'disc') hit = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= f.r;
      else hit = Math.abs(x + 0.5 - cx) <= f.w / 2 && Math.abs(y + 0.5 - cy) <= f.h / 2;
      if (hit) g[y * N + x] = f.k;
    }
  }
  return g;
}
