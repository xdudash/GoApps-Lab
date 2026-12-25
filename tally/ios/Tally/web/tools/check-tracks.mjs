// Drives every level 1..N (and 30 daily tracks) with a bot that does nothing
// but follow the planned route through the real run engine. If any of them
// runs out of balls the generator has broken its promise. Usage:
//   node tools/check-tracks.mjs [N]
import { level, dailyTrack } from '../js/track.js';
import { createRun } from '../js/run.js';
const S = new Proxy({}, { get: () => () => {} });
function sim(track) {
  const g = createRun({ mode: 'level', track, skin: { head: '#fff', body: ['#fff', '#fff'] }, hooks: { snd: S, buzz: () => {}, onEnd: () => {} } });
  g.layout(390, 700); g.autopilot = true; g.strict = true;
  for (let t = 0; !g.over && !g.finished && t < 400000; t += 16) g.update(16);
  return g;
}
const N = +(process.argv[2] || 150);
let bad = 0;
for (let n = 1; n <= N; n++) { const g = sim(level(n)); if (!g.finished) { bad++; console.log('level', n, 'FAIL at', g.hy.toFixed(1)); } }
for (let i = 0; i < 30; i++) { const g = sim(dailyTrack((i * 2654435761) >>> 0)); if (!g.finished) { bad++; console.log('daily', i, 'FAIL'); } }
console.log(`${N} levels + 30 daily tracks driven along the route, ${bad} failures`);
process.exit(bad ? 1 : 0);
