/* The whole story, played by machine.

   The sensible yard strategy from balance.mjs runs the pitch by hand; on top
   of it a plain-minded group strategy opens branches, hires the best manager
   on offer, buys head-office teams, signs franchises, floats and buys Crane
   as soon as each is allowed and affordable. It is not clever, which is the
   point: if this reaches the end inside the deadlines a human can, and if
   standing still clearly cannot, the campaign is paced.

   node tools/campaign.mjs [years] [runs] [lazy]
*/

import * as S from '../web/js/sim.js';
import * as C from '../web/js/clock.js';
import * as E from '../web/js/empire.js';
import { STRATEGIES, tendStock, workLeads, maybeBuy, maybeTrain } from './balance.mjs';

const YEARS = +process.argv[2] || 6;
const RUNS = +process.argv[3] || 3;
const LAZY = process.argv[4] === 'lazy';     // never opens a branch: the control

const st = STRATEGIES.sensible;
const gbp = E.bigMoney;

function group(G) {
  const Em = G.empire;
  const buffer = 15000;
  // managers for anyone without one
  for (const b of Em.branches) if (!b.manager && Em.pool.length) {
    const best = [...Em.pool].sort((a, c) => c.stars - a.stars)[0];
    S.hireManager(G, b.id, best.id);
  }
  // replace weak managers when a much better one is on offer
  for (const b of Em.branches) {
    const best = [...Em.pool].sort((a, c) => c.stars - a.stars)[0];
    if (best && b.manager && best.stars >= b.manager.stars + 2 && G.cash > best.wage * 3)
      S.hireManager(G, b.id, best.id);
  }
  // head office, once there is enough to share it
  if (Em.branches.length >= 3) for (const h of E.HEAD_OFFICE) {
    if (Em.hq[h.id] || !E.hqOpen(G, h)) continue;
    if (h.monthly * 6 > Math.max(0, S.groupNumbers(G).monthly)) continue;
    if (G.cash > h.cost * 1.4 + buffer) S.buyHQ(G, h.id);
  }
  // franchises
  for (const b of Em.branches) {
    if (b.franchise) continue;
    const fr = [...E.FRANCHISES].reverse().find(f => E.franchiseFor(G, b, f.make).ok && G.cash > f.fee * 1.25);
    if (fr) S.signFranchise(G, b.id, fr.make);
  }
  // open or grow: the biggest format that is open and affordable, with some borrowing
  const room = S.borrowRoom(G);
  const formats = E.FORMATS.filter(f => E.formatOpen(G, f)).reverse();
  const taken = new Set(Em.branches.map(b => b.city));
  const cities = [...S.CITIES].filter(c => c.id !== 'home' && !taken.has(c.id))
    .sort((a, b) => (b.size - (Em.crane.cities.includes(b.id) ? 0.3 : 0))
                  - (a.size - (Em.crane.cities.includes(a.id) ? 0.3 : 0)));
  for (const f of formats) {
    const cost = E.openCost(f);
    if (!cities.length) break;
    if (G.cash + room * 0.5 > cost + buffer) {
      if (G.cash < cost + buffer) S.borrow(G, cost + buffer - G.cash);
      const best = [...Em.pool].sort((a, c) => c.stars - a.stars)[0];
      const r = S.openBranch(G, cities[0].id, f.id, best && best.id);
      if (r.ok) return;
    }
  }
  // no new town to go to, or nothing affordable: upgrade the best branch
  const ups = Em.branches.map(b => ({ b, up: E.upgradeCost(b) }))
    .filter(x => x.up && E.formatOpen(G, x.up.to)).sort((a, c) => a.up.cost - c.up.cost);
  if (ups.length && G.cash + room * 0.5 > ups[0].up.cost + buffer) {
    if (G.cash < ups[0].up.cost + buffer) S.borrow(G, ups[0].up.cost + buffer - G.cash);
    S.upgradeBranch(G, ups[0].b.id);
  }
  if (E.chapter(G) && E.chapter(G).id === 'float' && !Em.floated) S.floatGroup(G);
  if (E.chapter(G) && E.chapter(G).id === 'takeover') {
    if (G.cash < E.cranePrice(G)) S.borrow(G, S.borrowRoom(G));
    S.buyCrane(G);
  }
  if (G.debt > 0 && G.cash > G.debt + 200000) S.repay(G, G.debt);
}

function run(seed) {
  const G = S.newGame(seed);
  S.setHours(G, st.hours[0], st.hours[1]);
  const endAt = C.stamp(G.clock) + YEARS * 365 * 24;
  const start = E.monthIndex(G);
  const timeline = [];
  let lastMonth = -1;
  while (!G.over && C.stamp(G.clock) < endAt && !G.empire.finished) {
    if (!C.isOpen(G.clock)) { S.tick(G, Math.max(0.5, C.untilOpen(G.clock))); continue; }
    tendStock(G, st); workLeads(G, st);
    if (st.finance && S.skills.can(G, 'finance') && !G.financeOn) S.setFinance(G, true);
    maybeBuy(G, st);
    // training spends everything spare, which is right for the yard and wrong
    // when the chapter is asking for the money to be there: a person reads the goal
    const ch = E.chapter(G), x = S.groupNumbers(G);
    const saving = ch && ch.goals.some(g => g.money && g.test(G, x)[0] < g.test(G, x)[1]);
    if (!saving || G.cash > 250000) maybeTrain(G, st);
    const next = S.PITCHES[G.pitch + 1];
    if (next && G.cash > next.cost + 24000 && S.spareSlots(G) < 2) S.movePitch(G, G.pitch + 1);
    if (G.stock.length + G.incoming.length < 2 && G.cash < 9000) {
      const room = S.borrowRoom(G); if (room > 4000) S.borrow(G, Math.min(room, 12000));
    }
    if (E.monthIndex(G) !== lastMonth) {
      lastMonth = E.monthIndex(G);
      if (!LAZY) group(G);
      S.storyCheck(G);
      if ((lastMonth - start) % 6 === 0) {
        const n = S.groupNumbers(G);
        timeline.push(`m${String(lastMonth - start).padStart(2)} ch${G.empire.chapter + 1} `
          + `value ${gbp(n.value).padStart(8)} worth ${gbp(n.worth).padStart(8)} `
          + `${String(n.branches).padStart(2)} br  ${gbp(n.monthly).padStart(8)}/mo  `
          + `crane ${(E.cranePressure(G) * 100).toFixed(0)}%  ${S.rank(G).name}`);
      }
    }
    S.tick(G, 2);
  }
  return {
    timeline,
    done: G.empire.done.map(d => `${d.id}@m${d.month - start}${d.late ? `(late×${d.late})` : ''}`),
    finished: G.empire.finished, months: E.monthIndex(G) - start,
    value: S.groupValue(G), over: G.over
  };
}

for (let i = 0; i < RUNS; i++) {
  const r = run(9100 + i * 131);
  console.log(`\nrun ${i + 1}: ${r.finished ? 'FINISHED' : 'not finished'} after ${r.months} months, value ${gbp(r.value)}${r.over ? ' BUST' : ''}`);
  console.log('  chapters: ' + r.done.join('  '));
  for (const line of r.timeline) console.log('  ' + line);
}
