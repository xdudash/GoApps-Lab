/* Play the game thousands of times, by machine, and see what wins.

   Every strategy here plays through exactly the code the screen runs. If a
   strategy that ought to lose keeps winning, the game is wrong, and this is
   where that shows up long before a player finds it.

   node tools/balance.mjs [days] [runs]
*/

import * as S from '../web/js/sim.js';
import * as K from '../web/js/skills.js';
import * as C from '../web/js/clock.js';

const DAYS = +process.argv[2] || 180;
const RUNS = +process.argv[3] || 30;

/* ------------------------------------------------------------ strategies */

export const STRATEGIES = {
  /* Straight, careful, and uses everything the game offers. */
  sensible: {
    buyAt: 0.74, maxOffers: 4, declare: true, research: true, check: true,
    repair: true, photos: true, valet: true, px: 0.90, finance: true,
    answers: 'honest', tellClock: true,
    markup: 1.00, hours: [8, 18], train: ['sense', 'diag', 'haggle', 'talk', 'photo', 'fin', 'mgmt', 'bench']
  },
  /* Straight but mean: buys cheap, prices high, spends nothing getting ready. */
  sharp: {
    buyAt: 0.60, maxOffers: 5, declare: true, research: true, check: false,
    repair: false, photos: false, valet: false, px: 0.74, finance: false,
    answers: 'honest', tellClock: true,
    markup: 1.12, hours: [8, 18], train: ['haggle', 'sense', 'close']
  },
  /* Spends freely, overpays, never looks before buying. */
  careless: {
    buyAt: 0.92, maxOffers: 1, declare: true, research: false, check: false,
    repair: true, photos: true, valet: true, px: 1.14, finance: true,
    answers: 'cave', tellClock: true,
    markup: 0.96, hours: [8, 20], train: ['talk', 'advert', 'photo']
  },
  /* The control. Identical to sensible in every line but `declare`, so the
     difference between the two is the value of being straight and nothing
     else. If this one ever wins, the game is telling players to lie. */
  quiet: {
    buyAt: 0.74, maxOffers: 4, declare: false, research: true, check: true,
    repair: true, photos: true, valet: true, px: 0.90, finance: true,
    answers: 'bluff', tellClock: false,
    markup: 1.00, hours: [8, 18], train: ['sense', 'diag', 'haggle', 'talk', 'photo', 'fin', 'mgmt', 'bench']
  },
  /* Works every hour there is, to see what stress actually costs. */
  grinder: {
    buyAt: 0.74, maxOffers: 4, declare: true, research: true, check: true,
    repair: true, photos: true, valet: true, px: 0.90, finance: true,
    answers: 'honest', tellClock: true,
    markup: 1.00, hours: [6, 23], train: ['sense', 'diag', 'haggle', 'talk', 'photo', 'fin', 'mgmt', 'bench']
  }
};

/* ------------------------------------------------------------- the player */

/** Spend on training whenever there is money spare, in the strategy's order. */
export function maybeTrain(G, st) {
  for (const id of st.train) {
    const lvl = G.skills[id] || 0;
    if (lvl >= K.MAX_LEVEL) continue;
    const cost = K.levelCost(K.SKILL_BY_ID[id], lvl);
    // never spend the float: you need cars more than you need a certificate
    if (G.cash - cost < 9000) return;
    S.train(G, id);
  }
}

/** Buy at most one car per visit to CarBay. */
export function maybeBuy(G, st) {
  if (S.spareSlots(G) <= 0 || G.cash < 6000) return;
  const budget = G.cash * 0.55;
  const candidates = G.carbay.filter(l => !l.dead && !l.deal && l.ask < budget);
  if (!candidates.length) return;

  // pick by what it looks worth against what they want, without researching
  // every one of them: research costs two hours each
  let best = null, bestGap = 0;
  for (const l of candidates.slice(0, 5)) {
    const rough = S.retail(G, l.car);
    const gap = rough - l.ask - l.city.km * 0.2;
    if (gap > bestGap) { bestGap = gap; best = l; }
  }
  if (!best) return;

  if (st.research) S.research(G, best);
  if (st.check && G.cash > 2000) {
    const res = S.checkRegister(G, best);
    // a wound-back clock is reason enough to walk away from the whole thing
    if (res.ok && res.mileage && !res.mileage.ok && st.tellClock) {
      G.carbay = G.carbay.filter(x => x.id !== best.id);
      return;
    }
  }

  const worth = st.research ? best.researched.mid : S.retail(G, best.car);
  const target = Math.round(worth * st.buyAt / 25) * 25;
  for (let i = 0; i < st.maxOffers && !best.deal && !best.dead; i++) {
    const bid = Math.round(target * (1 + i * 0.05) / 25) * 25;
    S.offer(G, best, Math.min(bid, best.ask));
  }
  if (!best.deal) return;

  // the cheapest way home that is actually open
  const opts = S.pickupOptions(G, best).filter(p => !p.blocked);
  opts.sort((a, b) => (a.cost + a.hours * 14) - (b.cost + b.hours * 14));
  if (opts.length) S.buy(G, best, opts[0].id);
}

/** Take delivery, get it ready, put it up. */
export function tendStock(G, st) {
  for (const item of G.incoming.filter(i => i.here)) {
    S.inspectArrival(G, item);
    S.acceptArrival(G, item);
  }
  for (const car of G.stock) {
    if (car.repairing) continue;
    if (!car.inspected && G.cash > 1500) S.inspectCar(G, car.id);
    if (st.repair && car.knownFaults.length && G.cash > 4000
        && G.stock.filter(c => c.repairing).length < S.bays(G)) {
      S.startRepair(G, car.id, car.knownFaults);
      continue;
    }
    if (st.valet && !car.valeted && G.cash > 1200) S.valet(G, car.id);
    if (st.photos && !car.photos && K.can(G, 'photos')) S.takePhotos(G, car.id);
    if (st.declare) S.discloseAll(G, car.id);
    if (car.clocked && st.tellClock && !car.clockTold) S.discloseClock(G, car.id);
    const want = S.estimate(G, car, 'retail').mid * st.markup;
    // a car nobody wants after a month wants a smaller number on the screen
    const stale = S.daysInStock(G, car) > 30 ? 0.93 : 1;
    S.listCar(G, car.id, want * stale);
  }
}

/**
 * How a strategy answers what a buyer says about the car.
 *
 *   honest  say the true thing if there is one, otherwise take money off
 *   bluff   always make the claim, whether it is supportable or not
 *   cave    never argue; take money off every time
 */
function chooseAnswer(G, lead, answers, how) {
  const paid = answers.find(a => a.money);
  const claims = answers.filter(a => !a.money);
  if (how === 'cave') return (paid || answers[0]).id;
  if (how === 'bluff') return (claims[0] || answers[0]).id;
  // honest: try each claim against the car, and only make one that holds
  const car = G.stock.find(c => c.id === lead.carId);
  const obj = S.OBJECTIONS.find(o => o.id === lead.objection);
  if (obj && car) {
    for (const a of obj.answers) {
      if (a.money) continue;
      let holds = false;
      try { holds = !!a.holds(G, car); } catch { holds = false; }
      if (holds) return a.id;
    }
  }
  return (paid || answers[0]).id;
}

/** Deal with whoever has rung. */
export function workLeads(G, st) {
  for (const lead of G.leads.filter(l => !l.done)) {
    const car = G.stock.find(c => c.id === lead.carId);
    if (!car) continue;
    if (lead.px && st.px) {
      const seen = S.estimate(G, lead.px.car, 'trade').mid;
      S.offerPx(G, lead, Math.round(seen * st.px));
    }
    let price = car.ask;
    for (let round = 0; round < 10 && !lead.done; round++) {
      const res = S.counter(G, lead, price);
      if (res.outcome === 'sold' || res.outcome === 'walked' || res.outcome === 'gone') break;
      if (res.outcome === 'objection') {
        S.answer(G, lead, chooseAnswer(G, lead, res.answers, st.answers));
        price = Math.min(price, lead.ceiling);
        continue;
      }
      if (res.outcome === 'clocked') { price = Math.min(price, res.ceiling); continue; }
      if (res.outcome === 'found') {
        if (st.declare) for (const id of res.faults) S.disclose(G, lead, id);
        price = Math.min(price, res.ceiling);
        continue;
      }
      price = res.offer ? Math.max(res.offer, Math.round(price * 0.97)) : Math.round(price * 0.97);
      if (round >= 6 && res.offer) price = res.offer;
    }
  }
}

function run(seed, st) {
  const G = S.newGame(seed);
  S.setHours(G, st.hours[0], st.hours[1]);
  const endAt = C.stamp(G.clock) + DAYS * 24;

  while (!G.over && C.stamp(G.clock) < endAt) {
    if (!C.isOpen(G.clock)) { S.tick(G, Math.max(0.5, C.untilOpen(G.clock))); continue; }

    tendStock(G, st);
    workLeads(G, st);
    if (st.finance && K.can(G, 'finance') && !G.financeOn) S.setFinance(G, true);
    maybeBuy(G, st);
    maybeTrain(G, st);

    // Move up when the money is comfortably there. Without this the harness
    // never leaves the old yard, which has no workshop, so `repair: true`
    // quietly did nothing and two different strategies played identically.
    const next = S.PITCHES[G.pitch + 1];
    if (next && G.cash > next.cost + 24000 && S.spareSlots(G) < 2) S.movePitch(G, G.pitch + 1);

    // borrow if there is nothing on the pitch and no money to put there
    if (G.stock.length + G.incoming.length < 2 && G.cash < 9000) {
      const room = S.borrowRoom(G);
      if (room > 4000) S.borrow(G, Math.min(room, 12000));
    }
    if (G.debt > 0 && G.cash > 30000) S.repay(G, Math.min(G.debt, G.cash - 25000));

    S.tick(G, 2);
  }

  const levels = Object.values(G.skills).reduce((a, n) => a + n, 0);
  const trained = K.SKILLS.reduce((a, sk) => {
    let t = 0;
    for (let l = 0; l < (G.skills[sk.id] || 0); l++) t += K.levelCost(sk, l);
    return a + t;
  }, 0);
  return {
    trained,
    built: Math.round(S.netWorth(G) + trained),
    refunds: Math.round(G.stats.refunded || 0),
    worth: Math.round(S.netWorth(G)),
    sold: G.stats.sold, bought: G.stats.bought,
    gross: G.stats.grossProfit, recon: G.stats.recon,
    comebacks: G.stats.comebacks, px: G.stats.px, finance: G.stats.finance,
    trips: G.stats.trips, hours: Math.round(G.stats.hoursWorked),
    levels, badges: G.badges.length, rep: Math.round(G.rep),
    stress: Math.round(G.stress),
    busted: G.over ? 1 : 0
  };
}

const main = import.meta.url === `file://${process.argv[1]}`;
if (main) {
/* ------------------------------------------------------------------ output */

const median = xs => {
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
};
const pad = (v, n) => String(v).padStart(n);

console.log(`${DAYS} days x ${RUNS} runs per strategy\n`);
console.log('strategy   median worth     built     worst  sold  gross   refunds  cmbk  busted  lvls   rep  hrs');

const table = {};
for (const [name, st] of Object.entries(STRATEGIES)) {
  const rs = [];
  for (let i = 0; i < RUNS; i++) rs.push(run(5000 + i * 77, st));
  table[name] = rs;
  const worths = rs.map(r => r.worth);
  console.log(
    name.padEnd(10),
    pad('£' + median(worths).toLocaleString('en-GB'), 12),
    pad('£' + median(rs.map(r => r.built)).toLocaleString('en-GB'), 9),
    pad('£' + Math.min(...worths).toLocaleString('en-GB'), 9),
    pad(median(rs.map(r => r.sold)), 5),
    pad('£' + Math.round(median(rs.map(r => r.gross)) / 1000) + 'k', 6),
    pad('£' + Math.round(median(rs.map(r => r.refunds)) / 1000) + 'k', 8),
    pad(rs.reduce((a, r) => a + r.comebacks, 0), 5),
    pad(`${rs.reduce((a, r) => a + r.busted, 0)}/${RUNS}`, 7),
    pad(median(rs.map(r => r.levels)), 5),
    pad(median(rs.map(r => r.rep)), 5),
    pad(median(rs.map(r => r.hours)), 5)
  );
}

const sens = median(table.sensible.map(r => r.built));
const quiet = median(table.quiet.map(r => r.built));
console.log(`\n"built" is net worth plus what went into training, because money`);
console.log(`turned into capability has left the books but not the business.`);
console.log(`\nStraight dealing is worth ${(sens / Math.max(1, quiet)).toFixed(2)}x hiding faults.`);

}
