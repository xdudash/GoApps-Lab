// Forecourt — the simulation.
//
// This file is the whole game. It touches no DOM, so the same code runs in the
// browser and in tools/balance.mjs, which plays thousands of days to check the
// economy is winnable without being a walkover. Anything the player can do is
// a function here; the interface is only a way of calling them.

import { SEGMENTS, SEGMENT_IDS, MARQUES, DISTRICTS, BUYERS, FAULT_BY_ID } from './data.js';
import { makeCar, inspect, obviousFaults, carTitle, resetIds } from './cars.js';
import { newMarket, stepMarket, demandFor } from './market.js';
import { retailValue, tradeValue, repairCost, repairDays, appraise } from './valuation.js';
import { mulberry32, gauss, clamp, round, weighted } from './rng.js';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/* ------------------------------------------------------------- the staff */
export const STAFF = {
  appraiser: { name: 'Appraiser', wage: [0, 38, 72, 120],
    blurb: ['Nobody. You guess.', 'Knows the common ones.', 'Been doing it twenty years.', 'Is never wrong, and knows it.'] },
  mechanic:  { name: 'Mechanic',  wage: [0, 42, 85, 140],
    blurb: ['Jobs go out to a garage.', 'One bay, one pair of hands.', 'Fast, and buys parts well.', 'Can fix anything, overnight.'] },
  sales:     { name: 'Sales',     wage: [0, 40, 80, 135],
    blurb: ['You do the talking.', 'Handles the easy ones.', 'Closes what you could not.', 'Could sell sand in a desert.'] },
  detailer:  { name: 'Detailer',  wage: [0, 26, 52, 88],
    blurb: ['A bucket and a sponge.', 'Makes them shine.', 'Machine polish, engine bay.', 'They look newer than new.'] }
};

/**
 * The four things a dealer gets better at. Five tiers each, twenty in all,
 * and every tier changes a number the player can watch move — there are no
 * levels here that only unlock a badge.
 */
export const SKILLS = {
  eye:   { name: 'Eye', blurb: 'Valuations and what you spot on a walk-round',
           tiers: ['You are guessing.', 'You spot the obvious.', 'You know the bad ones.',
                   'You price it before you open the door.', 'You are rarely wrong.',
                   'Other dealers ring you to ask.'] },
  talk:  { name: 'Talk', blurb: 'What buyers will pay you and how long they stay',
           tiers: ['You take what you are offered.', 'You hold your ground.',
                   'You know when they are bluffing.', 'They talk themselves up.',
                   'Nobody leaves without an offer.', 'You could sell it twice.'] },
  nerve: { name: 'Nerve', blurb: 'What the bank lends you and what it charges',
           tiers: ['The bank is nervous.', 'They know your name.', 'They know your numbers.',
                   'They offer before you ask.', 'You set the rate.', 'The rate is a formality.'] },
  trade: { name: 'Trade', blurb: 'Fees, workshop bills and how busy the pitch is',
           tiers: ['You pay list for everything.', 'The hall knows you.',
                   'Your garage does you a deal.', 'Parts arrive the same day.',
                   'You are on the trade list.', 'Everyone owes you a favour.'] }
};
export const SKILL_IDS = Object.keys(SKILLS);
export const MAX_TIER = 5;

/** What the next level costs. Levels get dearer; the perks do not get weaker. */
export const xpForLevel = level => Math.round(240 * Math.pow(level, 1.42));

/** Shorthand: the tier of one skill, 0..5. */
export const tier = (S, id) => (S.skill && S.skill[id]) || 0;

/**
 * Twenty-four of them. Each is something a dealer would actually brag about,
 * and each pays — so chasing one is a real decision, not a trophy shelf.
 */
export const BADGES = [
  { id: 'first',    name: 'First one gone',     want: 'Sell a car',                      cash: 250,  test: S => S.stats.sold >= 1 },
  { id: 'ten',      name: 'Ten up',             want: 'Sell ten cars',                   cash: 900,  test: S => S.stats.sold >= 10 },
  { id: 'fifty',    name: 'Half a hundred',     want: 'Sell fifty cars',                 cash: 4500, test: S => S.stats.sold >= 50 },
  { id: 'grand',    name: 'A grand a car',      want: 'Make £1,000 on one sale',         cash: 500,  test: S => S.best.profit >= 1000 },
  { id: 'twoK',     name: 'Proper money',       want: 'Make £2,500 on one sale',         cash: 1500, test: S => S.best.profit >= 2500 },
  { id: 'fiveK',    name: 'The one you tell',   want: 'Make £5,000 on one sale',         cash: 3500, test: S => S.best.profit >= 5000 },
  { id: 'clean10',  name: 'Nothing hidden',     want: 'Ten sales, every fault declared', cash: 1200, test: S => S.stats.honest >= 10 },
  { id: 'clean30',  name: 'Word gets round',    want: 'Thirty straight sales',           cash: 4000, test: S => S.stats.honest >= 30 },
  { id: 'rep70',    name: 'Well thought of',    want: 'Reach 70 reputation',             cash: 1000, test: S => S.rep >= 70 },
  { id: 'rep85',    name: 'The name to have',   want: 'Reach 85 reputation',             cash: 3000, test: S => S.rep >= 85 },
  { id: 'noCome',   name: 'No comebacks',       want: 'Twenty sales, none returned',     cash: 2000, test: S => S.stats.sold >= 20 && !S.stats.comebacks },
  { id: 'spanner',  name: 'Spanner work',       want: 'Put twenty cars through the bay', cash: 900,  test: S => S.stats.repairs >= 20 },
  { id: 'eye',      name: 'Good eye',           want: 'Buy ten cars under the guide',    cash: 1100, test: S => S.stats.bargains >= 10 },
  { id: 'steal',    name: 'A proper steal',     want: 'Buy one £2,000 under the guide',  cash: 1600, test: S => S.best.bargain >= 2000 },
  { id: 'hall',     name: 'Hall regular',       want: 'Win thirty lots at auction',      cash: 1400, test: S => S.stats.won >= 30 },
  { id: 'px',       name: 'Part-exchange',      want: 'Take a car in part-exchange',     cash: 400,  test: S => S.stats.px >= 1 },
  { id: 'px10',     name: 'Two-way trade',      want: 'Take ten in part-exchange',       cash: 1800, test: S => S.stats.px >= 10 },
  { id: 'fin',      name: 'On the drip',        want: 'Sell a car on finance',           cash: 400,  test: S => S.stats.finance >= 1 },
  { id: 'fin15',    name: 'The finance house',  want: 'Fifteen sold on finance',         cash: 2200, test: S => S.stats.finance >= 15 },
  { id: 'debtFree', name: 'Nothing owing',      want: 'Clear the floorplan after borrowing', cash: 800,
    test: S => S.stats.borrowed > 0 && S.debt === 0 },
  { id: 'tenCar',   name: 'Ten on the pitch',   want: 'Hold ten cars at once',           cash: 1500, test: S => S.stats.mostStock >= 10 },
  { id: 'staff3',   name: 'A team',             want: 'Have three staff on',             cash: 1200,
    test: S => S.staff.sales + S.staff.mechanic + S.staff.appraiser >= 3 },
  { id: 'hundred',  name: 'Six figures',        want: 'Reach £100,000 net worth',        cash: 5000, test: S => netWorth(S) >= 100000 },
  { id: 'level10',  name: 'Knows the trade',    want: 'Reach level 10',                  cash: 4000, test: S => S.level >= 10 }
];

/** The finance house takes the risk and pays you in full; you earn on the deal.
 *  It also lets a buyer think in months instead of in cash, which is the point. */
export const FINANCE_COMMISSION = 0.055;
export const FINANCE_APR = 0.129;
export const FINANCE_TERM = 48;

/** The monthly a buyer would be quoted, for a given deposit. */
export function monthly(price, deposit = 0, term = FINANCE_TERM, apr = FINANCE_APR) {
  const principal = Math.max(0, price - deposit);
  const r = apr / 12;
  return Math.round(principal * r / (1 - Math.pow(1 + r, -term)));
}

export const INSPECTION_FEE = 95;
export const VALET_FEE = [160, 120, 90, 70];
export const ADVERT_TIERS = [
  { id: 'none',    name: 'Nothing',          cost: 0,  lift: 1.00 },
  { id: 'local',   name: 'Local listings',   cost: 18, lift: 1.22 },
  { id: 'national',name: 'National portal',  cost: 48, lift: 1.52 },
  { id: 'push',    name: 'Portal + social',  cost: 95, lift: 1.80 }
];

export const BASE_INTEREST = 0.00075;       // 27% a year: a floorplan, not a mortgage
export const MAX_DEBT_MULT = 1.8;           // against net worth
/** Nerve buys a better rate and a longer rope. */
export const interestRate = S => BASE_INTEREST * (1 - 0.09 * tier(S, 'nerve'));
export const debtMultiple = S => MAX_DEBT_MULT + 0.22 * tier(S, 'nerve');

export const MILESTONES = [
  { worth: 25000,  title: 'Out of the yard',   note: 'The arches are yours if you want them.' },
  { worth: 80000,  title: 'A proper pitch',    note: 'The retail park will take you now.' },
  { worth: 220000, title: 'On the high road',  note: 'People drive past and look.' },
  { worth: 600000, title: 'Flagship',          note: 'Glass, coffee, a receptionist.' },
  { worth: 1500000,title: 'The trade knows you', note: 'You are the one other dealers ring.' }
];

/* --------------------------------------------------------------- new game */
export function newGame(seed = Date.now() >>> 0) {
  resetIds();
  const rng = mulberry32(seed);
  const state = {
    seed, rngState: seed, day: 1,
    date: { year: 2026, month: 0, dom: 6 },
    cash: 9000, debt: 0, reputation: 56,
    district: 'yard',
    bays: 1,
    staff: { appraiser: 0, mechanic: 0, sales: 0, detailer: 0 },
    stock: [],
    auction: [], listings: [], leads: [], comebacks: [],
    market: newMarket(),
    advert: 'none',
    log: [],
    news: [],
    milestone: 0,
    xp: 0, level: 1, points: 0,
    skill: { eye: 0, talk: 0, nerve: 0, trade: 0 },
    badges: [],
    financeOn: false,
    best: { profit: 0, bargain: 0 },
    stats: { honest: 0, comebacks: 0, repairs: 0, bargains: 0, won: 0, px: 0, finance: 0,
             borrowed: 0, mostStock: 0,
             sold: 0, bought: 0, grossProfit: 0, recon: 0, interest: 0, overheads: 0,
             bestSale: 0, worstSale: 0, comebacks: 0, daysPlayed: 0, honest: 0, hidden: 0 },
    over: null
  };
  state.rng = rng;
  refreshAuction(state);
  refreshListings(state);
  return state;
}

/**
 * Bring a saved game back to life. Everything in the state is plain data
 * except the generator, which cannot be serialised; a resumed game gets a
 * fresh one keyed off the save, so the world is still deterministic from here
 * even though it is not a continuation of the original stream.
 */
export function resume(saved) {
  const S = saved;
  S.skill = S.skill || { eye: 0, talk: 0, nerve: 0, trade: 0 };
  S.xp = S.xp || 0; S.level = S.level || 1; S.points = S.points || 0;
  S.rng = mulberry32(((S.seed >>> 0) ^ (S.day * 2654435761)) >>> 0);
  S.comebacks = S.comebacks || [];
  S.news = S.news || [];
  S.leads = S.leads || [];
  for (const car of S.stock) { car.disclosed = car.disclosed || []; car.knownFaults = car.knownFaults || []; }
  if (!S.auction || !S.auction.length) refreshAuction(S);
  if (!S.listings || !S.listings.length) refreshListings(S);
  return S;
}

/** The generator is kept on the state so a save can resume the same sequence. */
function rngOf(S) {
  if (!S.rng) S.rng = mulberry32(S.rngState >>> 0);
  return S.rng;
}

export const today = S => ({
  year: S.date.year, month: S.date.month,
  monthFraction: (S.date.month + S.date.dom / 30) / 12
});

export const district = S => DISTRICTS.find(d => d.id === S.district);
export const slots = S => district(S).slots;
export const spareSlots = S => slots(S) - S.stock.length;
export const demand = (S, seg) => demandFor(S.market, seg, S.date.month);

export const retail = (S, car) => retailValue(car, today(S), demand(S, car.model.seg));
export const trade = (S, car) => tradeValue(car, today(S), demand(S, car.model.seg));

/** Everything owed and owned, which is the only score that matters. */
export function netWorth(S) {
  const stock = S.stock.reduce((a, c) => a + trade(S, c), 0);
  return Math.round(S.cash + stock - S.debt);
}

export const wages = S => Object.entries(S.staff)
  .reduce((a, [k, lvl]) => a + STAFF[k].wage[lvl], 0);

export const dailyCost = S => wages(S) + district(S).rent * 1
  + ADVERT_TIERS.find(a => a.id === S.advert).cost;

/* ------------------------------------------------------------ the market */
function refreshAuction(S) {
  const rng = rngOf(S);
  const t = today(S);
  const size = 5 + Math.floor(rng() * 4);
  const reach = Math.max(6000, netWorth(S) * 1.1);
  S.auction = [];
  for (let i = 0; i < size; i++) {
    const car = makeCar(rng, t, { maxList: reach * 2.6 });
    const tv = tradeValue(car, t, demand(S, car.model.seg));
    // the hall knows roughly what it is worth, and sets a reserve under it
    const reserve = round(tv * (0.62 + rng() * 0.16), 25);
    S.auction.push({
      car, reserve,
      rivals: 1 + Math.floor(rng() * 4),
      shown: obviousFaults(car, rng, S.staff.appraiser * 0.26 + tier(S, 'eye') * 0.12),
      gone: false
    });
  }
}

function refreshListings(S) {
  const rng = rngOf(S);
  const t = today(S);
  const size = 2 + Math.floor(rng() * 3);
  S.listings = [];
  for (let i = 0; i < size; i++) {
    const car = makeCar(rng, t, { maxList: Math.max(9000, netWorth(S) * 2.4) });
    const rv = retailValue(car, t, demand(S, car.model.seg));
    // private sellers ask retail money and will come down, slowly
    const ask = round(rv * (0.88 + rng() * 0.22), 25);
    S.listings.push({
      car, ask,
      floor: round(rv * (0.70 + rng() * 0.10), 25),   // what they will really take
      mood: 0.5 + rng() * 0.5,
      shown: obviousFaults(car, rng, S.staff.appraiser * 0.26 + tier(S, 'eye') * 0.12),
      seen: false, gone: false,
      seller: weighted(rng, [
        { name: 'Moving abroad', weight: 2, hurry: 0.8 },
        { name: 'Had it from new', weight: 3, hurry: 0.25 },
        { name: 'Bought something else', weight: 3, hurry: 0.55 },
        { name: 'Deceased estate', weight: 1, hurry: 0.7 },
        { name: 'Needs the money', weight: 2, hurry: 0.9 }
      ])
    });
  }
}

/* ----------------------------------------------------------- the day loop */
/** Start of day: bills, the market, the workshop, new metal to look at. */
export function startDay(S) {
  const rng = rngOf(S);
  const out = { bills: 0, news: null, finished: [], comebacks: [] };

  // the calendar
  S.date.dom++;
  if (S.date.dom > 30) { S.date.dom = 1; S.date.month = (S.date.month + 1) % 12; if (S.date.month === 0) S.date.year++; }
  S.day++;
  S.stats.daysPlayed++;

  // bills
  const costs = dailyCost(S);
  const interest = Math.round(S.debt * interestRate(S));
  S.cash -= costs; S.debt += interest;
  S.stats.overheads += costs; S.stats.interest += interest;
  out.bills = costs + interest;

  // the market moves
  const ev = stepMarket(S.market, rng, S.day, S.date.month);
  if (ev) { out.news = ev; S.news.unshift({ ...ev, day: S.day }); S.news = S.news.slice(0, 12); }

  // the workshop
  for (const car of S.stock) {
    if (!car.repairing) continue;
    car.repairing.daysLeft -= 1 + S.staff.mechanic * 0.45;
    if (car.repairing.daysLeft <= 0) {
      for (const id of car.repairing.faults) {
        car.faults = car.faults.filter(f => f !== id);
        car.knownFaults = car.knownFaults.filter(f => f !== id);
      }
      out.finished.push({ car, faults: car.repairing.faults });
      car.repairing = null;
    }
  }

  // yesterday's sales can come back to haunt you
  S.comebacks = S.comebacks.filter(c => {
    if (c.day > S.day) return true;
    out.comebacks.push(c);
    S.cash -= c.refund;
    S.reputation = clamp(S.reputation - c.repHit, 0, 100);
    S.stats.comebacks++;
    log(S, `${c.title} came back. Refunded £${c.refund.toLocaleString()}.`, 'bad');
    return false;
  });

  refreshAuction(S);
  refreshListings(S);
  S.leads = [];

  if (S.cash < -2000) S.over = 'broke';
  return out;
}

/* -------------------------------------------------------------- auctions */
/**
 * An auction is a clock, not a form. Rivals have their own idea of what the
 * car is worth and drop out when the bidding passes it, so a cheap car is
 * cheap because nobody else wanted it — which is usually a warning.
 */
export function openLot(S, index) {
  const lot = S.auction[index];
  if (!lot || lot.gone) return null;
  const rng = rngOf(S);
  const tv = trade(S, lot.car);
  const rivals = [];
  for (let i = 0; i < lot.rivals; i++) {
    // a rival values it off what it can see, not off the truth
    const seenHit = lot.shown.reduce((a, id) => a * (1 - FAULT_BY_ID[id].hit), 1);
    const max = tv / Math.max(0.5, seenHit) * (0.72 + rng() * 0.22) * seenHit;
    rivals.push({ max: round(max, 25), nerve: 0.55 + rng() * 0.4 });
  }
  return {
    index, lot, price: lot.reserve, rivals, step: Math.max(50, round(lot.reserve * 0.04, 25)),
    lastBidder: 'hall', closed: false, won: false, ticks: 0
  };
}

/** One beat of the clock. Returns true while the lot is still live. */
export function auctionTick(A, rng) {
  if (A.closed) return false;
  A.ticks++;
  const live = A.rivals.filter(r => r.max > A.price + A.step);
  if (!live.length || A.ticks > 40) {
    A.closed = true;
    A.won = A.lastBidder === 'you';
    return false;
  }
  // one of them takes it on, with a pause that depends on their nerve
  const r = live[Math.floor(rng() * live.length)];
  if (rng() < 0.55 + 0.35 * r.nerve) {
    A.price += A.step;
    A.lastBidder = 'rival';
  }
  return true;
}

export function auctionBid(A) {
  if (A.closed) return;
  A.price += A.step;
  A.lastBidder = 'you';
}

/** Hammer: the player either owns it or does not. 8% to the auction house. */
export function auctionSettle(S, A) {
  A.closed = true;
  A.won = A.lastBidder === 'you';
  if (!A.won) { S.auction[A.index].gone = true; return { won: false }; }
  const fee = Math.round(A.price * (0.08 - 0.006 * tier(S, 'trade')));
  const total = A.price + fee;
  if (total > S.cash + borrowRoom(S)) return { won: false, reason: 'funds' };
  if (spareSlots(S) < 1) return { won: false, reason: 'space' };
  pay(S, total);
  const car = A.lot.car;
  // bought under the guide: that is the skill the game is about
  const guide = trade(S, car);
  S.stats.won++;
  if (total < guide) {
    S.stats.bargains++;
    S.best.bargain = Math.max(S.best.bargain, guide - total);
    addXp(S, (guide - total) / 40 + 12);
  }
  S.stats.mostStock = Math.max(S.stats.mostStock, S.stock.length + 1);
  checkBadges(S);
  car.bought = { price: total, day: S.day, channel: 'auction' };
  car.knownFaults = [...A.lot.shown];
  S.stock.push(car);
  S.auction[A.index].gone = true;
  S.stats.bought++;
  log(S, `Bought ${carTitle(car)} at auction for £${total.toLocaleString()}.`, 'buy');
  return { won: true, price: A.price, fee, total };
}

/* ------------------------------------------------------- private sellers */
/** Going to look costs a day's attention; it also reveals the obvious faults. */
export function viewListing(S, index) {
  const l = S.listings[index];
  if (!l || l.gone) return null;
  l.seen = true;
  return l;
}

/**
 * Haggling with a private seller. They have a floor, and pushing far under it
 * ends the conversation — politely the first time, permanently the second.
 */
export function offerPrivate(S, index, offer) {
  const l = S.listings[index];
  if (!l || l.gone) return { ok: false, reason: 'gone' };
  const rng = rngOf(S);
  l.rounds = (l.rounds || 0) + 1;

  if (offer >= l.ask) return settlePrivate(S, l, index, offer);
  const floor = Math.round(l.floor * (1 - 0.04 * l.seller.hurry));
  if (offer >= floor) return settlePrivate(S, l, index, offer);

  const gap = (floor - offer) / floor;
  if (gap > 0.22 || l.rounds >= 3) {
    l.gone = true;
    return { ok: false, reason: 'walked', said: gap > 0.22
      ? 'They laughed and put the keys back in their pocket.'
      : 'They have had enough of this. The advert comes down.' };
  }
  const counter = round(Math.max(floor, (offer + l.ask) / 2 - l.ask * 0.03 * l.seller.hurry), 25);
  l.ask = counter;
  return { ok: false, reason: 'counter', counter,
    said: rng() < 0.5 ? `“I could do ${money(counter)}.”` : `“${money(counter)} and it is yours.”` };
}

function settlePrivate(S, l, index, price) {
  if (price > S.cash + borrowRoom(S)) return { ok: false, reason: 'funds' };
  if (spareSlots(S) < 1) return { ok: false, reason: 'space' };
  pay(S, price);
  const car = l.car;
  car.bought = { price, day: S.day, channel: 'private' };
  car.knownFaults = [...l.shown];
  S.stock.push(car);
  l.gone = true;
  S.stats.bought++;
  log(S, `Bought ${carTitle(car)} privately for ${money(price)}.`, 'buy');
  return { ok: true, price };
}

/* ------------------------------------------------------------- the lot */
export function inspectCar(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.inspected) return null;
  if (S.cash < INSPECTION_FEE) return { ok: false, reason: 'funds' };
  S.cash -= INSPECTION_FEE;
  const found = inspect(car, rngOf(S), S.staff.appraiser / 3);
  addXp(S, 8 + found.length * 6);
  return { ok: true, found, fee: INSPECTION_FEE };
}

export function startRepair(S, carId, faultIds) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.repairing) return { ok: false, reason: 'busy' };
  const inShop = S.stock.filter(c => c.repairing).length;
  if (inShop >= S.bays) return { ok: false, reason: 'bays' };
  const cost = faultIds.reduce((a, id) => a + repairCost(car, id), 0);
  const discount = 1 - S.staff.mechanic * 0.10 - 0.035 * tier(S, 'trade');
  const bill = Math.round(cost * discount);
  if (bill > S.cash + borrowRoom(S)) return { ok: false, reason: 'funds' };
  pay(S, bill);
  S.stats.recon += bill;
  const days = faultIds.reduce((a, id) => a + repairDays(id), 0);
  car.repairing = { faults: [...faultIds], daysLeft: days, total: days, bill };
  log(S, `${carTitle(car)} into the workshop — ${money(bill)}.`, 'work');
  return { ok: true, bill, days };
}

export function valetCar(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.valeted) return { ok: false };
  const fee = VALET_FEE[S.staff.detailer];
  if (fee > S.cash) return { ok: false, reason: 'funds' };
  S.cash -= fee;
  car.valeted = true;
  S.stats.recon += fee;
  return { ok: true, fee };
}

/**
 * Put everything the dealer knows into the advert. It costs money — buyers
 * arrive having already knocked it off — and it is the only thing that makes
 * a comeback impossible. Faults found later cannot be un-disclosed.
 */
export function discloseAll(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car) return { ok: false };
  car.disclosed = [...new Set([...car.disclosed, ...car.knownFaults])];
  car.honestAd = true;
  return { ok: true, listed: car.disclosed.length };
}

export function listCar(S, carId, ask) {
  const car = S.stock.find(c => c.id === carId);
  if (!car) return { ok: false };
  car.ask = Math.max(100, Math.round(ask));
  if (!car.listedOn) car.listedOn = S.day;
  return { ok: true };
}

export const daysInStock = (S, car) => car.bought ? S.day - car.bought.day : 0;

/**
 * Condition as a percentage, counted only from what is known about the car.
 * It is deliberately not the truth: an uninspected car with a dead gearbox
 * reads as a good one, because that is exactly what it looks like on the
 * forecourt. The label next to it says which it is.
 */
export function condition(car, faults) {
  const known = faults || car.knownFaults || [];
  const hit = known.reduce((a, id) => a + FAULT_BY_ID[id].hit, 0);
  return Math.max(5, Math.round(100 - hit * 170));
}

/**
 * Selling it on to the trade. Always available, always a loss against retail,
 * and the thing that stops a bad buy from becoming a dead end: a car nobody
 * wants still costs rent and interest every day it stands there.
 */
export function sellToTrade(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.repairing) return { ok: false, reason: 'busy' };
  // the trade knows what it is looking at, so nothing is hidden from them
  const seen = { ...car, knownFaults: car.faults };
  const price = Math.round(tradeValue(seen, today(S), demand(S, car.model.seg)) * 0.92 / 25) * 25;
  const cost = car.bought.price + (car.reconSpent || 0);
  S.cash += price;
  S.stock = S.stock.filter(c => c.id !== carId);
  S.stats.sold++;
  S.stats.grossProfit += price - cost;
  log(S, `Traded out ${carTitle(car)} for ${money(price)} — ${price >= cost ? 'made' : 'lost'} ${money(Math.abs(price - cost))}.`,
      price >= cost ? 'sell' : 'bad');
  return { ok: true, price, profit: price - cost };
}

/* ---------------------------------------------------------------- buyers */
/**
 * How likely this car is to get an enquiry today.
 *
 * The three things that matter are the price against what it is worth, how
 * much the market wants that kind of car, and whether anyone can see it.
 */
export function leadChance(S, car) {
  if (!car.ask || car.repairing) return 0;
  const fair = retail(S, car);
  const seg = SEGMENTS[car.model.seg];
  const marque = MARQUES[car.model.m];

  // 10% under fair is a flood; 20% over is a drought
  const priceGap = (fair - car.ask) / fair;
  const priceTerm = 1 / (1 + Math.exp(-priceGap * 9)) * 1.9;

  const d = district(S);
  const advert = ADVERT_TIERS.find(a => a.id === S.advert).lift;
  const rep = 0.60 + (S.reputation / 100) * 0.80;
  const look = car.valeted ? 1 + 0.10 + 0.035 * S.staff.detailer : 1;
  const stale = clamp(1 - daysInStock(S, car) / 150, 0.55, 1);

  const p = 0.26 * priceTerm * seg.demand * demand(S, car.model.seg)
          * marque.appeal * d.footfall * advert * rep * look * stale
          * (1 + S.staff.sales * 0.16) * (1 + 0.035 * tier(S, 'trade'));
  return clamp(p, 0, 0.92);
}

/** End of day: who rang up, and about what. */
/**
 * Roughly two buyers in five turn up in something they want rid of, and they
 * think it is worth more than it is — which is the whole negotiation.
 */
function maybePx(S, type, rng, buying) {
  // you cannot take a car in if you have nowhere to stand it, and a dealer
  // with no cash cannot be buying anyone's old car either
  if (S.stock.length >= slots(S) || S.cash < 2500) return null;
  if (type.id === 'trader' || rng() > 0.38) return null;
  // People trade up, so what they are driving is worth less than what they came
  // for. List price is a poor guide to that — a fifteen-year-old executive car
  // listed at £50,000 is worth £1,200 now — so the car is drawn against what it
  // is actually worth today, and redrawn until it fits.
  const ceiling = Math.max(900, retail(S, buying) * (0.28 + rng() * 0.42));
  let car = null, worth = 0;
  for (let attempt = 0; attempt < 6; attempt++) {
    const seg = SEGMENT_IDS[Math.floor(rng() * SEGMENT_IDS.length)];
    const c = makeCar(rng, today(S), { segment: seg, older: true });
    const w = trade(S, c);
    if (!Number.isFinite(w)) continue;
    if (!car || (w <= ceiling && w > worth) || (worth > ceiling && w < worth)) { car = c; worth = w; }
    if (worth > 0 && worth <= ceiling) break;
  }
  if (!car || worth <= 0 || worth > ceiling * 1.35) return null;
  return {
    car,
    worth,                                   // what it is actually worth to you
    hopes: Math.round(worth * (1.12 + rng() * 0.26)),  // what they think it is worth
    floor: Math.round(worth * (0.86 + rng() * 0.16))   // least they will take for it
  };
}

export function setFinance(S, on) { S.financeOn = !!on; }

export function endDay(S) {
  const rng = rngOf(S);
  const leads = [];
  for (const car of S.stock) {
    if (rng() < leadChance(S, car)) {
      leads.push(makeLead(S, car, rng));
    }
  }
  S.leads = leads;
  return leads;
}

function makeLead(S, car, rng) {
  const type = BUYERS[Math.floor(rng() * BUYERS.length)];
  const fair = retail(S, car);
  // What the advert admits is already in the price they came with: an honest
  // listing attracts a buyer who has made their peace with the clutch.
  const told = car.disclosed.reduce((a, id) => a * (1 - FAULT_BY_ID[id].hit * 0.60), 1);
  const px = maybePx(S, type, rng, car);
  const finance = S.financeOn && rng() < type.finance;
  let ceiling = fair * type.pay * told * (1 + S.staff.sales * 0.02 + 0.016 * tier(S, 'talk'))
                * (1 + gauss(rng) * 0.045);
  // a monthly payment is a smaller number than a price, and buyers answer the
  // number in front of them, so finance lifts what they will agree to
  if (finance) ceiling *= 1.085;
  // what they might find for themselves, which is everything else
  const hidden = car.faults.filter(f => !car.disclosed.includes(f));
  const willSpot = hidden.filter(id =>
    rng() < type.nose * (0.35 + FAULT_BY_ID[id].hidden * 0.5));
  return {
    id: `${car.id}-${S.day}`,
    carId: car.id, type, px, finance,
    ceiling: round(ceiling, 25),
    offer: round(Math.min(car.ask * (0.80 + rng() * 0.12), ceiling * 0.93), 25),
    rounds: 0, patience: type.patience, spotted: willSpot, raised: false,
    done: false, state: 'open'
  };
}

/**
 * The allowance is the dealer's to set. Offer under what they hope for and the
 * deal cools; offer over what the car is worth and you have bought their
 * problem. Returns how they take it.
 */
export function offerPx(S, lead, allowance) {
  if (!lead.px) return { ok: false };
  const px = lead.px;
  if (!Number.isFinite(allowance)) return { ok: false };
  px.allowance = Math.max(0, Math.round(allowance));
  const gap = (px.allowance - px.hopes) / Math.max(1, px.hopes);
  px.agreed = px.allowance >= px.floor;
  // the goodwill, or the lack of it, carries into what they will pay for yours
  lead.ceiling = round(lead.ceiling * clamp(1 + gap * 0.55, 0.82, 1.16), 25);
  return { ok: true, agreed: px.agreed, worth: px.worth,
           said: px.agreed ? (gap > 0.04 ? '“That is more than I expected.”' : '“Go on then.”')
                           : `“I was hoping for nearer ${money(px.hopes)}.”` };
}

/** The player counters. Returns what the buyer does about it. */
/** What the buyer is really being asked to find, once their car is taken off. */
export const netAsk = (price, px) => price - (px && px.allowance ? px.allowance : 0);

export function counter(S, lead, price) {
  const rng = rngOf(S);
  const car = S.stock.find(c => c.id === lead.carId);
  lead.rounds++;

  // the moment they mention what they found
  let ceiling = lead.ceiling;
  if (lead.spotted.length && !lead.raised) {
    lead.raised = true;
    const hit = lead.spotted.reduce((a, id) => a + FAULT_BY_ID[id].hit, 0);
    ceiling = lead.ceiling = round(lead.ceiling * (1 - hit * 1.25), 25);
    return { outcome: 'found', faults: lead.spotted, ceiling,
      said: `“I had a look underneath. ${FAULT_BY_ID[lead.spotted[0]].name}. That has to come off the price.”` };
  }

  if (price <= ceiling) {
    // they still haggle a little if there is room, unless they are in a hurry
    if (price < ceiling * 0.97 || rng() < 0.65 || lead.rounds >= lead.patience) {
      return sell(S, lead, car, price);
    }
    const ask = round(price * 0.975, 25);
    return { outcome: 'counter', price: ask, said: `“Meet me at ${money(ask)} and we are done.”` };
  }

  const over = (price - ceiling) / ceiling;
  const walk = clamp(over * 2.6 + (lead.rounds - 1) * 0.12 - lead.type.patience * 0.045
    - 0.022 * tier(S, 'talk'), 0.03, 0.95);
  if (rng() < walk) {
    lead.done = true; lead.state = 'walked';
    return { outcome: 'walked', said: '“I will leave it, thanks.”' };
  }
  const offer = round(Math.min(ceiling, lead.offer + (price - lead.offer) * (0.25 + rng() * 0.3)), 25);
  lead.offer = offer;
  return { outcome: 'haggle', offer, said: `“${money(offer)} is my limit.”` };
}

function sell(S, lead, car, price) {
  const bought = car.bought.price;
  const recon = car.reconSpent || 0;
  const px = lead.px && lead.px.agreed ? lead.px : null;
  // they hand over the difference; their old car becomes stock at what you allowed
  const taken = price - (px ? px.allowance : 0);
  const commission = lead.finance ? Math.round(price * FINANCE_COMMISSION) : 0;
  const profit = price - bought - recon + commission;
  S.cash += taken + commission;
  if (px) {
    px.car.bought = { price: px.allowance, day: S.day };
    px.car.reg = px.car.reg || '';
    S.stock.push(px.car);
    S.stats.px++;
    S.stats.bought++;
    log(S, `Took ${carTitle(px.car)} in part-exchange at ${money(px.allowance)}${
      px.allowance < px.worth ? ` — worth about ${money(px.worth)}.` : '.'}`, 'buy');
  }
  if (commission) {
    S.stats.finance++;
    log(S, `Finance commission ${money(commission)}.`, 'good');
  }
  S.stock = S.stock.filter(c => c.id !== car.id);
  S.stats.sold++;
  S.stats.grossProfit += profit;
  S.stats.bestSale = Math.max(S.stats.bestSale, profit);
  S.stats.worstSale = Math.min(S.stats.worstSale, profit);
  lead.done = true; lead.state = 'sold';

  // What was not disclosed is a debt, not a saving — and not knowing is no
  // defence, which is the whole argument for paying for an inspection.
  const hidden = car.faults.filter(f => !car.disclosed.includes(f));
  const serious = hidden.filter(id => ['serious', 'mechanical'].includes(FAULT_BY_ID[id].severity));
  const rng = rngOf(S);
  if (serious.length && rng() < 0.38 + 0.18 * serious.length) {
    S.comebacks.push({
      day: S.day + 3 + Math.floor(rng() * 11),
      title: carTitle(car),
      refund: Math.round(price * (0.35 + rng() * 0.35)),
      repHit: 6 + serious.length * 4
    });
    S.stats.hidden++;
  } else if (!hidden.length) {
    S.reputation = clamp(S.reputation + 0.8, 0, 100);
    S.stats.honest++;
  }
  if (profit > 0) S.reputation = clamp(S.reputation + 0.2, 0, 100);

  S.best.profit = Math.max(S.best.profit, profit);
  if (!hidden.length) S.stats.honest++;
  addXp(S, Math.max(6, profit / 25) + (hidden.length ? 0 : 20));
  checkBadges(S);
  log(S, `Sold ${carTitle(car)} for ${money(price)} — ${profit >= 0 ? 'made' : 'lost'} ${money(Math.abs(profit))}.`,
      profit >= 0 ? 'sell' : 'bad');
  return { outcome: 'sold', price, profit };
}

/** Telling a buyer about a fault before they find it. */
export function disclose(S, lead, faultId) {
  const car = S.stock.find(c => c.id === lead.carId);
  if (!car.knownFaults.includes(faultId)) car.knownFaults.push(faultId);
  if (!car.disclosed.includes(faultId)) car.disclosed.push(faultId);
  lead.spotted = lead.spotted.filter(id => id !== faultId);
  const hit = FAULT_BY_ID[faultId].hit;
  lead.ceiling = round(lead.ceiling * (1 - hit * 0.60), 25);  // honest costs less than caught
  S.reputation = clamp(S.reputation + 0.6, 0, 100);
  return { ceiling: lead.ceiling };
}

/* ----------------------------------------------------------- the money */
export const borrowRoom = S => Math.max(0, Math.round(netWorth(S) * debtMultiple(S) - S.debt));

/** Spend cash first, then the floorplan. */
function pay(S, amount) {
  const fromCash = Math.min(S.cash, amount);
  S.cash -= fromCash;
  const rest = amount - fromCash;
  if (rest > 0) S.debt += rest;
}

export function repay(S, amount) {
  const a = Math.min(amount, S.cash, S.debt);
  S.cash -= a; S.debt -= a;
  return a;
}

export function borrow(S, amount) {
  S.stats.borrowed += Math.max(0, amount);
  const a = Math.min(amount, borrowRoom(S));
  S.cash += a; S.debt += a;
  return a;
}

/* ------------------------------------------------------------- upgrades */
export function moveTo(S, districtId) {
  const d = DISTRICTS.find(x => x.id === districtId);
  if (!d || d.cost > S.cash) return { ok: false };
  S.cash -= d.cost;
  S.district = districtId;
  log(S, `Moved to ${d.name}.`, 'good');
  return { ok: true };
}

export const BAY_COST = [0, 6500, 18000, 42000];
export function addBay(S) {
  const cost = BAY_COST[S.bays] || Infinity;
  if (cost > S.cash) return { ok: false };
  S.cash -= cost; S.bays++;
  return { ok: true, cost };
}

export function hire(S, role) {
  const lvl = S.staff[role] + 1;
  if (lvl > 3) return { ok: false };
  const fee = STAFF[role].wage[lvl] * 12;     // two weeks up front
  if (fee > S.cash) return { ok: false, reason: 'funds' };
  S.cash -= fee;
  S.staff[role] = lvl;
  return { ok: true, fee };
}

/* --------------------------------------------------------------- helpers */
export const money = v => (v < 0 ? '-' : '') + '£' + Math.abs(Math.round(v)).toLocaleString();

export function log(S, text, kind = 'info') {
  S.log.unshift({ day: S.day, text, kind });
  S.log = S.log.slice(0, 120);
}

/** The estimate the player is shown instead of the truth. */
export function estimate(S, car, kind = 'retail') {
  const v = kind === 'retail' ? retail(S, car) : trade(S, car);
  const skill = Math.min(1, S.staff.appraiser / 3 * 0.65 + tier(S, 'eye') / MAX_TIER * 0.55);
  return appraise(v, skill, gauss(rngOf(S)));
}

/**
 * Experience comes from the things the game wants a player to do: buying under
 * trade money, finding out what is wrong before selling, making a margin, and
 * being straight about it. Not from pressing buttons.
 */
export function addXp(S, amount, why) {
  S.xp += Math.max(0, Math.round(amount));
  let gained = 0;
  while (S.xp >= xpForLevel(S.level)) {
    S.xp -= xpForLevel(S.level);
    S.level++; S.points++; gained++;
  }
  if (gained) log(S, `Level ${S.level} — ${gained} point${gained === 1 ? '' : 's'} to spend.`, 'good');
  return gained;
}

export function spendPoint(S, id) {
  if (!S.points || tier(S, id) >= MAX_TIER) return { ok: false };
  S.points--; S.skill[id]++;
  log(S, `${SKILLS[id].name} is now ${S.skill[id]} — ${SKILLS[id].tiers[S.skill[id]]}`, 'good');
  return { ok: true, tier: S.skill[id] };
}

/** Run after anything that could complete one. Returns what was just won. */
export function checkBadges(S) {
  const won = [];
  for (const b of BADGES) {
    if (S.badges.includes(b.id)) continue;
    let passed = false;
    try { passed = b.test(S); } catch { passed = false; }
    if (!passed) continue;
    S.badges.push(b.id);
    S.cash += b.cash;
    addXp(S, 60);
    log(S, `${b.name} — ${b.want.toLowerCase()}. ${money(b.cash)}.`, 'good');
    won.push(b);
  }
  return won;
}

export function checkMilestone(S) {
  const w = netWorth(S);
  while (S.milestone < MILESTONES.length && w >= MILESTONES[S.milestone].worth) {
    const m = MILESTONES[S.milestone];
    S.milestone++;
    log(S, `${m.title} — ${m.note}`, 'good');
    return m;
  }
  return null;
}
