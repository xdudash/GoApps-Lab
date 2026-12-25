// Plays every level 1..N with the solver and replays the solution move by move,
// so a board that cannot be cleared can never ship. Usage: node tools/check-levels.mjs [N]
import { level, slide, WALL, daily, floorCount } from '../js/levels.js';
import { dailySeed } from '../js/rng.js';
const N = +(process.argv[2] || 120);
function replay(b) {
  let pos = b.start; const glazed = new Set([pos]);
  for (const d of b.solution) { const p = slide(b, pos, d); p.forEach(c => glazed.add(c)); pos = p[p.length - 1]; }
  return glazed.size === floorCount(b);
}
let bad = 0; const t0 = Date.now(); let worst = 0;
for (let n = 1; n <= N; n++) {
  const t = Date.now();
  const b = level(n);
  const ms = Date.now() - t; worst = Math.max(worst, ms);
  const ok = b.solution && replay(b);
  if (!ok) bad++;
  if (n <= 14 || n % 10 === 0 || !ok) console.log(`L${n} ${b.w}x${b.h} floor ${floorCount(b)} par ${b.par} pins ${[...b.cells].filter(c=>c===2).length} ${ms}ms ${ok ? 'ok' : 'FAIL'}`);
}
for (let i = 0; i < 20; i++) { const d = new Date(2027, 0, 1 + i); const b = daily(dailySeed(d).seed); if (!replay(b)) { bad++; console.log('daily FAIL', i); } }
console.log(`${N} levels + 20 dailies, ${bad} failures, worst ${worst}ms, total ${Date.now() - t0}ms`);
process.exit(bad ? 1 : 0);
