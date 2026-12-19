/* What a car can prove about itself.

   Every used car arrives with a wallet of paper, and the paper is the game.
   An advert says "full service history"; the stamps say whether it is true,
   who did the work, and what they warned about last time. A gap in the record
   is worth more than any description.

   None of this is decoration. It drives three things the rest of the game
   leans on:

     - advisories foreshadow the faults the car actually has, so a player who
       reads them knows roughly what the inspection will find before paying
       for one;
     - the recorded mileages expose a clocked car, which is the one trap in
       here that can genuinely ruin a month;
     - the stamps are the evidence a buyer's objection can be answered with,
       so the paper you bothered to check pays for itself at the point of sale.
*/

import { FAULTS, FAULT_BY_ID, MARQUES } from './data.js';
import { clamp, round } from './rng.js';

const TOWNS = ['Ardwick', 'Ellsby', 'Marden', 'Holtwick', 'Verne', 'Stramore',
  'Osterley', 'Kirby Sands', 'Dunfel', 'Brackenhead', 'Carnow', 'Thrale'];
const INITIALS = ['J.', 'M.', 'A.', 'R.', 'S.', 'P.', 'T.', 'L.', 'K.', 'D.', 'E.', 'N.'];
const SURNAMES = ['Whitlock', 'Beattie', 'Ferris', 'Okafor', 'Mahoney', 'Sandhu', 'Pryce',
  'Lindgren', 'Calloway', 'Burchell', 'Novotny', 'Ahmed', 'Rask', 'Tiernan', 'Vance'];

const GARAGES = ['Hadley Motors', 'Quayside Garage', 'K. Rowan & Son', 'Brightway Autocentre',
  'The Old Mill Garage', 'Fenn Brothers', 'Station Road Motors', 'Alderman Service',
  'Crosby Tyre & Exhaust', 'Marchbank Autos'];
const MAIN_DEALER = m => `${m} main dealer`;

const WORK = {
  service: ['Oil and filter', 'Full service', 'Interim service', 'Oil, filters, plugs'],
  major:   ['Cambelt and water pump', 'Clutch replaced', 'Timing chain', 'Gearbox rebuild',
            'Head gasket', 'Turbo replaced'],
  repair:  ['Front discs and pads', 'Rear brakes', 'Suspension arm', 'Alternator',
            'Exhaust section', 'Battery and alternator belt', 'Wheel bearing']
};

/** Advisories read like a tester wrote them, and point at what is coming. */
const ADVISORY_FOR = {
  tyres:    ['Nearside front tyre close to the legal limit',
             'Offside rear tyre worn on the inner edge'],
  brakes:   ['Front brake discs worn, pitted or scored',
             'Rear brake pads wearing thin'],
  suspension: ['Offside front shock absorber has slight misting of fluid',
               'Nearside lower suspension arm has slight play'],
  exhaust:  ['Exhaust has a minor leak of exhaust gases',
             'Exhaust mounting deteriorated but not insecure'],
  rust:     ['Underbody corrosion, not excessive',
             'Sill has surface corrosion within tolerance'],
  paint:    [], dent: [], scuffs: [],
  clutch:   ['Clutch pedal travel longer than expected (advisory only)'],
  aircon:   [], interior: [], battery: ['Battery securing bracket loose'],
  electrics: ['Nearside headlamp aim slightly high', 'Number plate lamp inoperative'],
  cambelt:  ['Cambelt interval due by date, not inspected'],
  dpf:      ['Smoke from exhaust slightly in excess of normal'],
  gearbox:  [], turbo:  [], gasket: [], flywheel: [], charger: [], kerb: [],
  service:  [], panel: ['Front wing has evidence of previous repair']
};
const GENERIC = ['Windscreen wiper blade deteriorated',
  'Slight play in nearside front wheel bearing',
  'Headlamp lens misted', 'Spare tyre pressure low',
  'Oil leak, not excessive'];

const oneOf = (rng, list) => list[Math.floor(rng() * list.length)];

/**
 * Builds the whole wallet for one car.
 *
 * `trueMiles` is what the car has actually covered. `car.miles` is what the
 * clock says, and on a small share of cars those are not the same number.
 */
export function makeHistory(rng, car, today) {
  const age = Math.max(1, today.year - car.year);
  const trueMiles = car.trueMiles || car.miles;
  const perYear = trueMiles / Math.max(1, age);
  const marque = MARQUES[car.model.m];

  /* --------------------------------------------------------- the keepers */
  const keepers = [];
  let cursor = car.year;
  for (let i = 0; i < car.owners; i++) {
    const last = i === car.owners - 1;
    const span = last ? Math.max(1, today.year - cursor)
                      : Math.max(1, Math.round((today.year - cursor) / (car.owners - i) * (0.6 + rng() * 0.8)));
    const to = Math.min(today.year, cursor + span);
    keepers.push({
      name: `${oneOf(rng, INITIALS)} ${oneOf(rng, SURNAMES)}`,
      town: oneOf(rng, TOWNS),
      from: cursor, to: last ? null : to,
      years: Math.max(1, (last ? today.year : to) - cursor)
    });
    cursor = to;
    if (cursor >= today.year) break;
  }

  /* ------------------------------------------------------- the service book */
  // A "full" history is stamped about every year; a "partial" one has holes in
  // it, and the holes are always the recent years, because that is when people
  // stop spending money on a car.
  const wanted = car.history === 'full' ? age
               : car.history === 'partial' ? Math.max(1, Math.round(age * 0.55))
               : Math.max(0, Math.round(age * 0.2));
  const services = [];
  for (let i = 0; i < wanted; i++) {
    const yearsAgo = car.history === 'full'
      ? age - i
      : age - Math.round(i * (age / Math.max(1, wanted)) * (0.75 + rng() * 0.5));
    const year = clamp(car.year + (age - yearsAgo), car.year, today.year);
    const miles = round(clamp(perYear * (age - yearsAgo) * (0.9 + rng() * 0.2), 500, trueMiles), 100);
    const majorNow = rng() < 0.16;
    const kind = majorNow ? 'major' : rng() < 0.3 ? 'repair' : 'service';
    services.push({
      year,
      month: 1 + Math.floor(rng() * 12),
      miles,
      garage: year - car.year <= 3 && rng() < 0.6 ? MAIN_DEALER(marque.name) : oneOf(rng, GARAGES),
      work: oneOf(rng, WORK[kind]),
      kind,
      cost: Math.round((kind === 'major' ? 400 + rng() * 900
                      : kind === 'repair' ? 120 + rng() * 380
                      : 90 + rng() * 150) * marque.parts)
    });
  }
  services.sort((a, b) => a.year - b.year || a.month - b.month);

  /* --------------------------------------------------------- the MOT record */
  // Tests start in the car's fourth year and run every year after.
  const mots = [];
  const firstTest = Math.min(today.year, car.year + 3);
  for (let y = firstTest; y <= today.year - 1; y++) {
    const through = (y - car.year) / Math.max(1, age);
    const miles = round(clamp(perYear * (y - car.year) * (0.95 + rng() * 0.1), 500, trueMiles), 100);
    // advisories are drawn from what is actually wrong with it, so reading them
    // tells a careful buyer what the inspection is going to find
    const advisories = [];
    for (const id of car.faults) {
      const lines = ADVISORY_FOR[id];
      if (lines && lines.length && rng() < 0.30 + through * 0.45) advisories.push(oneOf(rng, lines));
    }
    if (rng() < 0.42) advisories.push(oneOf(rng, GENERIC));
    const failed = rng() < clamp(0.08 + through * 0.18, 0.05, 0.34);
    mots.push({
      year: y, month: 1 + Math.floor(rng() * 12), miles,
      result: failed ? 'fail' : 'pass',
      advisories: [...new Set(advisories)].slice(0, 3),
      failedOn: failed ? oneOf(rng, ['Brakes imbalanced across an axle',
        'Tyre below the legal tread depth', 'Headlamp aim', 'Excessive play in a suspension joint',
        'Emissions above the limit']) : null
    });
  }

  /* ------------------------------------------------- does the paper add up? */
  const lastRecorded = Math.max(0, ...mots.map(m => m.miles), ...services.map(s => s.miles));
  const clocked = car.miles + 500 < lastRecorded;

  return {
    keepers, services, mots,
    lastRecorded,
    clocked,
    gap: gapYears(services, car.year, today.year),
    stamps: services.length,
    trueMiles
  };
}

/** The longest run of years with nothing in the book, and when it was. */
function gapYears(services, from, to) {
  const years = new Set(services.map(s => s.year));
  let best = { length: 0, from: null, to: null }, run = 0, start = null;
  for (let y = from + 1; y <= to; y++) {
    if (years.has(y)) { run = 0; start = null; continue; }
    if (!run) start = y;
    run++;
    if (run > best.length) best = { length: run, from: start, to: y };
  }
  return best.length >= 2 ? best : null;
}

/**
 * What the paperwork tells you before anyone has spent anything, which is what
 * the seller chose to photograph. A clocked car's seller is usually missing the
 * most recent test, because that is the one that would give it away.
 */
export function asAdvertised(h, rng) {
  const shown = { ...h };
  if (h.clocked) {
    // the recent records "could not be found"
    shown.mots = h.mots.filter(m => m.miles <= h.trueMiles * 0.55);
    shown.services = h.services.filter(s => s.miles <= h.trueMiles * 0.55);
    shown.hidden = h.mots.length - shown.mots.length;
  } else if (rng && rng() < 0.22) {
    shown.mots = h.mots.slice(0, -1);
    shown.hidden = 1;
  } else {
    shown.hidden = 0;
  }
  shown.lastRecorded = Math.max(0, ...shown.mots.map(m => m.miles), ...shown.services.map(s => s.miles));
  return shown;
}

/** One line a dealer would say about the book. */
export function summarise(h, car) {
  const bits = [];
  bits.push(h.stamps ? `${h.stamps} stamp${h.stamps === 1 ? '' : 's'}` : 'no stamps at all');
  if (h.gap) bits.push(`nothing between ${h.gap.from} and ${h.gap.to}`);
  const lastMot = h.mots[h.mots.length - 1];
  if (lastMot && lastMot.advisories.length) bits.push(`${lastMot.advisories.length} advisor${lastMot.advisories.length === 1 ? 'y' : 'ies'} last time`);
  const fails = h.mots.filter(m => m.result === 'fail').length;
  if (fails) bits.push(`${fails} failed test${fails === 1 ? '' : 's'}`);
  return bits.join(' \u00b7 ');
}

/**
 * What the records say the car had done, against what the clock says.
 *
 * Records can only ever *disprove* a mileage, never confirm one: a car showing
 * 55,000 whose newest record is a 500-mile first service has nothing against
 * it and nothing for it either, and saying "the clock agrees" there would be
 * telling the player something the paperwork does not know.
 */
export function mileageCheck(h, car) {
  if (!h.lastRecorded) {
    return { ok: true, weak: true, note: 'There is nothing on record to compare the clock with.' };
  }
  if (car.miles + 500 < h.lastRecorded) {
    return {
      ok: false, clocked: true,
      shortBy: h.lastRecorded - car.miles,
      note: `The clock reads ${car.miles.toLocaleString()}, and the records already had it at `
          + `${h.lastRecorded.toLocaleString()}. It has been wound back.`
    };
  }
  // a record close behind the clock is worth something; one far behind is not
  const covers = h.lastRecorded / Math.max(1, car.miles);
  if (covers < 0.55) {
    return { ok: true, weak: true,
      note: `The newest record has it at ${h.lastRecorded.toLocaleString()}, a long way behind `
          + `the clock. Nothing contradicts the mileage, but nothing supports it either.` };
  }
  return { ok: true,
    note: `The records run to ${h.lastRecorded.toLocaleString()}, just behind the clock. `
        + `The mileage stands up.` };
}

export const CLOCKED_PENALTY = 0.62;
