// What a car is worth, and what it costs to put right.
//
// Every number a player sees comes from here, and all of it is explainable in
// one line: age, miles, condition, history, badge, and what the market wants
// this month. A tycoon game that pulls prices out of a hat teaches nothing and
// cannot be played well, only played for a while.

import { SEGMENTS, MARQUES, FAULT_BY_ID } from './data.js';
import { clamp, round } from './rng.js';

/** Miles a car of this age would normally have done. */
export const expectedMiles = age => Math.round(age * 11500);

/** Value before condition, history or the market: just age and the badge. */
export function baseValue(car, today) {
  const model = car.model;
  const seg = SEGMENTS[model.seg];
  const marque = MARQUES[model.m];
  const age = Math.max(0, today.year - car.year + today.monthFraction);
  const rate = seg.dep * marque.dep;
  // Depreciation is steepest in the first years and flattens out; the floor is
  // what the car is worth as metal and parts.
  const floor = Math.max(450, model.list * 0.055);
  const v = model.list * Math.exp(-rate * age) * (1 - 0.06 * Math.min(1, age / 3));
  return Math.max(floor, v);
}

/** Over or under the miles for its age, with diminishing effect. */
export function mileageFactor(car, today) {
  const age = Math.max(0.5, today.year - car.year + today.monthFraction);
  const expected = expectedMiles(age);
  const diff = (car.miles - expected) / Math.max(20000, expected);
  // +/- 18% at the extremes, and a car with almost no miles is worth a premium
  return clamp(1 - 0.20 * Math.tanh(diff * 1.25), 0.78, 1.20);
}

/** Everything wrong with it that a buyer would price in. */
export function conditionFactor(faults) {
  let f = 1;
  for (const id of faults) f *= (1 - FAULT_BY_ID[id].hit);
  return f;
}

/** Paperwork: service history, owners, and whether it has been hit. */
export function historyFactor(car) {
  const history = { full: 1.055, partial: 1.0, none: 0.925 }[car.history];
  const owners = 1 - 0.016 * Math.max(0, car.owners - 2);
  const damage = car.recorded ? 0.84 : 1;
  return history * owners * damage;
}

/**
 * Retail: what a private buyer pays a dealer for it, ready to drive.
 * `demand` is the market index for its segment, around 1.
 */
export function retailValue(car, today, demand = 1) {
  const model = car.model;
  const marque = MARQUES[model.m];
  const v = baseValue(car, today)
    * mileageFactor(car, today)
    * conditionFactor(car.faults)
    * historyFactor(car)
    * car.trim.mult
    * car.colour.mult
    * (0.93 + 0.14 * marque.prestige)
    * demand;
  return round(v, 25);
}

/**
 * Trade: what another dealer or a trader pays. The gap between this and
 * retail is the entire business — and it is wider on cars nobody wants.
 */
export function tradeValue(car, today, demand = 1) {
  const retail = retailValue(car, today, demand);
  const seg = SEGMENTS[car.model.seg];
  const wanted = clamp(seg.demand * demand, 0.4, 1.6);
  // a quick, wanted car gives up less; a slow one is bought cheap or not at all
  const spread = clamp(0.835 - 0.085 / wanted, 0.68, 0.80);
  return round(retail * spread, 25);
}

/** What one fault costs to put right on this particular car. */
/**
 * What a job costs a dealer.
 *
 * A fault's `cost` is the retail quote a member of the public would be given.
 * A dealer does not pay that: parts come at trade, labour is an hour of
 * somebody who is already on the premises, and nobody is paying a main agent
 * to diagnose it. That discount is the whole reason buying a car with a
 * slipping clutch is a trade and not a mistake — the public knock three
 * figures off for it and the dealer puts it right for less than that.
 *
 * Keeping this honest matters: if a repair ever costs more than the fault
 * suppresses, the workshop, the bays, the mechanic and the Workshop skill all
 * become decorations, and the only winning move is to sell everything dirty.
 */
export const TRADE_DISCOUNT_ON_WORK = 0.36;

export function repairCost(car, faultId) {
  const fault = FAULT_BY_ID[faultId];
  const seg = SEGMENTS[car.model.seg];
  const marque = MARQUES[car.model.m];
  const parts = fault.cost * 0.62 * marque.parts;
  const labour = fault.cost * 0.38 * seg.labour;
  return round((parts + labour) * TRADE_DISCOUNT_ON_WORK, 10);
}

export const repairDays = faultId => FAULT_BY_ID[faultId].days;

/** The whole bill if every known fault is put right. */
export const repairBill = (car, ids) =>
  (ids || car.knownFaults).reduce((a, id) => a + repairCost(car, id), 0);

/**
 * What the player is told a car is worth before they own it.
 *
 * `skill` 0..1 is the appraiser: at 0 the estimate is a wide guess, at 1 it is
 * within a couple of percent. The noise is the game — a perfect valuation
 * would turn every auction into arithmetic.
 */
export function appraise(value, skill, gaussDraw) {
  const spread = 0.17 * (1 - 0.82 * skill);
  const est = value * (1 + gaussDraw * spread);
  return { low: round(est * (1 - spread), 25), mid: round(est, 25), high: round(est * (1 + spread), 25) };
}

/** A short line explaining where a valuation came from, for the car page. */
export function explain(car, today, demand = 1) {
  const age = today.year - car.year;
  const expected = expectedMiles(Math.max(0.5, age));
  const milesWord = car.miles > expected * 1.15 ? 'high for the year'
                  : car.miles < expected * 0.75 ? 'low for the year' : 'about right';
  return [
    { k: 'Age', v: `${age} year${age === 1 ? '' : 's'}` },
    { k: 'Mileage', v: `${car.miles.toLocaleString()} — ${milesWord}` },
    { k: 'History', v: { full: 'Full service history', partial: 'Partial history', none: 'No history' }[car.history] },
    { k: 'Owners', v: `${car.owners}` },
    ...(car.recorded ? [{ k: 'Warning', v: 'Recorded as damaged' }] : [])
  ];
}
