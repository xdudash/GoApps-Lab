// Sinkhole — level calibration. Every solo town is first played out by the
// reference bot. If the bot cannot clean it (a building too big for the mass
// around it), the town is rebuilt from the next seed. The clock is then set
// from the bot's own clearing time with a margin that narrows level by level,
// so a level can never ask for more than can be done.
import { buildTown, levelDef, DAILY } from './world.js';
import { referenceRun, feasible } from './sim.js';

const memo = new Map();

export function slackFor(n) {
  if (n <= 1) return 2.8;
  if (n <= 10) return 2.6 - n * 0.07;          // 2.46 .. 1.9
  return Math.max(1.45, 1.9 - (n - 10) * 0.015);
}

function calibrate(def, slack) {
  for (let k = 0; k < 8; k++) {
    const d = { ...def, seed: def.seed + k * 104729 };
    const w = buildTown(d);
    if (!feasible(w)) continue;
    const ref = referenceRun(w, d);
    if (ref.pct < 99) continue;
    const time = Math.max(30, Math.ceil(ref.time * slack / 5) * 5);
    return { ...d, time, refTime: ref.time };
  }
  return { ...def, time: Math.max(60, def.time || 90) };
}

/** Level n, calibrated, cached for the session. */
export function level(n) {
  if (!memo.has(n)) memo.set(n, calibrate(levelDef(n), slackFor(n)));
  return memo.get(n);
}
export function daily(seed) {
  const k = 'd' + seed;
  if (!memo.has(k)) memo.set(k, calibrate(DAILY(seed), 1.55));
  return memo.get(k);
}
/** A fresh, unplayed copy of a calibrated town. */
export const townFor = def => buildTown(def);

export const STAR_PCT = [70, 88, 99];
export const starsFor = pct => STAR_PCT.reduce((a, t) => pct >= t ? a + 1 : a, 0);
