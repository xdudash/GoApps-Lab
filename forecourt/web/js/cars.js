// Making a car that could have come off a real forecourt.
//
// The generator is deliberately correlated: an old car with high miles and no
// history is likely to have something expensive wrong, and a cherished
// low-mileage one usually does not. Random faults sprinkled on at random would
// make inspection pointless, because there would be nothing to reason about.

import { MODELS, MARQUES, SEGMENTS, FAULTS, TRIMS, COLOURS } from './data.js';
import { gauss, weighted, clamp, round } from './rng.js';
import { expectedMiles } from './valuation.js';
import { fitKit } from './kit.js';

let nextId = 1;
export const resetIds = () => { nextId = 1; };

/**
 * How many faults this car should have on average, given how hard a life it
 * has had. This is a count, not a probability — the draw below hands it out
 * across the fault list in proportion to how common each kind is, so the
 * average comes out where this says and a cherished car stays clean.
 */
function faultLoad(age, miles, reliability) {
  const wear = age / 11 + miles / 190000;
  return clamp(wear * 2.0 * (1.45 - reliability), 0.08, 3.4);
}

/** Which faults can appear on this car at all. */
function eligible(seg) {
  const isEv = seg === 'ev';
  return FAULTS.filter(f => (isEv ? !f.noEv : !f.ev));
}

/**
 * One car.
 * @param opts.minPrice/maxPrice — keep the list value roughly in a band
 * @param opts.segment — force a segment
 * @param opts.age — force an age in years
 */
export function makeCar(rng, today, opts = {}) {
  let pool = MODELS;
  if (opts.segment) pool = pool.filter(m => m.seg === opts.segment);
  if (opts.maxList) pool = pool.filter(m => m.list <= opts.maxList);
  if (opts.minList) pool = pool.filter(m => m.list >= opts.minList);
  if (!pool.length) pool = MODELS;

  if (opts.older) {
    const cheap = pool.filter(m => m.list <= 26000);
    if (cheap.length) pool = cheap;
  }
  const model = pool[Math.floor(rng() * pool.length)];
  const marque = MARQUES[model.m];

  const oldest = Math.max(model.from, today.year - 18);
  const newest = Math.min(model.to, today.year - 1);
  let year = opts.age != null
    ? clamp(today.year - opts.age, oldest, newest)
    : Math.round(oldest + (newest - oldest) * Math.pow(rng(), 0.72));
  year = clamp(year, oldest, Math.max(oldest, newest));

  const age = Math.max(0.5, today.year - year + today.monthFraction);
  const spread = 0.30 + 0.22 * rng();
  // What it has actually covered. The clock may say something else.
  const trueMiles = Math.max(1200, round(expectedMiles(age) * (1 + gauss(rng) * spread), 100));

  // About one car in sixteen has been wound back, and always by enough to
  // matter: a car showing 60,000 that has done 140,000 looks like a bargain
  // and drives like a liability. Catching it is what the paperwork is for.
  const clocked = age > 4 && trueMiles > 60000 && rng() < 0.065;
  const miles = clocked
    ? round(trueMiles * (0.42 + rng() * 0.26), 100)
    : trueMiles;

  const trim = weighted(rng, TRIMS);
  const colour = weighted(rng, COLOURS);
  const owners = clamp(1 + Math.floor(Math.pow(rng(), 0.6) * (1 + age / 2.6)), 1, 9);
  const history = (() => {
    // a wound-back car never has a tidy book: the stamps would give it away
    if (clocked) return rng() < 0.7 ? 'none' : 'partial';
    const r = rng() + (age > 9 ? 0.22 : 0) + (trueMiles > expectedMiles(age) * 1.3 ? 0.14 : 0);
    return r < 0.42 ? 'full' : r < 0.80 ? 'partial' : 'none';
  })();
  const recorded = rng() < clamp(0.035 + age * 0.006, 0.02, 0.12);

  // Faults come from what the car has really done, not from what the clock
  // says. That is the tell: a clocked car is in worse shape than its mileage
  // can account for, and a dealer who looks properly will notice.
  const want = faultLoad(age, trueMiles, marque.reliability)
    * (history === 'none' ? 1.35 : history === 'partial' ? 1.1 : 0.85)
    * (recorded ? 1.25 : 1);
  const pool2 = eligible(model.seg);
  const bias = f => f.severity === 'cosmetic' ? 1.9
                  : f.severity === 'wear' ? 1.5
                  : f.severity === 'mechanical' ? 0.75
                  : 0.38;                                    // serious
  const total = pool2.reduce((a, f) => a + bias(f), 0);
  const faults = [];
  for (const f of pool2) {
    if (rng() < clamp(want * bias(f) / total, 0, 0.75)) faults.push(f.id);
  }
  // Nobody buys a car with nine things wrong with it; past six the cheapest
  // ones are assumed to have been sorted at some point in its life.
  if (faults.length > 5) {
    faults.sort((a, b) => FAULTS.find(x => x.id === b).hit - FAULTS.find(x => x.id === a).hit);
    faults.length = 5;
  }

  return {
    id: nextId++,
    model, year, miles, trueMiles, clocked, trim, colour, owners, history, recorded,
    faults,                 // everything actually wrong with it
    knownFaults: [],        // what the dealer has found out
    disclosed: [],          // what the dealer has told buyers — not the same thing
    inspected: false,
    // what is actually fitted to this one, which is most of why two of the same
    // model on the same pitch are not the same car
    kit: fitKit(rng, year, trim.mult, model.list),
    photos: 0,                 // how many you have taken of it
    checked: false,            // whether the register has been run
    reg: plate(rng, year),
    bought: null,           // { price, day, channel }
    ask: null,
    listedOn: null,
    repairing: null,
    valeted: false
  };
}

/** A plate that reads as a plate without being any country's real scheme. */
function plate(rng, year) {
  const L = 'ABCDEFGHJKLMNPRSTVWXYZ';
  const l = () => L[Math.floor(rng() * L.length)];
  return `${l()}${l()}${String(year).slice(2)} ${l()}${l()}${l()}`;
}

/** What a walk-round reveals, before anyone has paid for an inspection. */
export function obviousFaults(car, rng, eye = 0) {
  return car.faults.filter(id => {
    const f = FAULTS.find(x => x.id === id);
    return rng() > f.hidden * (1 - 0.45 * eye);
  });
}

/** A full inspection: everything except the odd thing that hides from anyone. */
export function inspect(car, rng, skill = 0.5) {
  const found = car.faults.filter(id => {
    const f = FAULTS.find(x => x.id === id);
    return rng() < clamp(0.80 + 0.19 * skill - f.hidden * 0.22, 0.6, 0.99);
  });
  car.knownFaults = [...new Set([...car.knownFaults, ...found])];
  car.inspected = true;
  return found;
}

export const carName = car => `${MARQUES[car.model.m].name} ${car.model.n}`;
export const carTitle = car => `${car.year} ${carName(car)} ${car.trim.name}`;
export const segmentName = car => SEGMENTS[car.model.seg].name;
