// Rally — balance check. Plays every city headless with the autopilot in the
// player's seat (the same brain the bots use, at full skill and no faster than
// a bot) and reports which cities it clears. Usage: node tools/balance.mjs [from] [to]
import { createRound, step } from '../js/sim.js';
import { levelSpec, dailySpec } from '../js/levels.js';
const from = +(process.argv[2] || 1), to = +(process.argv[3] || 40);
let pass = 0, total = 0; const fails = [];
for (let n = from; n <= to; n++) {
  const spec = levelSpec(n);
  const r = createRound(spec, '#FF5D5D');
  r.autopilot = true;
  let guard = 0;
  while (!r.over && guard++ < 100000) step(r, 1 / 30);
  total++; if (r.result.passed) pass++; else fails.push(n);
  const t = r.result.table.map(c => `${c.isPlayer ? '*' : ''}${c.size}`).join(' ');
  console.log(`L${n} ${spec.cols}x${spec.rows} bots${spec.bots} sk${spec.skill.toFixed(2)} goal${spec.goal.value} -> place ${r.result.place} size ${r.result.size} ${r.result.passed ? 'PASS' : 'fail'} stars ${r.result.stars} [${t}] ${r.result.why} t${r.result.time.toFixed(0)} people ${r.people.length}`);
}
console.log(`cleared ${pass}/${total}`, fails.length ? 'failed: ' + fails.join(',') : '');
