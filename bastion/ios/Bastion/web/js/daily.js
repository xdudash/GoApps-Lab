// Keepfall — the daily siege is checked before anyone plays it: a reference
// gunner with perfect aim (the lords' own solver, no hand shake) must topple
// the keep in at most six of the eight shots, with the day's real wind. If it
// cannot, the castle is rebuilt from the next seed. Everyone gets the same
// result, because the check itself is deterministic.
import { dailyDef, unitById } from './data.js';
import { createField, fire, tick, busy, endRound, keepCenter } from './world.js';
import { solve } from './ai.js';
import { mulberry32, hash } from './rng.js';

export const windFor = def => mulberry32(hash('wind' + def.seed));

export function referenceShots(def) {
  const f = createField(def, { myKeep: 10 });
  const wr = windFor(def), cds = {};
  const W = () => Math.round((wr() * 2 - 1) * def.wind * 2) / 2;
  f.wind = W();
  for (let n = 1; n <= def.shots; n++) {
    const order = ['bomb', 'cluster', 'ram', 'catapult', 'firepot', 'volley'];
    const id = order.find(u => def.units.includes(u) && !(cds[u] > 0)) || 'catapult';
    const b = solve(f, 0, id, keepCenter(f, 1));
    fire(f, 0, id, b.a, b.p);
    cds[id] = unitById(id).cd ? unitById(id).cd + 1 : 0;
    let g = 0; while (busy(f) && g++ < 6000) tick(f, 1 / 60);
    if (!f.keeps[1].alive) return n;
    endRound(f, false);
    for (const k in cds) cds[k] = Math.max(0, cds[k] - 1);
    f.wind = W();
    g = 0; while (busy(f) && g++ < 6000) tick(f, 1 / 60);
    if (!f.keeps[1].alive) return n;
  }
  return Infinity;
}

const memo = new Map();
export function verifiedDaily(seed) {
  if (memo.has(seed)) return memo.get(seed);
  let def = null;
  for (let k = 0; k < 8; k++) {
    def = dailyDef((seed + k * 7919) >>> 0);
    const n = referenceShots(def);
    if (n <= 6) { def.reference = n; break; }
  }
  memo.set(seed, def);
  return def;
}
