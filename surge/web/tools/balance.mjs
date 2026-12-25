// Surge — balance check. Plays levels headless with the autopilot and no
// upgrades, then with all upgrades maxed, and prints how each went.
// Usage: node tools/balance.mjs [from] [to]
import { levelSpec, autoplay } from '../js/levels.js';
const from = +(process.argv[2] || 1), to = +(process.argv[3] || 30);
let ok = 0;
for (let n = from; n <= to; n++) {
  const t0 = Date.now();
  const s = levelSpec(n);
  const ms = Date.now() - t0;
  const r = autoplay(s);
  const rMax = autoplay(s, { rate: 10, armor: 3, champ: 8 });
  if (r.won) ok++;
  console.log(`L${n}${s.variant !== undefined ? ' v' + s.variant : ''} fort ${s.fortHp} gates ${s.gates.map(g => g.kind[0] + g.value + (g.move ? '~' : '')).join(' ')} waves ${s.waves.length} -> ${r.won ? 'WIN' : 'lose'} wall ${r.wallLeft}/10 stars ${r.stars} ${r.time.toFixed(0)}s | maxed ${rMax.won ? 'WIN' : 'lose'} ${rMax.time.toFixed(0)}s  (gen ${ms}ms)`);
}
console.log(`won ${ok}/${to - from + 1} with no upgrades`);
