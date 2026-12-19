/* What you get better at, and what that opens up.

   Every skill has twenty levels, every level is bought with money, and every
   level moves a number the player can read off the screen before and after.
   Some levels also unlock a part of the game that was greyed out — that is how
   the shop, the staff, the workshop and the marketing arrive: earned, not given.

   `at(level)` is the current value of the thing the skill controls.
   `show` turns that into the line under the skill's name.
   `unlocks` names what becomes available at a given level. */

/* Private to this module: sim.js exports its own `money`, and two of them in
   one scope is exactly the clash the bundler refuses to build. */
const gbp = n => '\u00a3' + Math.round(n).toLocaleString('en-GB');
const asPercent = n => (n * 100).toFixed(0) + '%';

export const CATEGORIES = [
  { id: 'buying',  name: 'Purchasing', icon: 'cart' },
  { id: 'selling', name: 'Selling',    icon: 'tag' },
  { id: 'service', name: 'Service',    icon: 'spanner' },
  { id: 'biz',     name: 'Business',   icon: 'chart' }
];

export const SKILLS = [
  /* ------------------------------------------------------------ buying */
  { id: 'sense', cat: 'buying', name: 'Market Sense',
    blurb: 'How close your own valuation lands to the truth.',
    at: l => 0.35 - l * 0.0145,
    show: v => `Estimate \u00b1${(v * 100).toFixed(0)}%`,
    base: 1600, step: 1.14 },

  { id: 'haggle', cat: 'buying', name: 'Haggling',
    blurb: 'How far below their asking price a seller will go.',
    at: l => 0.04 + l * 0.0105,
    show: v => `Sellers come down ${asPercent(v)}`,
    base: 1900, step: 1.15 },

  { id: 'checks', cat: 'buying', name: 'Register Access',
    blurb: 'What a history check costs you, and what it tells you.',
    at: l => Math.max(8, 50 - l * 2.1),
    show: v => `History check ${gbp(v)}`,
    base: 1100, step: 1.11,
    unlocks: { 6: 'write-off and finance markers', 12: 'previous keeper count' } },

  { id: 'logi', cat: 'buying', name: 'Logistics',
    blurb: 'What it costs to get a car home, and how long it takes.',
    at: l => 1 - l * 0.019,
    show: v => `Pickup costs ${asPercent(v)} of list`,
    base: 1500, step: 1.13,
    unlocks: { 4: 'the ProShop', 10: 'two cars collected in one trip' } },

  /* ----------------------------------------------------------- selling */
  { id: 'talk', cat: 'selling', name: 'Showroom Talk',
    blurb: 'What a buyer standing in front of you will agree to.',
    at: l => 1 + l * 0.0075,
    show: v => `Buyers pay ${((v - 1) * 100).toFixed(1)}% more`,
    base: 1800, step: 1.15 },

  { id: 'photo', cat: 'selling', name: 'Photography',
    blurb: 'How much a set of photographs is worth on an advert.',
    at: l => 0.12 + l * 0.013,
    show: v => `Photos lift enquiries ${asPercent(v)}`,
    base: 1200, step: 1.12,
    unlocks: { 1: 'taking photographs at all', 8: 'a proper backdrop', 15: 'video walk-rounds' } },

  { id: 'advert', cat: 'selling', name: 'Advertising',
    blurb: 'How many people see a car once it is listed.',
    at: l => 1 + l * 0.026,
    show: v => `Reach \u00d7${v.toFixed(2)}`,
    base: 1400, step: 1.13 },

  { id: 'close', cat: 'selling', name: 'Closing',
    blurb: 'How often a buyer walks out instead of signing.',
    at: l => Math.max(0.18, 1 - l * 0.034),
    show: v => `Walk-outs \u00d7${v.toFixed(2)}`,
    base: 2100, step: 1.16 },

  /* ----------------------------------------------------------- service */
  { id: 'diag', cat: 'service', name: 'Diagnostics',
    blurb: 'How much of what is wrong you find before a buyer does.',
    at: l => Math.min(0.97, 0.30 + l * 0.034),
    show: v => `Finds ${asPercent(v)} of faults`,
    base: 1300, step: 1.12 },

  { id: 'bench', cat: 'service', name: 'Workshop',
    blurb: 'What the repair bill comes to.',
    at: l => Math.max(0.42, 1 - l * 0.030),
    show: v => `Repairs cost ${asPercent(v)}`,
    base: 1700, step: 1.14,
    unlocks: { 5: 'your own ramp', 11: 'retrofitting equipment', 17: 'engine work in house' } },

  { id: 'detail', cat: 'service', name: 'Detailing',
    blurb: 'What a proper clean does to the asking price.',
    at: l => 0.035 + l * 0.0055,
    show: v => `A valet adds ${asPercent(v)}`,
    base: 900,  step: 1.10 },

  { id: 'mot', cat: 'service', name: 'Inspections',
    blurb: 'How quickly you can get a car through a test.',
    at: l => Math.max(1, 15 - l * 0.72),
    show: v => `Next slot in ${Math.round(v)} days`,
    base: 1500, step: 1.13,
    unlocks: { 9: 'express slots', 16: 'testing on your own site' } },

  /* ---------------------------------------------------------- business */
  { id: 'mgmt', cat: 'biz', name: 'Business Management',
    blurb: 'How much of the business runs without you standing in it.',
    at: l => 1 + l * 0.021,
    show: v => `Everything \u00d7${v.toFixed(2)}`,
    base: 2400, step: 1.17,
    unlocks: { 2: 'marketing campaigns', 3: 'hiring staff', 7: 'a second pitch',
               12: 'partners', 18: 'running the lot while you are away' } },

  { id: 'fin', cat: 'biz', name: 'Finance',
    blurb: 'What the bank charges you, and what it will lend.',
    at: l => Math.max(0.09, 0.31 - l * 0.0105),
    show: v => `Floorplan ${(v * 100).toFixed(1)}% a year`,
    base: 2000, step: 1.16,
    unlocks: { 4: 'customer finance', 13: 'borrowing against stock' } },

  { id: 'prop', cat: 'biz', name: 'Property',
    blurb: 'What you can buy, and what it yields.',
    at: l => 1 + l * 0.018,
    show: v => `Yields \u00d7${v.toFixed(2)}`,
    base: 2600, step: 1.18,
    unlocks: { 1: 'the property market', 8: 'mortgages', 15: 'commercial units' } },

  { id: 'rep', cat: 'biz', name: 'Reputation',
    blurb: 'How fast word gets round, good or bad.',
    at: l => 1 + l * 0.030,
    show: v => `Reputation moves \u00d7${v.toFixed(2)}`,
    base: 1600, step: 1.14 }
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]));
export const MAX_LEVEL = 20;

/** What the next level of a skill costs. */
export const levelCost = (skill, level) =>
  Math.round(skill.base * Math.pow(skill.step, level) / 50) * 50;

/** The current value of what a skill controls. */
export const value = (S, id) => SKILL_BY_ID[id].at(S.skills[id] || 0);

/** Has the player bought far enough up a skill to have unlocked something? */
export const has = (S, id, level) => (S.skills[id] || 0) >= level;

/** Everything a skill unlocks, in order, with whether it is reached yet. */
export function unlockList(S, skill) {
  if (!skill.unlocks) return [];
  return Object.entries(skill.unlocks)
    .map(([lvl, what]) => ({ level: +lvl, what, got: (S.skills[skill.id] || 0) >= +lvl }))
    .sort((a, b) => a.level - b.level);
}

/** A fresh skill sheet: everything at nothing. */
export const newSkills = () => Object.fromEntries(SKILLS.map(s => [s.id, 0]));

/** The gates the rest of the game asks about, in one place. */
export const GATES = {
  proshop:   ['logi', 4],
  photos:    ['photo', 1],
  retrofit:  ['bench', 11],
  ownRamp:   ['bench', 5],
  express:   ['mot', 9],
  marketing: ['mgmt', 2],
  staff:     ['mgmt', 3],
  secondLot: ['mgmt', 7],
  partners:  ['mgmt', 12],
  finance:   ['fin', 4],
  property:  ['prop', 1],
  mortgage:  ['prop', 8]
};
export const can = (S, gate) => {
  const g = GATES[gate];
  return !g || (S.skills[g[0]] || 0) >= g[1];
};
/** What the player must do to open a gate, for the greyed-out panel. */
export const gateNote = gate => {
  const g = GATES[gate];
  if (!g) return '';
  return `${SKILL_BY_ID[g[0]].name} level ${g[1]}`;
};
