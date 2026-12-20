/* The game.

   Everything the player does costs hours, money, or standing — usually two of
   the three. This module owns all of it and touches no DOM, so the balance
   harness in tools/ can play thousands of days through exactly the code the
   screen runs. */

import { SEGMENTS, SEGMENT_IDS, MARQUES, BUYERS, FAULTS, FAULT_BY_ID } from './data.js';
import { makeCar, inspect, obviousFaults, carTitle, carName, resetIds } from './cars.js';
import { newMarket, stepMarket, demandFor, movers } from './market.js';
import { retailValue, tradeValue, repairCost, repairDays, repairBill, appraise } from './valuation.js';
import { mulberry32, gauss, clamp, round } from './rng.js';
import { kitFactor, retrofittable, KIT_BY_ID } from './kit.js';
import { specLine, fuelOf, powerOf } from './spec.js';
import { makeHistory, asAdvertised, summarise, mileageCheck, CLOCKED_PENALTY } from './history.js';
import { CITIES, CITY_BY_ID, PICKUP, SELLERS, FIRST, LAST, FLEET_UPKEEP } from './world.js';
import * as K from './skills.js';
import * as C from './clock.js';
import * as E from './empire.js';

export { C as clock, K as skills, E as empire };
export { summarise, mileageCheck };
export const money = n =>
  (n < 0 ? '-' : '') + '\u00a3' + Math.abs(Math.round(n)).toLocaleString('en-GB');

/* ========================================================================
   Constants the player can feel
   ======================================================================== */

export const START_CASH = 24000;
export const RESEARCH_HOURS = 2;
export const HANDOVER_HOURS = 2;
export const PHOTO_HOURS = 1.5;
export const VALET_HOURS = 3;
export const INSPECTION_FEE = 95;
export const TRADE_DISCOUNT = 0.81;        // what another dealer pays you, instantly
export const FINANCE_COMMISSION = 0.055;
export const FINANCE_APR = 0.129;
export const FINANCE_TERM = 48;

/** Where you trade from. Each is a real step up in rent as well as in room. */
export const PITCHES = [
  { id: 'yard',   name: 'The old yard',   slots: 4,  rent: 640,   cost: 0,      bays: 0, shop: false },
  { id: 'arches', name: 'Railway arches', slots: 7,  rent: 1700,  cost: 14000,  bays: 1, shop: false },
  { id: 'retail', name: 'Retail park',    slots: 12, rent: 4200,  cost: 52000,  bays: 2, shop: true },
  { id: 'high',   name: 'High road',      slots: 19, rent: 8700,  cost: 142000, bays: 3, shop: true },
  { id: 'flag',   name: 'Flagship showroom', slots: 30, rent: 15600, cost: 340000, bays: 5, shop: true }
];

/** Monthly wages, and what each of them is actually for. */
export const STAFF = [
  { id: 'driver',    name: 'Driver',    wage: 1750,
    does: 'Fetches cars you have bought, so you are not on a train all day.' },
  { id: 'mechanic',  name: 'Mechanic',  wage: 2400,
    does: 'Cuts the workshop bill and gets cars out of the bay quicker.' },
  { id: 'sales',     name: 'Sales',     wage: 2150,
    does: 'Takes enquiries while you are out, and closes more of them.' },
  { id: 'valeter',   name: 'Valeter',   wage: 1500,
    does: 'Cleans and photographs everything without you lifting a cloth.' },
  { id: 'appraiser', name: 'Appraiser', wage: 2600,
    does: 'Walks round a car and tells you what is wrong with it.' }
];
export const STAFF_BY_ID = Object.fromEntries(STAFF.map(s => [s.id, s]));

/** The ProShop: kit you buy once and own. */
export const PROSHOP = [
  { id: 'trailer',     name: 'Car trailer',       cost: 2400,
    note: 'Makes your own pickups the cheapest way to get a car home.' },
  { id: 'transporter', name: 'Two-car transporter', cost: 18500,
    note: 'Nothing driven on its own wheels, and two at a time.' },
  { id: 'camera',      name: 'Camera and lights', cost: 1200,
    note: 'Better photographs. A car with good photographs sells for more.' },
  { id: 'ramp',        name: 'Two-post ramp',     cost: 4800,
    note: 'Opens the workshop on your own site.' },
  { id: 'scanner',     name: 'Diagnostic scanner', cost: 2100,
    note: 'Finds the faults a walk-round cannot see.' }
];

/* ========================================================================
   A new game
   ======================================================================== */

export function newGame(seed = Date.now() & 0xffffffff) {
  resetIds();
  const S = {
    seed, rngState: seed >>> 0,
    clock: C.newClock(),
    cash: START_CASH, debt: 0, rep: 50,
    stress: 0, energy: 100,
    skills: K.newSkills(),
    pitch: 0, staff: {}, owns: {}, financeOn: false,
    stock: [], incoming: [], carbay: [], leads: [], threads: [],
    property: [], badges: [], steps: [], tasks: null, taskMonth: -1,
    burnDays: 0, restUntil: null,
    market: newMarket(),
    log: [], news: [],
    stats: { sold: 0, bought: 0, grossProfit: 0, recon: 0, interest: 0, overheads: 0,
             honest: 0, comebacks: 0, repairs: 0, bargains: 0, px: 0, finance: 0,
             borrowed: 0, mostStock: 0, photos: 0, trips: 0, hoursWorked: 0 },
    best: { profit: 0, bargain: 0 },
    over: false
  };
  S.empire = E.newEmpire(S, rngOf(S));
  refreshCarBay(S, 9);
  rollTasks(S);
  note(S, 'You have the keys to the old yard and twenty-four thousand pounds.', 'good');
  return S;
}

export function resume(saved) {
  const S = saved;
  S.skills = { ...K.newSkills(), ...(S.skills || {}) };
  S.owns = S.owns || {}; S.staff = S.staff || {};
  S.incoming = S.incoming || []; S.threads = S.threads || [];
  S.property = S.property || []; S.badges = S.badges || []; S.steps = S.steps || [];
  if (!S.clock) S.clock = C.newClock();
  // a save from before the story starts it at the beginning; the chapters it
  // has already earned close one after another as soon as it is checked
  if (!S.empire) S.empire = E.newEmpire(S, rngOf(S));
  return S;
}

const rngOf = S => {
  const r = mulberry32(S.rngState);
  S.rngState = (S.rngState * 1664525 + 1013904223) >>> 0;
  return r;
};
const roll = S => rngOf(S)();

export function note(S, text, kind = '') {
  S.log.unshift({ text, kind, at: C.clockFace(S.clock), on: C.dateLine(S.clock) });
  if (S.log.length > 160) S.log.length = 160;
}

/* ========================================================================
   What things are worth
   ======================================================================== */

export const today = S => ({
  year: S.clock.year,
  monthFraction: (S.clock.month + (S.clock.day - 1) / 30) / 12
});
export const demand = (S, seg) => demandFor(S.market, seg, S.clock.month);

/** Retail, with the equipment counted — two identical shells are not identical cars. */
/**
 * A car is worth what the market thinks it is worth, and the market reads the
 * clock. Once the winding-back is out in the open — because you declared it,
 * or because a buyer found the records — it is worth a great deal less.
 */
const clockFactor = car => (car.clocked && car.clockKnown) ? CLOCKED_PENALTY : 1;
export const retail = (S, car) =>
  retailValue(car, today(S), demand(S, car.model.seg)) * kitFactor(car.kit || []) * clockFactor(car);
export const trade = (S, car) =>
  tradeValue(car, today(S), demand(S, car.model.seg)) * kitFactor(car.kit || []) * clockFactor(car);

/** Condition as a percentage, which is how everyone else in the trade talks. */
export function condition(car) {
  const seen = car.faults || [];
  const harm = seen.reduce((a, id) => a + FAULT_BY_ID[id].hit, 0);
  const age = Math.max(0, 2024 - car.year);
  return Math.round(clamp(100 - harm * 115 - age * 1.4 - car.miles / 9000, 8, 99));
}

/** Your own guess at a value, as wide as your Market Sense allows. */
export function estimate(S, car, kind = 'retail') {
  const v = kind === 'retail' ? retail(S, car) : trade(S, car);
  const spread = K.value(S, 'sense') * (2 - C.sharpness(S));
  const centre = v * (1 + gauss(rngOf(S)) * spread * 0.4);
  return {
    low: Math.round(centre * (1 - spread) / 25) * 25,
    mid: Math.round(centre / 25) * 25,
    high: Math.round(centre * (1 + spread) / 25) * 25,
    spread
  };
}

export const pitch = S => PITCHES[S.pitch];
export const slots = S => pitch(S).slots;
export const spareSlots = S => slots(S) - S.stock.length - S.incoming.length;
export const bays = S => pitch(S).bays + (S.owns.ramp ? 1 : 0);
export const stockValue = S => S.stock.reduce((a, c) => a + trade(S, c), 0);
export const branchValue = S => S.empire
  ? S.empire.branches.reduce((a, b) => a + E.branchAssets(b), 0) : 0;
export const netWorth = S => S.cash + stockValue(S)
  + S.property.reduce((a, p) => a + p.value - (p.loan || 0), 0) + branchValue(S) - S.debt;

/* ========================================================================
   The group, and the story
   ======================================================================== */

/** What the empire module needs from here, in one bundle. */
const groupHelp = {
  note: (S, t, k) => note(S, t, k),
  cities: CITY_BY_ID,
  cityIds: CITIES.map(c => c.id),
  numbers: S => groupNumbers(S)
};
export function groupNumbers(S) {
  const worth = netWorth(S);
  const Em = S.empire;
  return {
    worth,
    value: E.emGroupValue(S, worth),
    monthly: E.monthlyRun(S),
    branches: Em ? Em.branches.length : 0,
    franchises: Em ? Em.branches.filter(b => b.franchise).length : 0,
    floated: !!(Em && Em.floated),
    craneBought: !!(Em && Em.crane.bought)
  };
}
export const groupValue = S => E.emGroupValue(S, netWorth(S));
export const rank = S => E.rankOf(groupValue(S));
/** Run after anything the player does that might finish a chapter. */
export const storyCheck = S => { checkBadges(S); return E.checkChapter(S, groupHelp); };
export const openBranch = (S, city, format, mgr) => {
  const r = E.emOpenBranch(S, city, format, mgr, groupHelp); storyCheck(S); return r; };
export const hireManager = (S, b, m) => E.emHireManager(S, b, m, groupHelp);
export const upgradeBranch = (S, b) => { const r = E.emUpgradeBranch(S, b, groupHelp); storyCheck(S); return r; };
export const sellBranch = (S, b) => E.emSellBranch(S, b, groupHelp);
export const signFranchise = (S, b, make) => {
  const r = E.emSignFranchise(S, b, make, groupHelp); storyCheck(S); return r; };
export const buyHQ = (S, id) => E.emBuyHQ(S, id, groupHelp);
export const floatGroup = S => { const r = E.emFloatGroup(S, groupValue(S), groupHelp); storyCheck(S); return r; };
export const buyCrane = S => { const r = E.emBuyCrane(S, groupValue(S), groupHelp); storyCheck(S); return r; };
export const forecast = (S, b) => E.branchForecast(S, b, CITY_BY_ID);

/* ========================================================================
   Rewards: what an advert the player chose to watch, or a purchase, gives.
   Every one of them is something the game already lets you buy with time;
   none of them is a thing you cannot get without paying.
   ======================================================================== */

/** A proper break: stress gone, energy full, and the gate open again. */
export function rewardRest(S) {
  S.stress = 0; S.energy = 100; S.burnDays = 0;
  const shut = !!(S.restUntil && C.stamp(S.clock) < S.restUntil);
  S.restUntil = null;
  note(S, shut ? 'A day off did it. The gate opens in the morning.' : 'You took an hour off and came back sharp.', 'good');
  return { ok: true, reopened: shut };
}

/** A car on the way turns up now. */
export function rewardRush(S, id) {
  const item = S.incoming.find(i => i.id === id && !i.here);
  if (!item) return { ok: false };
  item.arriveAt = C.stamp(S.clock);
  return { ok: true };
}

/** Once a day: a sponsor's cheque, sized to the business so it always matters. */
export function bonusAmount(S) {
  const worth = Math.max(0, netWorth(S));
  const run = Math.max(0, E.monthlyRun(S));
  const v = Math.max(1500, Math.min(worth * 0.04, 40000), run * 0.15);
  return v >= 1e5 ? Math.round(v / 1000) * 1000 : Math.round(v / 100) * 100;
}
export const bonusReady = S => S.bonusDay !== Math.floor(C.stamp(S.clock) / 24);
export function rewardBonus(S) {
  if (!bonusReady(S)) return { ok: false };
  const amount = bonusAmount(S);
  S.cash += amount;
  S.bonusDay = Math.floor(C.stamp(S.clock) / 24);
  note(S, `Sponsor's cheque: ${money(amount)}.`, 'good');
  return { ok: true, amount };
}

/** Half as much again on the month the group just had, once per month. */
export const monthBoost = S => {
  const r = S.empire && S.empire.report;
  return r && r.total > 0 && !r.boosted ? Math.round(r.total * 0.5) : 0;
};
export function rewardMonth(S) {
  const amount = monthBoost(S);
  if (!amount) return { ok: false };
  S.cash += amount;
  S.empire.report.boosted = true;
  note(S, `A good month made better: ${money(amount)}.`, 'good');
  return { ok: true, amount };
}

/** An investor, bought in the shop: scaled to the business, never less than a floor. */
export function investorAmount(S, size) {
  const run = Math.max(0, E.monthlyRun(S));
  return size === 'large' ? Math.max(80000, Math.round(run * 4 / 1000) * 1000)
    : Math.max(20000, Math.round(run / 1000) * 1000);
}
export function grantInvestor(S, size) {
  const amount = investorAmount(S, size);
  S.cash += amount;
  note(S, `An investor put in ${money(amount)}.`, 'good');
  return { ok: true, amount };
}
export const monthlyBills = S => pitch(S).rent
  + Object.keys(S.staff).filter(k => S.staff[k]).reduce((a, k) => a + STAFF_BY_ID[k].wage, 0)
  + Object.keys(S.owns).filter(k => S.owns[k] && FLEET_UPKEEP[k]).reduce((a, k) => a + FLEET_UPKEEP[k], 0)
  + S.property.reduce((a, p) => a + p.upkeep, 0);

/* ========================================================================
   CarBay — where cars come from
   ======================================================================== */

function personName(rng) {
  return `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`;
}

/**
 * One advert. The price is the seller's, not the market's — some are dreaming
 * and some want rid, and telling the two apart is the buying game.
 */
function makeListing(S, rng) {
  const reach = Math.max(9000, netWorth(S) * 1.9);
  const car = makeCar(rng, today(S), { maxList: reach * 2.4 });
  const seller = SELLERS[Math.floor(rng() * SELLERS.length)];
  // further away is cheaper, because fewer people will go and get it
  const city = CITIES[1 + Math.floor(Math.pow(rng(), 0.7) * (CITIES.length - 1))];
  const distanceDiscount = 1 - Math.min(0.13, city.km / 7000);
  const rv = retail(S, car);
  /*
   * What they are asking.
   *
   * A private seller does not ask dealer retail, and the whole trade exists
   * because of the gap: retail carries a warranty, a prepared car and a
   * forecourt to stand it on, none of which a man selling his own car off a
   * driveway is offering. Asks run from about 60% of retail from somebody who
   * needs it gone this week to about 86% from a small trader who knows the
   * number.
   *
   * This was set near retail at first, and the mid-game absorbed it because a
   * twenty-thousand-pound car can carry a hundred pounds of prep. The opening
   * could not: a new player's first car cost more than it sold for in six runs
   * out of eight, which teaches them the game is rigged rather than that they
   * paid too much.
   */
  const ask = round(rv * (0.645 + seller.firm * 0.255) * distanceDiscount
                       * (0.94 + rng() * 0.14), 25);
  // what the advert admits to. An honest seller lists the faults; a chancer
  // lists nothing and lets you find out.
  const owned = car.faults;
  const declared = owned.filter(() => rng() < seller.honest * 0.8);
  // accident history is separate from faults: it is in the car's past, not its present
  const crash = rng() < 0.17 ? (rng() < 0.3 ? 'major' : 'minor') : null;
  const history = makeHistory(rng, car, today(S));
  return {
    id: `L${car.id}`,
    car, seller, city, ask, crash,
    history,                               // the whole wallet
    shown: asAdvertised(history, rng),     // what the seller chose to show
    who: personName(rng),
    line: seller.lines[Math.floor(rng() * seller.lines.length)],
    declared,
    floor: round(ask * (1 - (0.04 + (1 - seller.firm) * 0.26)), 25),
    posted: C.stamp(S.clock),
    expires: C.stamp(S.clock) + 48 + rng() * 120,
    researched: null, checked: false, talks: 0, deal: null
  };
}

export function refreshCarBay(S, want = 0) {
  const rng = rngOf(S);
  const now = C.stamp(S.clock);
  S.carbay = S.carbay.filter(l => l.expires > now || l.deal);
  const target = want || Math.max(8, 7 + Math.floor(K.value(S, 'advert') * 2));
  while (S.carbay.length < target) S.carbay.push(makeListing(S, rng));
}

/** What the advert tells you before you spend anything. */
export function advertFaults(l) {
  return l.declared.map(id => FAULT_BY_ID[id]);
}

/** Looking it over on the screen: what a photograph would give away. */
export function fromPhotos(S, l) {
  const rng = rngOf(S);
  const eye = K.value(S, 'diag') * 0.45;
  return obviousFaults(l.car, rng, eye).filter(id => !l.declared.includes(id));
}

/**
 * Two hours at the desk working out what it is really worth. The answer is a
 * band, and Market Sense is what narrows it.
 */
export function research(S, l) {
  if (l.researched) return l.researched;
  firstStep(S, 'research');
  tick(S, RESEARCH_HOURS);
  l.researched = estimate(S, l.car, 'retail');
  note(S, `Looked up the ${carName(l.car)}. Worth about ${money(l.researched.mid)} retail.`);
  return l.researched;
}

/**
 * The register. It costs money and it tells you what the seller might not.
 * Higher Register Access makes it cheaper and makes it say more.
 */
export function checkRegister(S, l) {
  const fee = Math.round(K.value(S, 'checks'));
  if (S.cash < fee) return { ok: false, reason: 'cash' };
  S.cash -= fee;
  l.checked = true;
  // the check pulls the full record, including the tests the seller did not show
  const mile = mileageCheck(l.history, l.car);
  if (!mile.ok) l.car.clockKnown = true;
  const out = { ok: true, fee, crash: l.crash, recorded: l.car.recorded, mileage: mile };
  if (K.has(S, 'checks', 6)) out.writeOff = l.car.recorded;
  if (K.has(S, 'checks', 12)) out.keepers = l.car.owners;
  if (!mile.ok) {
    note(S, `Register check on the ${carName(l.car)}: the clock has been wound back by `
           + `${mile.shortBy.toLocaleString()} miles.`, 'bad');
  } else {
    note(S, l.crash
      ? `Register check on the ${carName(l.car)}: ${l.crash === 'major' ? 'structural damage recorded' : 'minor damage repaired'}.`
      : `Register check on the ${carName(l.car)}: nothing against it, and the mileage adds up.`,
      l.crash === 'major' ? 'bad' : 'good');
  }
  return out;
}

/** What a recorded accident does to the money. */
export const crashFactor = crash =>
  crash === 'major' ? 0.70 : crash === 'minor' ? 0.90 : 1;

/* ------------------------------------------------------------ haggling */

/**
 * You name a price. They take it, come back with one of their own, or tell you
 * where to go. Haggling is what moves their floor; being worn out moves it back.
 */
export function offer(S, l, amount) {
  if (l.deal) return { outcome: 'done' };
  const rng = rngOf(S);
  l.talks++;
  const give = K.value(S, 'haggle') * C.sharpness(S);
  const floor = Math.round(l.floor * (1 - give));
  const patience = 2 + Math.round(l.seller.firm * 3);

  if (amount >= l.ask) {
    l.deal = { price: l.ask, saved: 0 };
    return { outcome: 'agreed', price: l.ask, said: '\u201cDone. When can you collect?\u201d' };
  }
  if (amount >= floor) {
    l.deal = { price: amount, saved: l.ask - amount };
    if (l.ask - amount > 0) firstStep(S, 'haggle');
    return { outcome: 'agreed', price: amount,
             said: l.ask - amount > l.ask * 0.1
               ? '\u201cYou drive a hard bargain. Go on then.\u201d'
               : '\u201cThat works for me.\u201d' };
  }
  if (l.talks > patience) {
    l.dead = true;
    return { outcome: 'refused',
             said: '\u201cWe are wasting each other\u2019s time. I will leave it up.\u201d' };
  }
  // they come back somewhere between your offer and their floor
  const back = round(floor + (l.ask - floor) * (0.35 + rng() * 0.3), 25);
  const counter = Math.max(amount + 25, Math.min(l.ask - 25, back));
  return { outcome: 'counter', price: counter,
           said: `\u201cI could not do ${money(amount)}. ${money(counter)} and it is yours.\u201d` };
}

/* ========================================================================
   Getting it home
   ======================================================================== */

/** The six ways, costed for this car, with whichever ones you cannot use. */
export function pickupOptions(S, l) {
  const km = l.city.km;
  const discount = K.value(S, 'logi');
  return PICKUP.map(p => {
    let blocked = null;
    if (p.needs) {
      if (p.needs.item && !S.owns[p.needs.item]) blocked = p.needs.why;
      if (p.needs.staff && !S.staff[p.needs.staff]) blocked = p.needs.why;
    }
    return {
      ...p,
      km,
      cost: Math.round(p.cost(km) * discount),
      hours: Math.round(p.hours(km) * (p.youGo ? 1 : 1.12)),
      blocked
    };
  });
}

/**
 * Buy it. The money goes now; the car arrives when it arrives. If you are the
 * one fetching it, the clock moves and nobody is on the pitch meanwhile.
 */
export function buy(S, l, methodId) {
  if (!l.deal) return { ok: false, reason: 'no deal' };
  if (spareSlots(S) <= 0) return { ok: false, reason: 'full' };
  const opt = pickupOptions(S, l).find(p => p.id === methodId);
  if (!opt || opt.blocked) return { ok: false, reason: 'method' };
  const total = l.deal.price + opt.cost;
  if (S.cash < total) return { ok: false, reason: 'cash' };

  S.cash -= total;
  S.stats.bought++;
  S.stats.trips++;
  const guide = trade(S, l.car);
  if (l.deal.price < guide) {
    S.stats.bargains++;
    S.best.bargain = Math.max(S.best.bargain, guide - l.deal.price);
  }
  l.car.bought = { price: l.deal.price, delivery: opt.cost, at: C.stamp(S.clock) };
  // `car.history` is the words "full", "partial" or "none" and the valuation
  // reads it; the wallet of paper is a different thing and gets its own name.
  l.car.docs = l.history;

  l.car.registerChecked = !!l.checked;     // and whether you bothered to run it
  S.carbay = S.carbay.filter(x => x.id !== l.id);

  const arriveAt = C.stamp(S.clock) + opt.hours;
  S.incoming.push({
    id: l.id, car: l.car, from: l.city, method: opt.id, methodName: opt.name,
    cost: opt.cost, arriveAt, hours: opt.hours, crash: l.crash, seller: l.who
  });
  firstStep(S, 'buy');
  note(S, `Bought the ${carName(l.car)} for ${money(l.deal.price)} in ${l.city.name}. ` +
          `${opt.name.toLowerCase()}, ${C.span(opt.hours)}.`, 'buy');
  // if you went for it yourself, that is your day gone
  if (opt.youGo) tick(S, opt.hours);
  bumpTask(S, 'buy');
  checkBadges(S);
  return { ok: true, total, arriveAt, youWent: opt.youGo };
}

/* ------------------------------------------------------------ handover */

export const HANDOVER = [
  { id: 'body',  name: 'Body & paint' },
  { id: 'trim',  name: 'Interior & equipment' },
  { id: 'tyres', name: 'Tyres & brakes' },
  { id: 'drive', name: 'Engine & drivetrain' },
  { id: 'elec',  name: 'Electronics & lighting' },
  { id: 'docs',  name: 'Documentation & keys' }
];

/**
 * What you find when it actually turns up. The advert was a photograph and a
 * paragraph; this is the car. Diagnostics decides how much of it you see now
 * rather than three weeks later with a buyer standing next to you.
 */
export function inspectArrival(S, item) {
  if (item.findings) return item.findings;
  const rng = rngOf(S);
  // the handover is the first proper look anyone has had at it
  const skill = (K.value(S, 'diag') + 0.28) * C.sharpness(S)
    + (S.owns.scanner ? 0.12 : 0) + (S.staff.appraiser ? 0.14 : 0);
  const found = inspect(item.car, rng, Math.min(0.97, skill));
  const before = condition(item.car);
  item.car.knownFaults = [...new Set([...item.car.knownFaults, ...found])];
  item.car.inspected = true;
  // what the register said, if you bothered, lands on the value now
  // the documents are in the car, and now you have them
  const mile = item.car.docs ? mileageCheck(item.car.docs, item.car) : { ok: true };
  if (!mile.ok && !item.car.clockKnown) {
    item.car.clockKnown = true;
    note(S, `The book in the ${carName(item.car)} does not match the clock. `
           + `It has been wound back by ${mile.shortBy.toLocaleString()} miles.`, 'bad');
  }
  const adjust = crashFactor(item.crash);
  const worth = retail(S, item.car) * adjust;
  item.findings = {
    checks: HANDOVER.map(h => ({ ...h, ok: true })),
    mileage: mile,
    found,
    condition: condition(item.car),
    conditionShift: condition(item.car) - before,
    value: Math.round(worth),
    againstPaid: Math.round(worth - item.car.bought.price - item.cost),
    verdict: found.length === 0 ? 'better than described'
           : found.length <= 2 ? 'as described'
           : 'worse than described'
  };
  return item.findings;
}

/** Take it on. Two hours of paperwork and it is yours and on the pitch. */
export function acceptArrival(S, item) {
  tick(S, HANDOVER_HOURS);
  item.car.arrived = C.stamp(S.clock);
  S.stock.push(item.car);
  S.incoming = S.incoming.filter(x => x.id !== item.id);
  S.stats.mostStock = Math.max(S.stats.mostStock, S.stock.length);
  firstStep(S, 'take');
  note(S, `${carTitle(item.car)} is on the pitch.`, 'buy');
  checkBadges(S);
  return { ok: true };
}

/* ========================================================================
   Getting it ready to sell
   ======================================================================== */

export function startRepair(S, carId, ids) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.repairing) return { ok: false };
  // No jobs means no repair. Without this the bill is zero and the finish time
  // is Math.max() of nothing, which is -Infinity: the car goes into the bay,
  // comes straight back out, and the log says "£0, -Infinity min".
  const jobs = (ids || []).filter(id => FAULT_BY_ID[id] && car.faults.includes(id));
  if (!jobs.length) return { ok: false, reason: 'nothing', need: 'There is nothing to put right.' };
  ids = jobs;
  if (bays(S) === 0) {
    return { ok: false, reason: 'noBay',
      need: 'There is no workshop here. Move to a bigger pitch, or buy a ramp in the ProShop.' };
  }
  if (S.stock.filter(c => c.repairing).length >= bays(S))
    return { ok: false, reason: 'bays', need: 'Every bay is in use. Wait for one to come free.' };
  const bill = Math.round(repairBill(car, ids) * K.value(S, 'bench')
    * (S.staff.mechanic ? 0.88 : 1));
  if (S.cash < bill) return { ok: false, reason: 'cash' };
  const days = Math.max(...ids.map(repairDays))
    * (S.staff.mechanic ? 0.75 : 1);
  S.cash -= bill;
  S.stats.recon += bill;
  S.stats.repairs++;
  car.reconSpent = (car.reconSpent || 0) + bill;
  car.repairing = { ids, doneAt: C.stamp(S.clock) + days * 24, bill };
  note(S, `${carName(car)} into the bay \u2014 ${money(bill)}, ${C.span(days * 24)}.`);
  return { ok: true, bill, hours: days * 24 };
}

export function valet(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.valeted) return { ok: false };
  const fee = S.staff.valeter ? 0 : Math.round(60 + retail(S, car) * 0.004);
  if (S.cash < fee) return { ok: false, reason: 'cash' };
  S.cash -= fee;
  car.reconSpent = (car.reconSpent || 0) + fee;
  car.valeted = true;
  firstStep(S, 'ready');
  if (!S.staff.valeter) tick(S, VALET_HOURS);
  note(S, `${carName(car)} valeted${fee ? ` for ${money(fee)}` : ' in house'}.`);
  return { ok: true, fee };
}

/** Photographs. They cost time, they need the skill, and they sell cars. */
export function takePhotos(S, carId) {
  if (!K.can(S, 'photos')) return { ok: false, reason: 'locked', need: K.gateNote('photos') };
  const car = S.stock.find(c => c.id === carId);
  if (!car) return { ok: false };
  const quality = Math.min(10, 4 + (S.skills.photo || 0) * 0.3 + (S.owns.camera ? 2 : 0));
  car.photos = Math.round(quality);
  S.stats.photos++;
  if (!S.staff.valeter) tick(S, PHOTO_HOURS);
  note(S, `Photographed the ${carName(car)}.`);
  checkBadges(S);
  return { ok: true, quality: car.photos };
}

/** Fitting something it did not come with. Needs the workshop skill. */
export function retrofit(S, carId, kitId) {
  if (!K.can(S, 'retrofit')) return { ok: false, reason: 'locked', need: K.gateNote('retrofit') };
  const car = S.stock.find(c => c.id === carId);
  const item = KIT_BY_ID[kitId];
  if (!car || !item || !item.fit || car.kit.includes(kitId)) return { ok: false };
  const bill = Math.round(item.fit * K.value(S, 'bench'));
  if (S.cash < bill) return { ok: false, reason: 'cash' };
  const before = retail(S, car);
  S.cash -= bill;
  car.reconSpent = (car.reconSpent || 0) + bill;
  car.kit = [...car.kit, kitId];
  S.stats.recon += bill;
  tick(S, 2);
  const gain = Math.round(retail(S, car) - before);
  note(S, `Fitted ${item.name.toLowerCase()} to the ${carName(car)} \u2014 ${money(bill)}, worth ${money(gain)}.`,
       gain > bill ? 'good' : '');
  return { ok: true, bill, gain };
}

export const canRetrofit = (S, car) => retrofittable(car.kit || [], car.year);

/** Telling buyers what is wrong before they find it. */
export function discloseAll(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car) return { ok: false };
  car.disclosed = [...new Set([...car.disclosed, ...car.knownFaults])];
  car.honestAd = true;
  return { ok: true, listed: car.disclosed.length };
}

/** Put it up. */
export function listCar(S, carId, price) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.repairing) return { ok: false };
  car.ask = round(Math.max(100, price), 25);
  if (!car.listedOn) firstStep(S, 'list');
  car.listedOn = car.listedOn || C.stamp(S.clock);
  return { ok: true, ask: car.ask };
}

export function unlist(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (car) { car.listedOn = null; car.ask = null; }
  return { ok: !!car };
}

/** Another dealer takes it off your hands now, for less than it is worth. */
export function sellToTrade(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.repairing) return { ok: false, reason: 'busy' };
  const seen = { ...car, knownFaults: car.faults };
  const price = round(trade(S, seen) * TRADE_DISCOUNT, 25);
  const cost = car.bought.price + (car.bought.delivery || 0) + (car.reconSpent || 0);
  S.cash += price;
  S.stock = S.stock.filter(c => c.id !== carId);
  S.stats.sold++;
  S.stats.grossProfit += price - cost;
  note(S, `Moved the ${carName(car)} on to the trade for ${money(price)} \u2014 ` +
          `${price >= cost ? 'made' : 'lost'} ${money(Math.abs(price - cost))}.`,
       price >= cost ? 'sell' : 'bad');
  checkBadges(S);
  return { ok: true, price, profit: price - cost };
}

/** What you would clear on it if it went today at the asking price. */
export function estimatedProfit(S, car) {
  const cost = (car.bought ? car.bought.price + (car.bought.delivery || 0) : 0)
             + (car.reconSpent || 0);
  const likely = car.ask || retail(S, car);
  return Math.round(likely - cost);
}

export const daysInStock = (S, car) =>
  Math.floor((C.stamp(S.clock) - (car.arrived || car.bought?.at || 0)) / 24);

/**
 * What one car costs you a day just by being there.
 *
 * Rent is shared across the spaces, the floorplan charges on the money tied up
 * in it, and the car itself is quietly getting older. None of it is dramatic
 * on any one day, which is exactly why a dealer needs it in front of them: a
 * car sitting for two months has eaten a chunk of its own margin and nothing
 * on the screen said so.
 */
export function standingCost(S, car) {
  const rent = pitch(S).rent / 30 / Math.max(1, slots(S));
  const tied = (car.bought ? car.bought.price + (car.bought.delivery || 0) : 0) + (car.reconSpent || 0);
  const interest = tied * K.value(S, 'fin') / 365;
  // roughly 14% a year off a used car, which is the gentle end of the range
  const depreciation = retail(S, car) * 0.14 / 365;
  return {
    rent, interest, depreciation,
    total: rent + interest + depreciation
  };
}

/** What it has cost you so far, standing there. */
export const soFar = (S, car) => standingCost(S, car).total * daysInStock(S, car);

/** Whether the gate is shut because you could not face opening it. */
export const restingUntil = S =>
  S.restUntil && C.stamp(S.clock) < S.restUntil
    ? Math.ceil((S.restUntil - C.stamp(S.clock)) / 24) : 0;

/* ========================================================================
   The people who come to buy
   ======================================================================== */

/** How many enquiries an hour on the pitch is worth. */
export function enquiryRate(S) {
  const forSale = S.stock.filter(c => c.ask && !c.repairing).length;
  if (!forSale) return 0;
  const photo = S.stock.filter(c => c.ask && c.photos).length / Math.max(1, forSale);
  const clean = S.stock.filter(c => c.ask && c.valeted).length / Math.max(1, forSale);
  // A forecourt with one car on it still has people walking past it, so the
  // rate is not simply per-car. Without this floor a new player buys their
  // first car and then has nothing to do for a fortnight of game time while
  // they press Skip, which is the worst possible first half-hour.
  const reach = forSale + Math.max(0, 2.4 - forSale * 0.55);
  // About one enquiry per car per four days on an established pitch, before
  // reputation, advertising and whether the thing has been photographed.
  const base = 0.026 * reach
    * K.value(S, 'advert')
    * (1 + photo * K.value(S, 'photo'))
    * (1 + clean * K.value(S, 'detail') * 1.6)
    // Reputation is the whole of a used-car dealer's business, so it has to be
    // worth having: a name nobody trusts gets a quarter of the footfall, and a
    // good one gets a third more than an unknown. At a gentler slope a dealer
    // with nothing left of their name still did most of the trade, which is
    // not true and made lying nearly free.
    * (0.25 + 1.05 * S.rep / 100)
    * (S.staff.sales ? 1.22 : 1)
    * K.value(S, 'mgmt')
    // Crane on every billboard in town takes people off your pitch, and the
    // group's own marketing puts some of them back
    * (1 - E.cranePressure(S))
    * (S.empire && S.empire.hq.marketing ? 1.10 : 1);
  // Deliberately not multiplied by how worn out you are. People walk onto a
  // forecourt because it is open and there is something on it, not because of
  // the mood of whoever is standing there. Being exhausted costs you in
  // judgement — what you think a car is worth, and what you accept for it —
  // and that is applied where those decisions are made. Taking it off the
  // footfall as well made a seventeen-hour day produce exactly as many
  // enquiries as a ten-hour one, which left the working-hours setting with
  // nothing to decide.
  return base;
}

function makeLead(S, car, rng) {
  const type = BUYERS[Math.floor(rng() * BUYERS.length)];
  const fair = retail(S, car);
  const told = car.disclosed.reduce((a, id) => a * (1 - FAULT_BY_ID[id].hit * 0.60), 1);
  const px = maybePx(S, type, rng, car);
  const finance = S.financeOn && K.can(S, 'finance') && rng() < type.finance;
  let ceiling = fair * type.pay * told
    * K.value(S, 'talk')
    * (car.photos ? 1 + K.value(S, 'photo') * 0.35 : 1)
    * (car.valeted ? 1 + K.value(S, 'detail') : 1)
    * (S.staff.sales ? 1.03 : 1)
    // tiredness costs you some of the room you had, not a third of the price
    * (1 - (1 - C.sharpness(S)) * 0.30)
    * (1 + gauss(rng) * 0.045);
  if (finance) ceiling *= 1.085;
  const hidden = car.faults.filter(f => !car.disclosed.includes(f));
  const willSpot = hidden.filter(id =>
    rng() < type.nose * (0.35 + FAULT_BY_ID[id].hidden * 0.5));
  // Some buyers run the records themselves before they hand any money over,
  // and a wound-back clock is the one thing they are all looking for.
  const spotsClock = !!car.clocked && !car.clockTold
    && rng() < clamp(0.26 + type.nose * 0.5, 0.2, 0.8);
  const lead = {
    id: `${car.id}-${Math.round(C.stamp(S.clock))}`,
    carId: car.id, type, px, finance,
    who: personName(rng),
    rival: CITIES[1 + Math.floor(rng() * (CITIES.length - 1))].name,
    ceiling: round(ceiling, 25),
    offer: round(Math.min(car.ask * (0.80 + rng() * 0.12), ceiling * 0.93), 25),
    rounds: 0, patience: type.patience, spotted: willSpot, spotsClock, clockRaised: false, raised: false,
    done: false, state: 'open', at: C.stamp(S.clock),
    talk: []
  };
  lead.queue = pickObjections(S, car, lead, rng);
  lead.objection = null;
  return lead;
}

function maybePx(S, type, rng, buying) {
  if (S.stock.length >= slots(S) || S.cash < 2500) return null;
  if (type.id === 'trader' || rng() > 0.38) return null;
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
    car, worth,
    hopes: Math.round(worth * (1.12 + rng() * 0.26)),
    floor: Math.round(worth * (0.86 + rng() * 0.16))
  };
}

export function offerPx(S, lead, allowance) {
  if (!lead.px || !Number.isFinite(allowance)) return { ok: false };
  const px = lead.px;
  px.allowance = Math.max(0, Math.round(allowance));
  const gap = (px.allowance - px.hopes) / Math.max(1, px.hopes);
  px.agreed = px.allowance >= px.floor;
  lead.ceiling = round(lead.ceiling * clamp(1 + gap * 0.55, 0.82, 1.16), 25);
  return { ok: true, agreed: px.agreed, worth: px.worth,
           said: px.agreed ? (gap > 0.04 ? '\u201cThat is more than I expected.\u201d' : '\u201cGo on then.\u201d')
                           : `\u201cI was hoping for nearer ${money(px.hopes)}.\u201d` };
}

export const monthly = (price, deposit = 0, term = FINANCE_TERM, apr = FINANCE_APR) => {
  const principal = Math.max(0, price - deposit);
  const r = apr / 12;
  return Math.round(principal * r / (1 - Math.pow(1 + r, -term)));
};

export function setFinance(S, on) {
  if (on && !K.can(S, 'finance')) return { ok: false, need: K.gateNote('finance') };
  S.financeOn = !!on;
  return { ok: true };
}

/* ===================== what a buyer actually objects to =====================

   A price is the last thing a buyer argues about. Before that they tell you
   what is wrong with the car, and every one of those is answerable — but only
   with something you actually did. The register check you paid for, the
   stamps you checked, the work you had done, the afternoon spent cleaning it:
   this is where all of it comes back, or does not.

   An answer you cannot support is worse than saying nothing, because they can
   tell, and the game lets them.
*/

export const OBJECTIONS = [
  {
    id: 'miles',
    when: (S, car) => car.miles > 95000,
    says: car => `“${Math.round(car.miles / 1000)} thousand is a lot of miles.”`,
    answers: [
      { id: 'book', text: 'Point at the service book',
        holds: (S, car) => car.docs && car.docs.stamps >= 5,
        good: '“It is all stamped. Whoever had it spent money on it.”',
        bad:  '“There is barely anything in the book, is there.”' },
      { id: 'motorway', text: 'They are motorway miles',
        holds: (S, car) => car.miles / Math.max(1, 2024 - car.year) > 14000,
        good:  '“Fifteen a year on a motorway is easier on a car than five round town.”',
        bad:   '“That is not motorway use, that is just use.”' },
      { id: 'drop', text: 'Take something off', money: 0.025,
        holds: () => true, good: '“Fair enough. I will take it off the price.”' }
    ]
  },
  {
    id: 'history',
    when: (S, car) => car.docs && car.docs.stamps <= 2,
    says: () => '“There is next to nothing in the service book.”',
    answers: [
      { id: 'tests', text: 'Show the test record',
        holds: (S, car) => car.docs && car.docs.mots.filter(m => m.result === 'pass').length >= 3,
        good: '“It has gone through every test it has had. That tells you more than a stamp.”',
        bad:  '“And it has failed tests too. No, thank you.”' },
      { id: 'ourwork', text: 'Tell them what you have done to it',
        holds: (S, car) => (car.reconSpent || 0) > 250,
        good: '“I have had it through my own workshop. That is the recent history.”',
        bad:  '“So nobody has touched it since.”' },
      { id: 'drop', text: 'Take something off', money: 0.03, holds: () => true,
        good: '“It is in the price, then.”' }
    ]
  },
  {
    id: 'crash',
    when: (S, car) => true,
    says: () => '“How do I know it has not been round a tree?”',
    answers: [
      { id: 'register', text: 'Show the register check',
        holds: (S, car) => !!car.registerChecked,
        good: '“I ran it myself before I bought it. There it is.”',
        bad:  '“You have not checked. So neither of us knows.”' },
      { id: 'look', text: 'Walk them round the panels',
        holds: (S, car) => !car.recorded && !car.faults.includes('panel'),
        good: '“Every gap is even. Nothing has been off it.”',
        bad:  '“That wing has been painted, and you know it.”' }
    ]
  },
  {
    id: 'tired',
    when: (S, car) => !car.valeted || !car.photos,
    says: () => '“It is a bit tired, if I am honest.”',
    answers: [
      { id: 'valet', text: 'It has been gone over properly',
        holds: (S, car) => !!car.valeted,
        good: '“It has had a full day of cleaning. Look underneath the mats.”',
        bad:  '“It has not even been hoovered.”' },
      { id: 'drop', text: 'Take something off', money: 0.02, holds: () => true,
        good: '“I will knock a bit off for the state of it.”' }
    ]
  },
  {
    id: 'cheaper',
    when: (S, car) => true,
    says: (car, lead) => `“There is one like it in ${lead.rival} for less.”`,
    answers: [
      { id: 'condition', text: 'Not in this condition',
        holds: (S, car) => condition(car) >= 72,
        good: '“Not at this condition, there is not. Go and look at it.”',
        bad:  '“And this one is no better than theirs.”' },
      { id: 'fixed', text: 'This one has had the work done',
        holds: (S, car) => (car.reconSpent || 0) > 400 && !car.knownFaults.length,
        good: '“This one has had the work done. Theirs has it all to come.”',
        bad:  '“This one still needs work doing, though.”' },
      { id: 'match', text: 'Match it', money: 0.035, holds: () => true,
        good: '“I will meet them. Saves you the drive.”' }
    ]
  },
  {
    id: 'monthly',
    when: (S, car) => S.financeOn && K.can(S, 'finance'),
    says: () => '“It is more than I wanted to find in one go.”',
    answers: [
      { id: 'finance', text: 'Put it on finance',
        holds: S => S.financeOn && K.can(S, 'finance'),
        good: '“Then do not find it in one go. That is a few hundred a month.”',
        bad:  '“I cannot pay cash for it.”' },
      { id: 'drop', text: 'Take something off', money: 0.02, holds: () => true,
        good: '“I will come down a bit.”' }
    ]
  }
];

/** Which of them this buyer is going to raise, in order. */
function pickObjections(S, car, lead, rng) {
  const live = OBJECTIONS.filter(o => { try { return o.when(S, car); } catch { return false; } });
  const shuffled = live.sort(() => rng() - 0.5);
  const howMany = clamp(Math.round(1 + lead.type.nose * 2.2), 1, 3);
  return shuffled.slice(0, howMany).map(o => o.id);
}

/**
 * Answer one. The ceiling moves on whether what you said was true, which the
 * game checks against the car rather than taking your word for it.
 */
export function answer(S, lead, answerId) {
  const car = S.stock.find(c => c.id === lead.carId);
  const obj = OBJECTIONS.find(o => o.id === lead.objection);
  if (!car || !obj) return { ok: false };
  const a = obj.answers.find(x => x.id === answerId);
  if (!a) return { ok: false };

  let holds = false;
  try { holds = !!a.holds(S, car); } catch { holds = false; }

  lead.objection = null;
  lead.answered = (lead.answered || 0) + 1;

  if (a.money) {
    lead.ceiling = round(lead.ceiling, 25);
    lead.givenAway = (lead.givenAway || 0) + a.money;
    return { ok: true, held: true, gave: a.money, said: a.good,
             note: `You have offered ${(a.money * 100).toFixed(1)}% off to make it go away.` };
  }
  if (holds) {
    lead.ceiling = round(lead.ceiling * (1 + 0.045 + lead.type.nose * 0.03), 25);
    return { ok: true, held: true, said: a.good, ceiling: lead.ceiling,
             note: 'That landed. They will go a little higher now.' };
  }
  // claiming something you cannot show costs you more than saying nothing
  lead.ceiling = round(lead.ceiling * 0.93, 25);
  S.rep = clamp(S.rep - 0.3 * K.value(S, 'rep'), 0, 100);
  return { ok: true, held: false, said: a.bad, ceiling: lead.ceiling,
           note: 'They could tell. That cost you.' };
}

/* ------------------------------------------------------------ the deal */

export function counter(S, lead, price) {
  const car = S.stock.find(c => c.id === lead.carId);
  if (!car || lead.done) return { outcome: 'gone' };
  const rng = rngOf(S);
  lead.rounds++;
  price = round(price, 25);

  // Anything they want to say about the car comes before anything they want
  // to say about the price.
  if (!lead.objection && lead.queue && lead.queue.length) {
    const id = lead.queue.shift();
    const obj = OBJECTIONS.find(o => o.id === id);
    if (obj) {
      lead.objection = id;
      return { outcome: 'objection', objection: id,
               said: obj.says(car, lead),
               answers: obj.answers.map(a => ({ id: a.id, text: a.text, money: a.money || 0 })) };
    }
  }

  // The records come first: a buyer who has checked the mileage is not going
  // to start by talking about the tyres.
  if (lead.spotsClock && !lead.clockRaised) {
    lead.clockRaised = true;
    car.clockKnown = true;
    lead.ceiling = round(lead.ceiling * CLOCKED_PENALTY * 0.88, 25);
    S.rep = clamp(S.rep - 3.5 * K.value(S, 'rep'), 0, 100);
    return { outcome: 'clocked', ceiling: lead.ceiling,
      said: '\u201cI have pulled the history. The clock does not match the records \u2014 '
          + 'were you going to mention that?\u201d' };
  }

  // they find something you did not mention
  if (lead.spotted.length && !lead.raised && rng() < 0.74) {
    lead.raised = true;
    const ids = lead.spotted.slice(0, 2);
    const hit = ids.reduce((a, id) => a + FAULT_BY_ID[id].hit, 0);
    lead.ceiling = round(lead.ceiling * (1 - hit * 1.25), 25);
    S.rep = clamp(S.rep - 0.45 * K.value(S, 'rep'), 0, 100);
    return { outcome: 'found', faults: ids, ceiling: lead.ceiling,
      said: `\u201cYou did not mention the ${FAULT_BY_ID[ids[0]].name.toLowerCase()}.\u201d` };
  }

  const promised = 1 - (lead.givenAway || 0);
  if (price <= lead.ceiling * promised) {
    sell(S, lead, car, price);
    return { outcome: 'sold', price, profit: lead.lastProfit };
  }

  const over = (price - lead.ceiling) / Math.max(1, lead.ceiling);
  const walk = clamp(over * 2.6 + (lead.rounds - 1) * 0.12
    - lead.type.patience * 0.045, 0.03, 0.95) * K.value(S, 'close');
  if (rng() < walk) {
    lead.done = true; lead.state = 'walked';
    return { outcome: 'walked', said: '\u201cI will leave it, thanks.\u201d' };
  }
  const offer = round(Math.min(lead.ceiling, lead.offer + (price - lead.offer) * (0.3 + rng() * 0.3)), 25);
  lead.offer = offer;
  return { outcome: 'haggle', offer, said: `\u201c${money(offer)} is my limit.\u201d` };
}

/**
 * Saying it before they find it. It costs most of the car's value, because a
 * wound-back clock genuinely costs most of a car's value — but it is a sale
 * you keep rather than a refund and a name you do not.
 */
export function discloseClock(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || !car.clocked) return { ok: false };
  car.clockTold = true;
  car.clockKnown = true;
  for (const lead of S.leads.filter(l => l.carId === carId && !l.done)) {
    lead.spotsClock = false;
    lead.ceiling = round(lead.ceiling * CLOCKED_PENALTY, 25);
  }
  S.rep = clamp(S.rep + 0.5 * K.value(S, 'rep'), 0, 100);
  note(S, `Put the mileage discrepancy on the ${carName(car)}'s advert.`, 'good');
  return { ok: true, worth: Math.round(retail(S, car)) };
}

export function disclose(S, lead, faultId) {
  const car = S.stock.find(c => c.id === lead.carId);
  if (!car.knownFaults.includes(faultId)) car.knownFaults.push(faultId);
  if (!car.disclosed.includes(faultId)) car.disclosed.push(faultId);
  lead.spotted = lead.spotted.filter(id => id !== faultId);
  const hit = FAULT_BY_ID[faultId].hit;
  lead.ceiling = round(lead.ceiling * (1 - hit * 0.60), 25);
  S.rep = clamp(S.rep + 0.14 * K.value(S, 'rep'), 0, 100);
  return { ceiling: lead.ceiling };
}

function sell(S, lead, car, price) {
  const bought = car.bought.price + (car.bought.delivery || 0);
  const recon = car.reconSpent || 0;
  const px = lead.px && lead.px.agreed ? lead.px : null;
  const taken = price - (px ? px.allowance : 0);
  const commission = lead.finance ? Math.round(price * FINANCE_COMMISSION) : 0;
  const profit = price - bought - recon + commission;
  S.cash += taken + commission;
  if (px) {
    px.car.bought = { price: px.allowance, delivery: 0, at: C.stamp(S.clock) };
    px.car.arrived = C.stamp(S.clock);
    S.stock.push(px.car);
    S.stats.px++; S.stats.bought++;
    note(S, `Took the ${carName(px.car)} in part-exchange at ${money(px.allowance)}.`, 'buy');
  }
  if (commission) { S.stats.finance++; note(S, `Finance commission ${money(commission)}.`, 'good'); }

  S.stock = S.stock.filter(c => c.id !== car.id);
  S.stats.sold++;
  S.stats.grossProfit += profit;
  S.best.profit = Math.max(S.best.profit, profit);
  lead.done = true; lead.state = 'sold'; lead.lastProfit = profit;

  const hidden = car.faults.filter(f => !car.disclosed.includes(f));
  // A scuffed bumper nobody mentioned is not what brings somebody back three
  // weeks later; a slipping clutch is. Only what actually matters becomes a
  // debt, or every honest dealer who missed a stone chip gets punished as if
  // they had hidden a head gasket.
  let weight = hidden.reduce((a, id) => a + FAULT_BY_ID[id].hit, 0);
  // Selling a wound-back car without saying so is not a missed fault. It is
  // the one thing in here that can end the business, and it is weighted to
  // say so: they will be back, and they will not be reasonable about it.
  if (car.clocked && !car.clockTold) {
    weight += 0.9;
    S.pendingFraud = true;
  }
  const MATERIAL = 0.035;
  if (weight < MATERIAL) {
    S.stats.honest++;
    S.rep = clamp(S.rep + 0.34 * K.value(S, 'rep'), 0, 100);
  } else {
    // what you did not say is a debt, and it may well come due
    S.pending = S.pending || [];
    S.pending.push({ at: C.stamp(S.clock) + (36 + roll(S) * 400), price, weight, who: lead.who,
                     car: carTitle(car), n: hidden.length,
                     fraud: !!(car.clocked && !car.clockTold) });
  }
  note(S, `Sold the ${carName(car)} for ${money(price)} \u2014 ` +
          `${profit >= 0 ? 'made' : 'lost'} ${money(Math.abs(profit))}.`,
       profit >= 0 ? 'sell' : 'bad');
  firstStep(S, 'sell');
  bumpTask(S, 'sell');
  if (lead.rounds > 1) bumpTask(S, 'negotiate');
  checkBadges(S);
  return profit;
}

/* ========================================================================
   The clock, and everything that happens while it runs
   ======================================================================== */

/**
 * Move time forward. This is the only way time passes, so everything that is
 * owed to the player — enquiries, deliveries, repairs finishing, bills, the
 * market drifting, a buyer coming back about a clutch — happens in here.
 */
export function tick(S, hours) {
  if (S.over || hours <= 0) return { events: [] };
  const events = [];
  let left = hours;

  while (left > 0.001) {
    const step = Math.min(left, 1);
    const openBefore = C.isOpen(S.clock);
    const crossed = C.advance(S.clock, step);
    left -= step;

    // --- you, wearing out, unless you are not there at all
    if (openBefore && !(S.restUntil && C.stamp(S.clock) < S.restUntil)) {
      S.stress = clamp(S.stress + C.STRESS_PER_HOUR * step, 0, 100);
      S.energy = clamp(S.energy - C.ENERGY_PER_HOUR * step, 0, 100);
      S.stats.hoursWorked += step;
    }
    for (let n = 0; n < crossed.nights; n++) {
      S.stress = clamp(S.stress - C.recoveryFor(S.clock), 0, 100);
      S.energy = clamp(S.energy + C.energyFor(S.clock), 0, 100);
    }

    // --- people coming to look, but only while the gate is open
    const shut = S.restUntil && C.stamp(S.clock) < S.restUntil;
    if (openBefore && !shut) {
      const rate = enquiryRate(S) * step;
      const rng = rngOf(S);
      if (rng() < rate) {
        const forSale = S.stock.filter(c => c.ask && !c.repairing);
        if (forSale.length) {
          const car = forSale[Math.floor(rng() * forSale.length)];
          const ask = car.ask, fair = retail(S, car);
          const priced = clamp(1 - (ask / fair - 1) * 9, 0.05, 1.6);
          if (rng() < priced) {
            const lead = makeLead(S, car, rng);
            S.leads.unshift(lead);
            events.push({ kind: 'lead', lead, car });
          }
        }
      }
    }

    const now = C.stamp(S.clock);

    // --- cars arriving
    for (const item of S.incoming.filter(i => !i.here && i.arriveAt <= now)) {
      item.here = true;
      events.push({ kind: 'arrived', item });
      note(S, `The ${carName(item.car)} has arrived from ${item.from.name}.`, 'buy');
    }

    // --- cars out of the bay
    for (const car of S.stock.filter(c => c.repairing && c.repairing.doneAt <= now)) {
      const ids = car.repairing.ids;
      car.faults = car.faults.filter(f => !ids.includes(f));
      car.knownFaults = car.knownFaults.filter(f => !ids.includes(f));
      car.disclosed = car.disclosed.filter(f => !ids.includes(f));
      car.repairing = null;
      events.push({ kind: 'fixed', car, ids });
      note(S, `${carName(car)} out of the bay.`, 'good');
    }

    // --- somebody ringing back about a car you sold
    S.pending = (S.pending || []).filter(p => {
      if (p.at > now) return true;
      const rng = rngOf(S);
      const chance = p.fraud ? 0.92 : clamp(0.30 + p.weight * 0.9 - S.rep / 400, 0.05, 0.9);
      if (rng() < chance) {
        // a mileage claim is unwinding the whole sale, not knocking a bit off
        const refund = p.fraud
          ? Math.round(p.price * (0.95 + rng() * 0.15))
          : Math.round(p.price * (0.35 + rng() * 0.35));
        S.cash -= refund;
        S.stats.comebacks++;
        S.stats.refunded = (S.stats.refunded || 0) + refund;
        S.rep = clamp(S.rep - (p.fraud ? 26 : 2.4 + 1.4 * p.n) * K.value(S, 'rep'), 0, 100);
        note(S, p.fraud
          ? `${p.who} has had the ${p.car} checked. The mileage was wound back and they want `
            + `the lot back \u2014 ${money(refund)}, and your name is round the trade by teatime.`
          : `${p.who} is back about the ${p.car}. ${money(refund)} back and your name with it.`, 'bad');
        events.push({ kind: 'comeback', refund, who: p.who, car: p.car, fraud: p.fraud });
      }
      return false;
    });

    // --- the day turning over
    if (crossed.days) {
      const rng = rngOf(S);

      /*
       * Burning out costs days, not just sharpness.
       *
       * With only a judgement penalty, running the gate from six in the
       * morning to eleven at night was the best strategy in the game: a
       * seventeen-hour day bought enough extra volume to pay for every bad
       * decision it caused. That is not true of anybody who has actually done
       * it. Weeks at full stress and you cannot face the place, and a day the
       * gate does not open is a day nothing is sold.
       */
      if (S.stress > 88) S.burnDays = (S.burnDays || 0) + 1; else S.burnDays = 0;
      if (S.burnDays >= 5 && !S.restUntil && rng() < 0.22) {
        const days = 2 + Math.floor(rng() * 3);
        S.restUntil = now + days * 24;
        S.stress = clamp(S.stress - 34, 0, 100);
        S.burnDays = 0;
        S.stats.restDays = (S.stats.restDays || 0) + days;
        note(S, `You cannot face it. The gate stays shut for ${days} days.`, 'bad');
        events.push({ kind: 'burnout', days });
      }
      if (S.restUntil && now >= S.restUntil) S.restUntil = null;
      stepMarket(S.market, rng, Math.round(now / 24), S.clock.month);
      S.news = S.market.news || S.news;
      // interest on the floorplan, daily, because that is how a floorplan works
      if (S.debt > 0) {
        const daily = K.value(S, 'fin') / 365;
        const interest = Math.round(S.debt * daily);
        S.debt += interest;
        S.stats.interest += interest;
      }
      // rent from anything you own
      for (const p of S.property) S.cash += Math.round(p.rent / 30);
      // leads go cold
      S.leads = S.leads.filter(l => !l.done && now - l.at < 72);
      refreshCarBay(S);
      const ch = storyCheck(S);
      if (ch) events.push(ch);
    }

    // --- the month turning over
    if (crossed.months) {
      const bills = monthlyBills(S);
      S.cash -= bills;
      S.stats.overheads += bills;
      note(S, `Bills for the month: ${money(bills)}.`, bills > S.cash ? 'bad' : '');
      settleTasks(S);
      rollTasks(S);
      events.push({ kind: 'month', bills });
      if (S.empire) {
        const report = E.monthEnd(S, rngOf(S), groupHelp);
        if (report) events.push({ kind: 'report', report });
        const ch = storyCheck(S);
        if (ch) events.push(ch);
        if (!S.empire.finished && E.monthIndex(S) >= S.empire.due)
          events.push(E.chapterLate(S, rngOf(S), groupHelp));
      }
    }

    if (S.cash < -2000 && netWorth(S) < 0) {
      S.over = true;
      note(S, 'There is no money left and nothing left to sell. That is that.', 'bad');
      events.push({ kind: 'over' });
      break;
    }
  }
  return { events };
}

/** Straight to opening time tomorrow, or to the next hour that matters. */
export function skipTo(S, what) {
  if (what === 'open') return tick(S, Math.max(0.25, C.untilOpen(S.clock)));
  if (what === 'close') return tick(S, Math.max(0.25, C.untilClose(S.clock)));
  if (typeof what === 'number') return tick(S, what);
  return tick(S, 1);
}

/** Your working day. Longer brings more people and wears you out faster. */
export function setHours(S, open, close) {
  S.clock.open = clamp(Math.round(open), 0, 22);
  S.clock.close = clamp(Math.round(close), S.clock.open + 2, 24);
  return { hours: C.hoursOpen(S.clock) };
}

/* ========================================================================
   Money, growth, and the rest of the business
   ======================================================================== */

export const borrowRoom = S =>
  Math.max(0, Math.round(netWorth(S) * (1.6 + (S.skills.fin || 0) * 0.06) - S.debt));

export function borrow(S, amount) {
  const room = borrowRoom(S);
  const take = Math.min(Math.max(0, Math.round(amount)), room);
  if (!take) return { ok: false, reason: 'room' };
  S.cash += take; S.debt += take; S.stats.borrowed += take;
  note(S, `Drew ${money(take)} on the floorplan.`);
  return { ok: true, take };
}

export function repay(S, amount) {
  const pay = Math.min(Math.max(0, Math.round(amount)), S.debt, S.cash);
  if (!pay) return { ok: false };
  S.cash -= pay; S.debt -= pay;
  note(S, `Paid ${money(pay)} off the floorplan.`);
  checkBadges(S);
  return { ok: true, pay };
}

export function movePitch(S, index) {
  const want = PITCHES[index];
  if (!want || index <= S.pitch) return { ok: false };
  if (index >= 2 && !K.can(S, 'secondLot') && index > S.pitch + 1)
    return { ok: false, reason: 'locked', need: K.gateNote('secondLot') };
  if (S.cash < want.cost) return { ok: false, reason: 'cash' };
  S.cash -= want.cost;
  S.pitch = index;
  note(S, `Moved to ${want.name}. ${want.slots} spaces, ${money(want.rent)} a month.`, 'good');
  checkBadges(S);
  return { ok: true };
}

export function hire(S, id) {
  if (!K.can(S, 'staff')) return { ok: false, reason: 'locked', need: K.gateNote('staff') };
  const s = STAFF_BY_ID[id];
  if (!s || S.staff[id]) return { ok: false };
  S.staff[id] = true;
  note(S, `${s.name} starts Monday \u2014 ${money(s.wage)} a month.`, 'good');
  checkBadges(S);
  return { ok: true };
}

export function letGo(S, id) {
  if (!S.staff[id]) return { ok: false };
  delete S.staff[id];
  note(S, `Let the ${STAFF_BY_ID[id].name.toLowerCase()} go.`);
  return { ok: true };
}

export function buyKit(S, id) {
  if (!K.can(S, 'proshop')) return { ok: false, reason: 'locked', need: K.gateNote('proshop') };
  const item = PROSHOP.find(p => p.id === id);
  if (!item || S.owns[id]) return { ok: false };
  if (S.cash < item.cost) return { ok: false, reason: 'cash' };
  S.cash -= item.cost;
  S.owns[id] = true;
  note(S, `Bought a ${item.name.toLowerCase()} \u2014 ${money(item.cost)}.`);
  return { ok: true };
}

/** Buying a skill level. This is the main thing money is for, after cars. */
export function train(S, id) {
  const skill = K.SKILL_BY_ID[id];
  const level = S.skills[id] || 0;
  if (!skill || level >= K.MAX_LEVEL) return { ok: false, reason: 'max' };
  const cost = K.levelCost(skill, level);
  if (S.cash < cost) return { ok: false, reason: 'cash', cost };
  S.cash -= cost;
  S.skills[id] = level + 1;
  firstStep(S, 'train');
  const opened = skill.unlocks && skill.unlocks[level + 1];
  note(S, `${skill.name} to ${level + 1} \u2014 ${money(cost)}. ${skill.show(skill.at(level + 1))}.` +
          (opened ? ` Opens ${opened}.` : ''), 'good');
  checkBadges(S);
  return { ok: true, cost, level: level + 1, opened };
}

/* --------------------------------------------------------- property */

export const PROPERTY = [
  { id: 'lockup',  name: 'Lock-up garage',  kind: 'Storage',    sqm: 18,  price: 22000,  yield: 0.071 },
  { id: 'flat',    name: 'One-bed flat',    kind: 'Residential', sqm: 46, price: 94000,  yield: 0.058 },
  { id: 'unit',    name: 'Light industrial unit', kind: 'Commercial', sqm: 140, price: 168000, yield: 0.082 },
  { id: 'terrace', name: 'Terraced house',  kind: 'Residential', sqm: 92, price: 196000, yield: 0.054 },
  { id: 'retail',  name: 'Retail unit',     kind: 'Commercial', sqm: 80,  price: 318000, yield: 0.076 },
  { id: 'block',   name: 'Four-flat block', kind: 'Residential', sqm: 190, price: 462000, yield: 0.063 }
];

export function propertyList(S) {
  const mult = K.value(S, 'prop');
  return PROPERTY.map(p => ({
    ...p,
    rent: Math.round(p.price * p.yield * mult / 12),
    upkeep: Math.round(p.price * 0.011 / 12),
    owned: S.property.some(x => x.id === p.id)
  }));
}

export function buyProperty(S, id, withLoan = false) {
  if (!K.can(S, 'property')) return { ok: false, reason: 'locked', need: K.gateNote('property') };
  if (withLoan && !K.can(S, 'mortgage')) return { ok: false, reason: 'locked', need: K.gateNote('mortgage') };
  const p = propertyList(S).find(x => x.id === id);
  if (!p || p.owned) return { ok: false };
  const down = withLoan ? Math.round(p.price * 0.3) : p.price;
  if (S.cash < down) return { ok: false, reason: 'cash', need: down };
  S.cash -= down;
  S.property.push({
    id: p.id, name: p.name, value: p.price, rent: p.rent, upkeep: p.upkeep,
    loan: withLoan ? p.price - down : 0
  });
  note(S, `Bought the ${p.name.toLowerCase()} \u2014 ${money(down)} down, ${money(p.rent)} a month in.`, 'good');
  checkBadges(S);
  return { ok: true };
}

/* ========================================================================
   What the month asks of you
   ======================================================================== */

const TASK_POOL = [
  { id: 'sell',      verb: 'Sell',  what: n => `Sell ${n} cars this month`,       base: 2, cash: 2200, rep: 4 },
  { id: 'buy',       verb: 'Buy',   what: n => `Buy ${n} cars this month`,        base: 3, cash: 1600, rep: 3 },
  { id: 'negotiate', verb: 'Win',   what: n => `Close ${n} deals after haggling`, base: 3, cash: 2500, rep: 5 },
  { id: 'honest',    verb: 'Tell',  what: n => `Sell ${n} cars with nothing hidden`, base: 2, cash: 2800, rep: 7 },
  { id: 'photo',     verb: 'Shoot', what: n => `Photograph ${n} cars`,            base: 3, cash: 900,  rep: 2 }
];

export function rollTasks(S) {
  const rng = rngOf(S);
  const scale = 1 + Math.floor(S.stats.sold / 25);
  const pool = [...TASK_POOL].sort(() => rng() - 0.5).slice(0, 3);
  S.tasks = pool.map(t => ({
    id: t.id, text: t.what(t.base * scale), need: t.base * scale, done: 0,
    cash: Math.round(t.cash * scale), rep: t.rep, paid: false
  }));
  S.taskMonth = S.clock.month;
}

export function bumpTask(S, id, n = 1) {
  if (!S.tasks) return;
  for (const t of S.tasks) if (t.id === id) t.done += n;
}

function settleTasks(S) {
  if (!S.tasks) return;
  for (const t of S.tasks) {
    if (t.paid || t.done < t.need) continue;
    t.paid = true;
    S.cash += t.cash;
    S.rep = clamp(S.rep + t.rep * K.value(S, 'rep'), 0, 100);
    note(S, `${t.text} \u2014 done. ${money(t.cash)} and ${t.rep} reputation.`, 'good');
  }
}

/* ========================================================================
   The first hour
   ======================================================================== */

/**
 * A short list that walks a new player through one whole turn of the trade,
 * because the loop here is long — find, value, check, haggle, fetch, inspect,
 * prepare, price, sell — and a player who only gets half way round it never
 * sees the point of any of it. Each step says where to go, and pays.
 */
export const FIRST_STEPS = [
  { id: 'look',     text: 'Open CarBay and look at a car',  tab: 'browser',  cash: 200, rep: 0.3 },
  { id: 'research', text: 'Work out what one is worth',     tab: 'browser',  cash: 300, rep: 0.3 },
  { id: 'haggle',   text: 'Agree a price under the advert', tab: 'browser',  cash: 400, rep: 0.3 },
  { id: 'buy',      text: 'Buy your first car',             tab: 'browser',  cash: 500, rep: 0.6 },
  { id: 'take',     text: 'Take delivery of it',            tab: 'vehicles', cash: 300, rep: 0.3 },
  { id: 'ready',    text: 'Get it ready: inspect or valet', tab: 'vehicles', cash: 300, rep: 0.3 },
  { id: 'list',     text: 'Put it up for sale',             tab: 'vehicles', cash: 400, rep: 0.6 },
  { id: 'sell',     text: 'Sell it',                        tab: 'phone',    cash: 900, rep: 1.2 },
  { id: 'train',    text: 'Buy a level of a skill',         tab: 'skills',   cash: 600, rep: 0.3 }
];

/** Tick one off. Harmless to call twice. */
export function firstStep(S, id) {
  S.steps = S.steps || [];
  if (S.steps.includes(id)) return null;
  const step = FIRST_STEPS.find(x => x.id === id);
  if (!step) return null;
  S.steps.push(id);
  S.cash += step.cash;
  S.rep = clamp(S.rep + step.rep, 0, 100);
  note(S, `${step.text} \u2014 done. ${money(step.cash)}.`, 'good');
  return step;
}

export const firstStepsLeft = S =>
  FIRST_STEPS.filter(x => !(S.steps || []).includes(x.id));

/* ========================================================================
   Twenty-four things to go after
   ======================================================================== */

export const BADGES = [
  { id: 'first',   name: 'First one gone',   want: 'Sell a car',                   cash: 400,  test: S => S.stats.sold >= 1 },
  { id: 'ten',     name: 'Ten up',           want: 'Sell ten cars',                cash: 1400, test: S => S.stats.sold >= 10 },
  { id: 'fifty',   name: 'Half a hundred',   want: 'Sell fifty cars',              cash: 6000, test: S => S.stats.sold >= 50 },
  { id: 'grand',   name: 'A grand a car',    want: 'Make £1,000 on one sale',      cash: 700,  test: S => S.best.profit >= 1000 },
  { id: 'twoK',    name: 'Proper money',     want: 'Make £2,500 on one sale',      cash: 1800, test: S => S.best.profit >= 2500 },
  { id: 'fiveK',   name: 'The one you tell', want: 'Make £5,000 on one sale',      cash: 4000, test: S => S.best.profit >= 5000 },
  { id: 'clean10', name: 'Nothing hidden',   want: 'Ten sales, every fault told',  cash: 1600, test: S => S.stats.honest >= 10 },
  { id: 'clean30', name: 'Word gets round',  want: 'Thirty straight sales',        cash: 5000, test: S => S.stats.honest >= 30 },
  { id: 'rep70',   name: 'Well thought of',  want: 'Reach 70 reputation',          cash: 1400, test: S => S.rep >= 70 },
  { id: 'rep85',   name: 'The name to have', want: 'Reach 85 reputation',          cash: 3600, test: S => S.rep >= 85 },
  { id: 'noCome',  name: 'No comebacks',     want: 'Twenty sales, none returned',  cash: 2400, test: S => S.stats.sold >= 20 && !S.stats.comebacks },
  { id: 'spanner', name: 'Spanner work',     want: 'Twenty through the workshop',  cash: 1200, test: S => S.stats.repairs >= 20 },
  { id: 'eye',     name: 'Good eye',         want: 'Buy ten under the guide',      cash: 1500, test: S => S.stats.bargains >= 10 },
  { id: 'steal',   name: 'A proper steal',   want: 'Buy one £2,000 under',         cash: 2000, test: S => S.best.bargain >= 2000 },
  { id: 'miles',   name: 'Done the miles',   want: 'Thirty collection trips',      cash: 1800, test: S => S.stats.trips >= 30 },
  { id: 'px',      name: 'Part-exchange',    want: 'Take a car in part-exchange',  cash: 500,  test: S => S.stats.px >= 1 },
  { id: 'px10',    name: 'Two-way trade',    want: 'Take ten in part-exchange',    cash: 2200, test: S => S.stats.px >= 10 },
  { id: 'fin',     name: 'On the drip',      want: 'Sell a car on finance',        cash: 500,  test: S => S.stats.finance >= 1 },
  { id: 'photos',  name: 'Shows well',       want: 'Photograph twenty cars',       cash: 1100, test: S => S.stats.photos >= 20 },
  { id: 'debtFree',name: 'Nothing owing',    want: 'Clear the floorplan',          cash: 1000, test: S => S.stats.borrowed > 0 && S.debt === 0 },
  { id: 'tenCar',  name: 'Ten on the pitch', want: 'Hold ten cars at once',        cash: 1800, test: S => S.stats.mostStock >= 10 },
  { id: 'staff3',  name: 'A team',           want: 'Three on the payroll',         cash: 1600, test: S => Object.keys(S.staff).length >= 3 },
  { id: 'landlord',name: 'Other income',     want: 'Own a property',               cash: 2000, test: S => S.property.length >= 1 },
  { id: 'hundred', name: 'Six figures',      want: 'Reach £100,000 net worth',     cash: 6000, test: S => netWorth(S) >= 100000 },
  // the group: the shelf has to keep going after the yard stops being the business
  { id: 'gate2',   name: 'A second gate',    want: 'Open a branch',                cash: 5000,  test: S => S.empire.branches.length >= 1 },
  { id: 'five',    name: 'Five towns',       want: 'Run five branches',            cash: 20000, test: S => S.empire.branches.length >= 5 },
  { id: 'fourteen',name: 'Every town',       want: 'A branch in all fourteen towns', cash: 250000, test: S => S.empire.branches.length >= 14 },
  { id: 'starMgr', name: 'Five stars',       want: 'A five-star manager',          cash: 15000, test: S => S.empire.branches.some(b => b.manager && b.manager.stars >= 5) },
  { id: 'badge1',  name: 'Over the door',    want: 'Sign a franchise',             cash: 40000, test: S => S.empire.branches.some(b => b.franchise) },
  { id: 'german',  name: 'The German brands', want: 'Sign Brecken or Arden',       cash: 150000, test: S => S.empire.branches.some(b => b.franchise === 'brecken' || b.franchise === 'arden') },
  { id: 'avanti',  name: 'Red cars',         want: 'Sign Avanti',                  cash: 400000, test: S => S.empire.branches.some(b => b.franchise === 'avanti') },
  { id: 'village', name: 'A motor village',  want: 'Build a motor village',        cash: 300000, test: S => S.empire.branches.some(b => b.format === 'village') },
  { id: 'hq',      name: 'Head office',      want: 'Every head-office team',       cash: 500000, test: S => E.HEAD_OFFICE.every(h => S.empire.hq[h.id]) },
  { id: 'million', name: 'Seven figures',    want: 'A group worth £1 million',     cash: 25000, test: S => groupValue(S) >= 1e6 },
  { id: 'tenM',    name: 'Eight figures',    want: 'A group worth £10 million',    cash: 200000, test: S => groupValue(S) >= 1e7 },
  { id: 'monthM',  name: 'A million a month', want: 'Make £1m in one month',       cash: 250000, test: S => S.empire.history.some(n => n >= 1e6) },
  { id: 'bell',    name: 'The bell',         want: 'Float the group',              cash: 0,     test: S => S.empire.floated },
  { id: 'crane',   name: 'Crane is yours',   want: 'Buy Crane Motor Group',        cash: 0,     test: S => S.empire.crane.bought },
  { id: 'hundredM',name: 'Nine figures',     want: 'A group worth £100 million',   cash: 2e6,   test: S => groupValue(S) >= 1e8 },
  { id: 'billion', name: 'A billion',        want: 'A group worth £1 billion',     cash: 0,     test: S => groupValue(S) >= 1e9 }
];

export function checkBadges(S) {
  const won = [];
  for (const b of BADGES) {
    if (S.badges.includes(b.id)) continue;
    let passed = false;
    try { passed = b.test(S); } catch { passed = false; }
    if (!passed) continue;
    S.badges.push(b.id);
    S.cash += b.cash;
    note(S, `${b.name} \u2014 ${b.want.toLowerCase()}. ${money(b.cash)}.`, 'good');
    won.push(b);
  }
  return won;
}

export { movers, carTitle, carName, specLine, FAULT_BY_ID, SEGMENTS, CITIES, PICKUP };

/* ------------------------------------------------- small helpers the UI asks for */

/** What one job on one car would cost here, with your workshop skill applied. */
export const repairCostOf = (S, car, faultId) =>
  Math.round(repairCost(car, faultId) * K.value(S, 'bench') * (S.staff.mechanic ? 0.88 : 1));

/** Paying someone to look over a car already on the pitch. */
export function inspectCar(S, carId) {
  const car = S.stock.find(c => c.id === carId);
  if (!car || car.inspected || S.cash < INSPECTION_FEE) return [];
  S.cash -= INSPECTION_FEE;
  car.reconSpent = (car.reconSpent || 0) + INSPECTION_FEE;
  const skill = Math.min(0.97, (K.value(S, 'diag') + 0.28) * C.sharpness(S)
    + (S.owns.scanner ? 0.12 : 0) + (S.staff.appraiser ? 0.14 : 0));
  const found = inspect(car, rngOf(S), skill);
  car.inspected = true;
  firstStep(S, 'ready');
  tick(S, 1);
  note(S, found.length
    ? `Inspection on the ${carName(car)} turned up ${found.length} more.`
    : `Inspection on the ${carName(car)} found nothing else.`,
    found.length ? '' : 'good');
  return found;
}
