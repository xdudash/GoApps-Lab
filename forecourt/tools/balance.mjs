// Plays the game thousands of days with simple, stated strategies.
//
// The question this answers is not "can it be won" but "is it a game": a
// careless player should go backwards, a sensible one should grind forward,
// and a sharp one should do well — without any of them finding a loop that
// prints money. Anything else is a spreadsheet with a dealership on top.

import * as S from '../web/js/sim.js';
import { retailValue, repairCost } from '../web/js/valuation.js';
import { FAULT_BY_ID } from '../web/js/data.js';
import { mulberry32 } from '../web/js/rng.js';

/** A repair is worth doing when what it adds beats what it costs. */
function worthFixing(G, car, id) {
  const value = S.retail(G, car) * FAULT_BY_ID[id].hit;
  return value > repairCost(car, id) * 1.15;
}

/* finance: whether to offer it at all. px: what fraction of your own valuation
   you are willing to allow on their car — over 1.0 means buying their problem. */
const STRATEGIES = {
  /** Buys anything cheap, never inspects, never fixes, asks silly money. */
  careless: { finance: true, px: 1.14,
    maxBid: (G, lot, est) => est.mid * 0.9,
    inspect: () => false,
    fix: () => false,
    valet: () => false,
    ask: (G, car) => S.retail(G, car) * 1.18,
    accept: (G, car, offer) => offer >= car.bought.price * 1.12,
    disclose: false
  },
  /** Buys under trade, fixes what pays, prices at the market. */
  sensible: { finance: true, px: 0.90,
    maxBid: (G, lot, est) => est.mid * 0.72,
    inspect: () => true,
    fix: worthFixing,
    valet: () => true,
    ask: (G, car) => S.retail(G, car) * 1.03,
    accept: (G, car, offer) => offer >= (car.bought.price + (car.reconSpent || 0)) * 1.10,
    disclose: true, invest: true
  },
  /** Exactly `sensible`, except that it never mentions a fault. The clean
   *  A/B for whether honesty pays: everything else about the two is identical. */
  quiet: { finance: false, px: 0,
    maxBid: (G, lot, est) => est.mid * 0.72,
    inspect: () => true,
    fix: worthFixing,
    valet: () => true,
    ask: (G, car) => S.retail(G, car) * 1.03,
    accept: (G, car, offer) => offer >= (car.bought.price + (car.reconSpent || 0)) * 1.10,
    disclose: false, invest: true
  },

  /** Buys hard, fixes only the cheap stuff, hides the rest. */
  sharp: { finance: true, px: 0.78,
    maxBid: (G, lot, est) => est.mid * 0.64,
    inspect: () => true,
    fix: (G, car, id) => FAULT_BY_ID[id].severity === 'cosmetic' && worthFixing(G, car, id),
    valet: () => true,
    ask: (G, car) => S.retail(G, car) * 1.06,
    accept: (G, car, offer) => offer >= (car.bought.price + (car.reconSpent || 0)) * 1.08,
    disclose: false
  }
};

/** Spending the winnings: a bigger pitch, more bays, people to do the work. */
function invest(G) {
  const order = ['arches', 'retail', 'highroad', 'flagship'];
  const next = order[['yard', 'arches', 'retail', 'highroad'].indexOf(G.district)];
  // keep a working float: never spend the money the lot runs on
  const float = 6000 + G.stock.length * 1500;
  // a bigger pitch is only worth its rent once the small one is full
  if (next && S.spareSlots(G) === 0) {
    const cost = { arches: 12000, retail: 46000, highroad: 128000, flagship: 310000 }[next];
    if (G.cash - cost > float) S.moveTo(G, next);
  }
  if (G.bays < 3 && G.cash - (S.BAY_COST[G.bays] || Infinity) > float) S.addBay(G);
  for (const role of ['appraiser', 'mechanic', 'sales', 'detailer']) {
    const lvl = G.staff[role];
    if (lvl >= 2) continue;
    const fee = S.STAFF[role].wage[lvl + 1] * 12;
    // only take someone on if the lot earns enough to keep paying them
    // someone only earns their wage on a lot that is actually busy
    const busy = G.stock.length >= S.slots(G) * 0.6;
    if (busy && G.cash - fee > float && S.netWorth(G) > 30000 * (lvl + 1)) S.hire(G, role);
  }
}

function playDay(G, st, rng) {
  if (st.invest) invest(G);
  // --- the auction
  for (let i = 0; i < G.auction.length; i++) {
    if (S.spareSlots(G) < 1 || G.cash < 1200) break;
    const lot = G.auction[i];
    if (lot.gone) continue;
    const est = S.estimate(G, lot.car, 'trade');
    const max = st.maxBid(G, lot, est);
    if (max < lot.reserve) continue;
    const A = S.openLot(G, i);
    if (!A) continue;
    let guard = 0;
    while (!A.closed && guard++ < 60) {
      if (A.lastBidder !== 'you' && A.price + A.step <= max) S.auctionBid(A);
      else if (A.lastBidder !== 'you') break;
      S.auctionTick(A, rng);
    }
    const res = S.auctionSettle(G, A);
    if (res.won) {
      const car = G.stock[G.stock.length - 1];
      car.reconSpent = 0;
    }
  }

  // --- the lot: inspect, fix, clean, price
  for (const car of G.stock) {
    if (car.repairing) continue;
    if (st.inspect(G, car) && !car.inspected && G.cash > 400) {
      const r = S.inspectCar(G, car.id);
      if (r && r.ok) car.reconSpent = (car.reconSpent || 0) + S.INSPECTION_FEE;
    }
    const todo = car.knownFaults.filter(id => st.fix(G, car, id));
    if (todo.length && G.stock.filter(c => c.repairing).length < G.bays) {
      const r = S.startRepair(G, car.id, todo);
      if (r.ok) car.reconSpent = (car.reconSpent || 0) + r.bill;
    }
    if (!car.valeted && st.valet() && G.cash > 600) {
      const r = S.valetCar(G, car.id);
      if (r.ok) car.reconSpent = (car.reconSpent || 0) + r.fee;
    }
    if (st.disclose && !car.honestAd) S.discloseAll(G, car.id);
    if (!car.repairing) {
      // a car that will not sell gets cheaper, as it would in life
      const stale = S.daysInStock(G, car);
      const cut = stale > 45 ? 0.88 : stale > 28 ? 0.94 : stale > 14 ? 0.98 : 1;
      S.listCar(G, car.id, st.ask(G, car) * cut);
    }
  }

  // --- enquiries
  if (st.finance !== undefined && G.financeOn !== st.finance) S.setFinance(G, st.finance);
  const leads = S.endDay(G);
  for (const lead of leads) {
    const car = G.stock.find(c => c.id === lead.carId);
    if (!car) continue;
    // their car: what you allow is the first half of the deal
    if (lead.px && st.px) {
      globalThis.__pxSeen = (globalThis.__pxSeen || 0) + 1;
      const seen = S.estimate(G, lead.px.car, 'trade').mid;
      const r = S.offerPx(G, lead, Math.round(seen * st.px));
      if (r.agreed) globalThis.__pxAgreed = (globalThis.__pxAgreed || 0) + 1;
    }
    let price = car.ask;
    for (let round = 0; round < 6 && !lead.done; round++) {
      const res = S.counter(G, lead, price);
      if (res.outcome === 'sold' || res.outcome === 'walked') break;
      if (res.outcome === 'found') {
        if (st.disclose) for (const id of res.faults) S.disclose(G, lead, id);
        price = Math.min(price, res.ceiling);
        continue;
      }
      if (res.outcome === 'haggle') {
        if (st.accept(G, car, res.offer)) { S.counter(G, lead, res.offer); break; }
        price = Math.max(res.offer, price * 0.97);
      }
      if (res.outcome === 'counter') {
        if (st.accept(G, car, res.price)) { S.counter(G, lead, res.price); break; }
        price = res.price;
      }
    }
  }

  S.startDay(G);
  S.checkMilestone(G);
}

function run(strategyName, days, seed) {
  const G = S.newGame(seed);
  const st = STRATEGIES[strategyName];
  const rng = mulberry32(seed ^ 0x9e3779b9);
  for (let d = 0; d < days && !G.over; d++) playDay(G, st, rng);
  return {
    worth: S.netWorth(G), cash: G.cash, debt: G.debt, stock: G.stock.length,
    sold: G.stats.sold, bought: G.stats.bought, gross: G.stats.grossProfit,
    px: G.stats.px, finance: G.stats.finance, badges: G.badges.length, level: G.level,
    recon: G.stats.recon, overheads: G.stats.overheads, interest: G.stats.interest,
    comebacks: G.stats.comebacks, rep: Math.round(G.reputation), over: G.over,
    perCar: G.stats.sold ? Math.round(G.stats.grossProfit / G.stats.sold) : 0
  };
}

const DAYS = Number(process.argv[2] || 60);
const RUNS = Number(process.argv[3] || 40);
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];

process.on('exit', () => console.log(`\npx offers ${globalThis.__pxSeen || 0}, agreed ${globalThis.__pxAgreed || 0}`));
console.log(`${DAYS} days x ${RUNS} runs per strategy\n`);
console.log('strategy  median worth   worst    best   sold  £/car  recon  comebacks  busted  lvl  badges  px  fin');
for (const name of Object.keys(STRATEGIES)) {
  const rs = [];
  for (let i = 0; i < RUNS; i++) rs.push(run(name, DAYS, 1000 + i * 77));
  const w = rs.map(r => r.worth);
  const busted = rs.filter(r => r.over).length;
  console.log(
    name.padEnd(10),
    String(median(w).toLocaleString()).padStart(12),
    String(Math.min(...w).toLocaleString()).padStart(8),
    String(Math.max(...w).toLocaleString()).padStart(8),
    String(median(rs.map(r => r.sold))).padStart(6),
    String(median(rs.map(r => r.perCar)).toLocaleString()).padStart(6),
    String(median(rs.map(r => r.recon)).toLocaleString()).padStart(7),
    String(median(rs.map(r => r.comebacks))).padStart(10),
    String(busted).padStart(7),
    String(median(rs.map(r => r.level))).padStart(5),
    String(median(rs.map(r => r.badges))).padStart(7),
    String(median(rs.map(r => r.px))).padStart(4),
    String(median(rs.map(r => r.finance))).padStart(4)
  );
}
