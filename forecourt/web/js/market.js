// The market: what people want this month, and what is in the news.
//
// Demand is a slow mean-reverting walk per segment plus events with a stated
// cause. The player should be able to say "diesel vans are up because of the
// council contract" — a market that moves for no reason is just noise, and
// noise cannot be traded against.

import { SEGMENT_IDS } from './data.js';
import { clamp, gauss } from './rng.js';

export const EVENTS = [
  { id: 'fuel',     head: 'Fuel prices jump',           body: 'Small cars are suddenly everyone’s idea.', days: 14,
    effect: { city: 0.22, ev: 0.14, suv: -0.14, sports: -0.10 } },
  { id: 'fuelfall', head: 'Fuel prices fall back',      body: 'The big stuff is moving again.', days: 12,
    effect: { suv: 0.16, sports: 0.12, city: -0.10 } },
  { id: 'winter',   head: 'Hard frost forecast',        body: 'Four-wheel drive is the only thing anyone asks for.', days: 10,
    effect: { suv: 0.26, sports: -0.18 } },
  { id: 'sun',      head: 'A fortnight of sunshine',    body: 'Soft tops and sports cars are suddenly sensible.', days: 12,
    effect: { sports: 0.34, suv: -0.06 } },
  { id: 'grant',    head: 'Electric grant extended',    body: 'Used electric is in demand for once.', days: 20,
    effect: { ev: 0.30, city: -0.06 } },
  { id: 'evscare',  head: 'Battery replacement story',  body: 'A newspaper has frightened everyone about used electric.', days: 16,
    effect: { ev: -0.32 } },
  { id: 'rates',    head: 'Interest rates up',          body: 'Finance is dearer. The top of the market has gone quiet.', days: 18,
    effect: { exec: -0.20, sports: -0.16, suv: -0.08, city: 0.08 } },
  { id: 'ratescut', head: 'Interest rates cut',         body: 'Monthly payments look cheaper. Buyers are braver.', days: 16,
    effect: { exec: 0.18, suv: 0.12, sports: 0.10 } },
  { id: 'trades',   head: 'Builders are busy',          body: 'Every van on the forecourt has a phone call waiting.', days: 14,
    effect: { van: 0.34 } },
  { id: 'scrap',    head: 'Scrappage scheme announced',  body: 'Old bangers are worth more than they were yesterday.', days: 12,
    effect: { city: 0.16, family: 0.12 } },
  { id: 'school',   head: 'Term starts',                 body: 'Family cars and estates do the talking.', days: 10,
    effect: { family: 0.20, estate: 0.16, sports: -0.08 } },
  { id: 'recall',   head: 'Recall on a popular family car', body: 'Buyers are nervous about anything with that badge.', days: 14,
    effect: { family: -0.18, estate: -0.10 } }
];

/** Seasonal pull, by month index 0..11. */
function season(segment, month) {
  const winter = [0, 1, 10, 11].includes(month);
  const summer = [4, 5, 6, 7].includes(month);
  if (segment === 'suv') return winter ? 1.10 : summer ? 0.94 : 1;
  if (segment === 'sports') return summer ? 1.18 : winter ? 0.84 : 1;
  if (segment === 'van') return month === 0 || month === 8 ? 1.08 : 1;
  if (segment === 'family') return month === 7 || month === 8 ? 1.09 : 1;
  if (segment === 'ev') return winter ? 0.93 : 1.02;
  return 1;
}

export function newMarket() {
  const index = {};
  for (const id of SEGMENT_IDS) index[id] = 1;
  return { index, events: [], mood: 1 };
}

/** One day of drift, plus whatever the news does. */
export function stepMarket(market, rng, day, month) {
  for (const id of SEGMENT_IDS) {
    const pull = (1 - market.index[id]) * 0.06;        // mean reversion
    market.index[id] = clamp(market.index[id] + pull + gauss(rng) * 0.016, 0.62, 1.48);
  }
  market.events = market.events.filter(e => e.until > day);

  let started = null;
  if (rng() < 0.09 && market.events.length < 2) {
    const e = EVENTS[Math.floor(rng() * EVENTS.length)];
    if (!market.events.some(x => x.id === e.id)) {
      started = { ...e, until: day + e.days, from: day };
      market.events.push(started);
    }
  }
  return started;
}

/** The multiplier a segment's prices carry today. */
export function demandFor(market, segment, month) {
  let v = market.index[segment] * season(segment, month);
  for (const e of market.events) v *= 1 + (e.effect[segment] || 0);
  return clamp(v, 0.55, 1.75);
}

/** A readable summary for the market screen: biggest movers first. */
export function movers(market, month) {
  return SEGMENT_IDS
    .map(id => ({ id, v: demandFor(market, id, month) }))
    .sort((a, b) => b.v - a.v);
}
