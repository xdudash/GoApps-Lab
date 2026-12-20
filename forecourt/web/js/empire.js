/* The bigger business, and the story that drags you into it.

   The yard is where the game starts and where the player learns the trade by
   hand. This module is everything after that: the chapters, the rival who
   will not leave you alone, and the group you build to beat him — branches
   run by managers you hire, a head office, manufacturer franchises, a stock
   market listing and, at the end of it, the takeover.

   Nothing in here touches the DOM, and nothing in here imports sim.js: sim
   calls in with the state and a few helpers, which keeps the bundle's order
   simple and lets the balance harness drive the whole campaign in Node. */

const emClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const emRound = (v, to = 1) => Math.round(v / to) * to;
const emGbp = n => {
  const a = Math.abs(Math.round(n));
  const s = a >= 1e9 ? `£${(a / 1e9).toFixed(a >= 1e10 ? 1 : 2)}bn`
    : a >= 1e6 ? `£${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}m`
    : `£${a.toLocaleString('en-GB')}`;
  return (n < 0 ? '-' : '') + s;
};
export const bigMoney = emGbp;

/** A month counter that survives year ends. */
export const monthIndex = S => S.clock.year * 12 + S.clock.month;

/* ========================================================================
   Branches
   ======================================================================== */

/**
 * What a branch can be. A branch is run for you, so its numbers are monthly
 * and in aggregate: so many cars on it, so many of them sold, so much made on
 * each. The money to stock it is yours and is tied up for as long as it is
 * open; that is what makes opening one a decision rather than a button.
 *
 * Bigger formats earn a little more on every pound put in and need one
 * manager instead of five, which is why groups get big.
 */
export const FORMATS = [
  { id: 'lot',      name: 'Car lot',          slots: 10,  fit: 38000,   carValue: 7000,
    rent: 1400,  crew: 2,  sell: 0.86, perCar: 1800, chapter: 3,
    blurb: 'Ten cars on a corner plot. A manager and two lads.' },
  { id: 'showroom', name: 'Showroom',         slots: 30,  fit: 230000,  carValue: 12000,
    rent: 6200,  crew: 6,  sell: 0.92, perCar: 2150, chapter: 4,
    blurb: 'Glass, a coffee machine and thirty cars indoors. Takes a franchise.' },
  { id: 'super',    name: 'Car supermarket',  slots: 120, fit: 1500000, carValue: 11000,
    rent: 28000, crew: 22, sell: 1.0,  perCar: 2050, chapter: 5,
    blurb: 'A hundred and twenty cars, fixed prices, a queue on Saturdays.' },
  { id: 'village',  name: 'Motor village',    slots: 400, fit: 8500000, carValue: 16000,
    rent: 90000, crew: 64, sell: 1.06, perCar: 2700, chapter: 6,
    blurb: 'Six brands on one site, a body shop and a valeting hall.' }
];
export const FORMAT_BY_ID = Object.fromEntries(FORMATS.map(f => [f.id, f]));
const CREW_WAGE = 1900;

export const stockCapital = f => f.slots * f.carValue;
export const openCost = f => f.fit + stockCapital(f);

/** What a branch is worth on the books: the fit-out written down, and the stock. */
export const branchAssets = b => {
  const f = FORMAT_BY_ID[b.format];
  return Math.round(f.fit * 0.6 + stockCapital(f));
};

/* ---------------------------------------------------------- managers */

const MGR_FIRST = ['Dev', 'Sandra', 'Gary', 'Priya', 'Lee', 'Joanne', 'Carl', 'Amira',
  'Rob', 'Kerry', 'Tomasz', 'Helen', 'Wes', 'Nadia', 'Phil', 'Bev', 'Imran', 'Lorna'];
const MGR_LAST = ['Okafor', 'Price', 'Whitlock', 'Shah', 'Doyle', 'Brennan', 'Marsh',
  'Kowalczyk', 'Fenwick', 'Rahman', 'Hollis', 'Tate', 'Quinn', 'Barlow', 'Sato', 'Greaves'];
const MGR_PAST = [
  'Ran a used lot for a franchise group for six years.',
  'Top salesperson at a supermarket site, wants a branch of their own.',
  'Was a fleet buyer. Knows what a car is worth to the pound.',
  'Came up through the workshop. Customers trust them.',
  'Managed a phone shop. Has never sold a car, sells everything else.',
  'Left Crane on bad terms. Knows how they work.',
  'Twenty years in the trade and every one of them shows.',
  'Young, sharp and in a hurry.'
];

export const managerWage = stars => 1600 + stars * 900;
/** How much of a branch's possible trade a manager actually gets out of it. */
export const managerPull = stars => 0.68 + stars * 0.1;

function makeManager(rng, bias = 0) {
  const r = rng() + bias;
  const stars = r > 1.05 ? 5 : r > 0.82 ? 4 : r > 0.5 ? 3 : r > 0.22 ? 2 : 1;
  return {
    id: Math.floor(rng() * 1e9).toString(36),
    name: `${MGR_FIRST[Math.floor(rng() * MGR_FIRST.length)]} ${MGR_LAST[Math.floor(rng() * MGR_LAST.length)]}`,
    stars, wage: managerWage(stars),
    past: MGR_PAST[Math.floor(rng() * MGR_PAST.length)]
  };
}

export function refreshManagers(E, rng, bias = 0) {
  E.pool = Array.from({ length: 4 }, () => makeManager(rng, bias));
}

/* ------------------------------------------------------- head office */

/**
 * The central teams a group buys once it has enough branches to share them.
 * Each one costs every month as well, so the first branch cannot carry them;
 * at five or six they pay, and at fifteen they are the business.
 */
export const HEAD_OFFICE = [
  { id: 'buying',    name: 'Group buying desk',  cost: 160000,  monthly: 9000,  chapter: 4,
    does: 'Buys stock for every branch at once. +8% on every car.' },
  { id: 'marketing', name: 'Marketing department', cost: 220000, monthly: 14000, chapter: 4,
    does: 'One name on every advert. +10% sales everywhere, the yard too, and Crane loses ground.' },
  { id: 'audit',     name: 'Audit team',         cost: 110000,  monthly: 6500,  chapter: 4,
    does: 'Somebody counts the keys. Stops managers skimming, and break-ins are insured.' },
  { id: 'academy',   name: 'Training academy',   cost: 380000,  monthly: 12000, chapter: 5,
    does: 'Every manager runs a branch a star better than they are.' },
  { id: 'logistics', name: 'Logistics hub',      cost: 850000,  monthly: 28000, chapter: 5,
    does: 'Cars move between branches overnight. +7% sold everywhere.' },
  { id: 'data',      name: 'Pricing data team',  cost: 1200000, monthly: 38000, chapter: 6,
    does: 'Every car priced from every sale the group has made. +6% on every car.' },
  { id: 'finance',   name: 'Group finance house', cost: 2600000, monthly: 55000, chapter: 6,
    does: 'You lend the customers the money yourself. +12% on every car.' }
];
export const HQ_BY_ID = Object.fromEntries(HEAD_OFFICE.map(h => [h.id, h]));
const hasHQ = (E, id) => !!(E.hq && E.hq[id]);

/* --------------------------------------------------------- franchises */

/**
 * A manufacturer letting you put its badge over the door. It costs a fee and
 * it needs a proper showroom and a name worth trusting, and then new cars sell
 * every month on top of whatever the used side does.
 */
export const FRANCHISES = [
  { make: 'sunjo',   name: 'Sunjo',   fee: 350000,  rep: 58, per: { showroom: 26000, super: 64000,  village: 170000 } },
  { make: 'daiko',   name: 'Daiko',   fee: 420000,  rep: 60, per: { showroom: 30000, super: 72000,  village: 190000 } },
  { make: 'wolka',   name: 'Wolka',   fee: 300000,  rep: 55, per: { showroom: 22000, super: 58000,  village: 150000 } },
  { make: 'halvard', name: 'Halvard', fee: 900000,  rep: 68, per: { showroom: 44000, super: 108000, village: 290000 } },
  { make: 'arden',   name: 'Arden',   fee: 1800000, rep: 74, per: { showroom: 70000, super: 160000, village: 430000 } },
  { make: 'brecken', name: 'Brecken', fee: 2100000, rep: 77, per: { showroom: 80000, super: 180000, village: 480000 } },
  { make: 'tessara', name: 'Tessara', fee: 2600000, rep: 80, per: { showroom: 88000, super: 200000, village: 540000 } },
  { make: 'avanti',  name: 'Avanti',  fee: 4200000, rep: 86, per: { showroom: 120000, super: 0,     village: 720000 } }
];
export const FRANCHISE_BY_MAKE = Object.fromEntries(FRANCHISES.map(f => [f.make, f]));

/* ========================================================================
   The rival
   ======================================================================== */

/**
 * Crane Motor Group. He is the reason standing still is not an option: every
 * month he is a little bigger, every missed chapter puts him in another town,
 * and the bigger he gets the fewer people walk onto your pitch. Branches,
 * marketing and a good name push him back. Buying him ends it.
 */
export const CRANE_START = ['oster', 'stram'];
/**
 * How hard he can squeeze. While you have only the one pitch he is a nuisance,
 * not a death sentence — a quarter off the footfall of a dealer with four cars
 * would end the game before it started. Once you are a group he fights you as
 * one, and he can take up to a third.
 */
const craneCap = E => E.branches.length ? 0.34 : E.chapter >= 2 ? 0.16 : 0.1;
export const cranePressure = S => (S.empire && !S.empire.crane.bought) ? S.empire.crane.pressure : 0;

/* ========================================================================
   The story
   ======================================================================== */

/**
 * Eight chapters, each a letter and a few things to get done before a date.
 * Missing the date does not end the game — the trade does not stop because
 * you were late — but Crane moves into another town and you get longer to do
 * it under worse conditions.
 *
 * `goals` are measured against `x`, which sim fills in: worth, value,
 * monthly profit, branches and the rest. Each returns [have, need].
 */
export const CHAPTERS = [
  {
    id: 'yard', title: "Ray's yard", months: 3,
    from: 'Maureen Hale', role: "Your uncle's bookkeeper, for thirty-one years",
    letter: [
      'Ray left you the yard. I know you did not expect it, and I know you have never sold a car in your life, but he said you were the only one in the family who could add up.',
      'There are four spaces, a Portakabin with a kettle in it, and twenty-four thousand pounds in the account. That is all of it. He was a good dealer and a terrible businessman.',
      'Buy cheap, tell people the truth about what they are buying, and sell for more. That was the whole of his advice and he never once took it.',
      'One more thing. A man called Victor Crane has been round twice since the funeral. Do not sign anything he gives you.'
    ],
    goals: [
      { text: 'Sell three cars', test: (S, x) => [S.stats.sold, 3] },
      { text: 'Get the business to £30,000', test: (S, x) => [x.worth, 30000], money: true }
    ],
    reward: { cash: 2500, rep: 2 },
    done: 'Three cars gone and the lights still on. Ray would have been astonished. — M.',
    late: 'It is slower than it should be. Crane has noticed. — M.'
  },
  {
    id: 'crane', title: 'Victor Crane', months: 5,
    from: 'Victor Crane', role: 'Chairman, Crane Motor Group',
    letter: [
      'I was sorry to hear about Ray. We did not always see eye to eye, but he knew a car.',
      'I will be plain with you. Crane Motor Group has forty-one sites and I would like the yard at Ardwick to be the forty-second. I am offering forty-five thousand pounds, which is more than it is worth, as I expect your accountant will tell you.',
      'The used trade is not what it was. Small dealers are finding it very hard to compete with a group that buys a thousand cars a month. I would hate to see Ray\u2019s name go the way of the others.',
      'The offer stands until the end of the month.'
    ],
    goals: [
      { text: 'Move up from the old yard', test: S => [S.pitch, 1] },
      { text: 'Get the business to £70,000', test: (S, x) => [x.worth, 70000], money: true }
    ],
    reward: { cash: 5000, rep: 3 },
    start: 'crane',
    done: 'He rang. I told him you were busy. — M.',
    late: 'Crane has opened in another town and he is buying adverts in yours. — M.'
  },
  {
    id: 'branch', title: 'A second gate', months: 7,
    from: 'Maureen Hale', role: 'Bookkeeper, and by now something more',
    letter: [
      'Crane has a lot in Osterley and another in Stramore and he is pricing every car on them to lose money, because he can afford to and you cannot.',
      'One pitch cannot fight a group. Ray tried for twenty years. You need another gate, somewhere he is not, with somebody you trust standing at it.',
      'Open a lot in another town. Find a manager who is better than you at the bits you are bad at, and leave them to it. That is the hard part. You will want to ring them every hour.',
      'The Group page is open. I have put the managers who answered the advert in it.'
    ],
    goals: [
      { text: 'Open a branch', test: (S, x) => [x.branches, 1] },
      { text: 'Get the business to £160,000', test: (S, x) => [x.worth, 160000], money: true }
    ],
    reward: { cash: 15000, rep: 3 },
    unlock: 'Branches: car lots in any town',
    done: 'Two gates. Ray had one for twenty years. — M.',
    late: 'Crane is in another town. Your footfall is down and you know why. — M.'
  },
  {
    id: 'three', title: 'Three towns', months: 9,
    from: 'Tom Pryce', role: 'Business banking, Ardwick',
    letter: [
      'Congratulations on the second site. We have been watching the account with interest, which in my line of work is a compliment.',
      'Two sites is a dealer. Three is a group, and a group is something the bank can lend to properly: the floorplan grows with what you own, branches included.',
      'At three sites a head office starts to pay for itself — one buyer for every branch, one marketing budget, one person counting the keys. I would also look at a proper showroom. The lots are where you learn. The showrooms are where the money is.',
      'My door is open.'
    ],
    goals: [
      { text: 'Run three branches', test: (S, x) => [x.branches, 3] },
      { text: 'Make £20,000 a month across the group', test: (S, x) => [x.monthly, 20000], money: true }
    ],
    reward: { cash: 40000, rep: 3 },
    unlock: 'Showrooms and a head office',
    done: 'Three towns and a head office. The bank has started calling you sir. — M.',
    late: 'Crane took a site you were looking at. — M.'
  },
  {
    id: 'badge', title: 'The badge over the door', months: 12,
    from: 'Hana Sato', role: 'Regional director, Sunjo UK',
    letter: [
      'Sunjo is reviewing its dealer network in your region. Our current partner is Crane Motor Group, and frankly we are not happy with how our customers are treated there.',
      'A franchise is not cheap. There is a fee, there are standards, and we only put our name over a proper showroom run by people with a reputation worth borrowing. But a franchised showroom sells new cars every month on top of everything else, and the customers come back.',
      'Sunjo is the first door. There are others — Daiko, Halvard, and in time the German and Italian brands, who will be watching what you do with ours.',
      'I would like to visit in the spring.'
    ],
    goals: [
      { text: 'Sign a manufacturer franchise', test: (S, x) => [x.franchises, 1] },
      { text: 'Build a group worth £5 million', test: (S, x) => [x.value, 5e6], money: true }
    ],
    reward: { cash: 250000, rep: 4 },
    unlock: 'Franchises, car supermarkets, the academy and the logistics hub',
    done: 'There is a badge over the door that is not ours, and it is the best thing that has happened to us. — M.',
    late: 'Sunjo gave a second region to Crane. They are still waiting for us in this one. — M.'
  },
  {
    id: 'ten', title: 'Ten flags', months: 15,
    from: 'Maureen Hale', role: 'Group finance director, if you please',
    letter: [
      'Crane has stopped laughing. He has started losing managers to us, which tells you more than any set of accounts.',
      'There are fourteen towns worth having within a day of Ardwick. He is in some of them. We should be in most of them.',
      'Ten branches. And the big sites now — a motor village takes six brands and a body shop and turns over more in a month than Ray did in his life.',
      'I am sixty-eight. I would like to see this before I go.'
    ],
    goals: [
      { text: 'Run ten branches', test: (S, x) => [x.branches, 10] },
      { text: 'Build a group worth £30 million', test: (S, x) => [x.value, 3e7], money: true }
    ],
    reward: { cash: 1000000, rep: 4 },
    unlock: 'Motor villages, the data team and the finance house',
    done: 'Ten flags. Maureen has framed the list of towns. — ',
    late: 'Crane has gone into two towns at once, on borrowed money. He is frightened. — M.'
  },
  {
    id: 'float', title: 'The bell', months: 12,
    from: 'Julian Ashe', role: 'Corporate finance, Ashe & Merrow',
    letter: [
      'A group of your size has a choice. It can keep growing as fast as its profits allow, or it can sell a share of itself on the stock market and grow as fast as it likes.',
      'We would float a quarter of the company. The money raised goes into the business, not your pocket, and the market will value the whole group at a premium because it can see every number.',
      'You would answer to shareholders. They are less forgiving than customers, and they read the accounts.',
      'There is a further reason. Crane Motor Group is in difficulty, and the only thing big enough to buy it is a listed company.'
    ],
    goals: [
      { text: 'Float the group on the stock market', test: (S, x) => [x.floated ? 1 : 0, 1] },
      { text: 'Build a group worth £60 million', test: (S, x) => [x.value, 6e7], money: true }
    ],
    reward: { cash: 0, rep: 5 },
    unlock: 'Flotation',
    done: 'You rang the bell. Maureen cried and said it was the air conditioning. — ',
    late: 'The market is waiting, and so is Crane\u2019s bank. — Julian Ashe'
  },
  {
    id: 'takeover', title: 'Crane Motor Group', months: 18,
    from: 'Victor Crane', role: 'Chairman, Crane Motor Group, for now',
    letter: [
      'I owe you an apology, and I am not a man who writes many.',
      'I built Crane on borrowed money and the bank wants it back. My board would like to sell the group, and I would rather it went to somebody who knows a car than to a fund that knows a spreadsheet.',
      'Forty-one sites, the Sunjo and Daiko contracts, and every one of my managers who has not already gone to you. The price is what the market says it is.',
      'Ray would have laughed at this. I find I miss him.'
    ],
    goals: [
      { text: 'Buy Crane Motor Group', test: (S, x) => [x.craneBought ? 1 : 0, 1] }
    ],
    reward: { cash: 0, rep: 8 },
    unlock: 'The takeover',
    done: 'Crane Motor Group is yours. There is a yard in Ardwick with four spaces and a Portakabin, and you have kept it.',
    late: 'The price goes up every month you wait. — Julian Ashe'
  }
];
export const CHAPTER_BY_ID = Object.fromEntries(CHAPTERS.map(c => [c.id, c]));

/** What you are called, by the size of what you have built. */
export const RANKS = [
  { at: 0,     name: 'A man with a yard' },
  { at: 50e3,  name: 'Trader' },
  { at: 150e3, name: 'Dealer' },
  { at: 600e3, name: 'Dealer group' },
  { at: 3e6,   name: 'Regional group' },
  { at: 15e6,  name: 'National group' },
  { at: 60e6,  name: 'Motor plc' },
  { at: 250e6, name: 'The biggest name in the trade' },
  { at: 1e9,   name: 'Billion-pound dealer' }
];
export function rankOf(value) {
  let r = RANKS[0], i = 0;
  RANKS.forEach((x, n) => { if (value >= x.at) { r = x; i = n; } });
  const next = RANKS[i + 1] || null;
  return { ...r, index: i, next };
}

/* ========================================================================
   State
   ======================================================================== */

export function newEmpire(S, rng) {
  const E = {
    chapter: 0, started: monthIndex(S), due: monthIndex(S) + CHAPTERS[0].months,
    missed: 0, done: [], letter: 'yard',
    branches: [], hq: {}, pool: [],
    history: [],           // the last twelve months of group profit
    report: null,
    floated: false, sharesSold: 0,
    crane: { started: false, pressure: 0, cities: [], value: 52e6, bought: false, division: 0 },
    finished: false, seq: 0
  };
  refreshManagers(E, rng);
  return E;
}

export const chapter = S => S.empire && CHAPTERS[S.empire.chapter] || null;
export const chapterAt = (S, id) => {
  const i = CHAPTERS.findIndex(c => c.id === id);
  return S.empire && (S.empire.chapter >= i || S.empire.finished);
};
export const formatOpen = (S, f) => chapterAt(S, CHAPTERS[f.chapter - 1].id);
export const hqOpen = (S, h) => chapterAt(S, CHAPTERS[h.chapter - 1].id);

/** Months left on the chapter, never negative. */
export const monthsLeft = S => Math.max(0, S.empire.due - monthIndex(S));

/* ========================================================================
   A month of a branch
   ======================================================================== */

function cityPull(city) { return 0.6 + 0.4 * (city ? city.size : 1); }

/** The month a branch is likely to have, before the dice. Used for the screen too. */
export function branchForecast(S, b, cityById) {
  const E = S.empire;
  const f = FORMAT_BY_ID[b.format];
  const city = cityById[b.city];
  const m = b.manager;
  const stars = m ? Math.min(5, m.stars + (hasHQ(E, 'academy') ? 1 : 0)) : 0;
  const pull = m ? managerPull(stars) : 0.42;
  const rep = 0.55 + 0.9 * S.rep / 100;
  const crane = !E.crane.bought && E.crane.cities.includes(b.city) ? 0.78 : 1;
  const sellMult = (hasHQ(E, 'marketing') ? 1.10 : 1) * (hasHQ(E, 'logistics') ? 1.07 : 1);
  const carMult = (hasHQ(E, 'buying') ? 1.08 : 1) * (hasHQ(E, 'data') ? 1.06 : 1)
    * (hasHQ(E, 'finance') ? 1.12 : 1);
  const sold = f.slots * f.sell * pull * rep * crane * cityPull(city) * sellMult;
  const gross = sold * f.perCar * carMult;
  const fr = b.franchise ? FRANCHISE_BY_MAKE[b.franchise] : null;
  const newCars = fr ? (fr.per[b.format] || 0) * pull * crane * (0.8 + 0.2 * rep) : 0;
  const costs = f.rent + f.crew * CREW_WAGE + (m ? m.wage : 0);
  return {
    sold: Math.round(sold), gross: Math.round(gross), newCars: Math.round(newCars),
    costs: Math.round(costs), net: Math.round(gross + newCars - costs), crane: crane < 1, stars
  };
}

/* ========================================================================
   The month turning over
   ======================================================================== */

/**
 * Settles every branch, head office and the Crane division, moves Crane on,
 * and returns a report the screen can show. `h` carries what sim knows that
 * this module does not: note(), the cities, and the numbers chapters ask for.
 */
export function monthEnd(S, rng, h) {
  const E = S.empire;
  if (!E) return null;
  const lines = [];
  let total = 0;

  for (const b of E.branches) {
    const fc = branchForecast(S, b, h.cities);
    const swing = 0.86 + rng() * 0.28;
    let net = Math.round((fc.gross + fc.newCars) * swing - fc.costs);
    let event = '';
    const r = rng();
    if (r < 0.035) { net += Math.round(fc.gross * 0.35); event = 'Record month'; }
    else if (r < 0.06 && !hasHQ(E, 'audit')) {
      const lost = Math.round(FORMAT_BY_ID[b.format].slots * FORMAT_BY_ID[b.format].carValue * 0.05);
      net -= lost; event = `Break-in, ${emGbp(lost)} of stock gone`;
    } else if (r < 0.09 && !hasHQ(E, 'audit') && b.manager) {
      const lost = Math.round(fc.gross * 0.09);
      net -= lost; event = `${emGbp(lost)} unaccounted for`;
    } else if (r < 0.13 && fc.crane && b.manager && b.manager.stars >= 4) {
      event = `${b.manager.name} has gone to Crane`;
      h.note(S, `${b.manager.name} has left ${b.name} for Crane Motor Group. The branch needs a manager.`, 'bad');
      b.manager = null;
    }
    if (!b.manager && !event) event = 'No manager';
    b.last = net; b.lastEvent = event;
    b.lifetime = (b.lifetime || 0) + net;
    total += net;
    lines.push({ name: b.name, net, event });
  }

  const hqCost = Object.keys(E.hq).filter(k => E.hq[k]).reduce((a, k) => a + HQ_BY_ID[k].monthly, 0);
  if (hqCost) { total -= hqCost; lines.push({ name: 'Head office', net: -hqCost, event: '' }); }

  if (E.crane.bought) {
    const d = Math.round(E.crane.division * (0.9 + rng() * 0.2));
    total += d;
    lines.push({ name: 'Crane Motor Group', net: d, event: '' });
  }

  S.cash += total;
  E.history.push(total);
  if (E.history.length > 12) E.history.shift();

  // Crane, every month, a little bigger
  if (E.crane.started && !E.crane.bought) {
    E.crane.pressure = emClamp(E.crane.pressure + 0.007 - (hasHQ(E, 'marketing') ? 0.004 : 0), 0, craneCap(E));
    E.crane.value = Math.round(E.crane.value * (1.009 + rng() * 0.008));
  }

  refreshManagers(E, rng, hasHQ(E, 'academy') ? 0.15 : 0);
  E.report = E.branches.length || hqCost || E.crane.bought
    ? { lines, total, month: monthIndex(S), seq: ++E.seq } : null;
  return E.report;
}

/** A missed deadline: Crane moves in and the clock is reset with less time. */
export function chapterLate(S, rng, h) {
  const E = S.empire;
  const ch = chapter(S);
  E.missed++;
  E.due = monthIndex(S) + Math.max(2, Math.ceil(ch.months / 2));
  if (E.crane.started && !E.crane.bought) {
    E.crane.pressure = emClamp(E.crane.pressure + 0.04, 0, craneCap(E));
    // He goes where it hurts: a town you are in, if there is one he is not already in
    const mine = E.branches.map(b => b.city).filter(c => !E.crane.cities.includes(c));
    const free = h.cityIds.filter(c => c !== 'home' && !E.crane.cities.includes(c));
    const pick = mine.length ? mine[Math.floor(rng() * mine.length)]
      : free[Math.floor(rng() * free.length)];
    if (pick) E.crane.cities.push(pick);
  }
  h.note(S, `${ch.title}: missed. ${ch.late}`, 'bad');
  return { kind: 'late', chapter: ch.id };
}

/** Checks the current chapter. Returns an event when one closes. */
export function checkChapter(S, h) {
  const E = S.empire;
  if (!E || E.finished) return null;
  const ch = chapter(S);
  const x = h.numbers(S);
  const all = ch.goals.every(g => { const [have, need] = g.test(S, x); return have >= need; });
  if (!all) return null;
  E.done.push({ id: ch.id, month: monthIndex(S), late: E.missed });
  S.cash += ch.reward.cash;
  S.rep = emClamp(S.rep + ch.reward.rep, 0, 100);
  h.note(S, `${ch.title} \u2014 done.${ch.reward.cash ? ` ${emGbp(ch.reward.cash)}.` : ''}`, 'good');
  E.missed = 0;
  if (E.chapter + 1 >= CHAPTERS.length) {
    E.finished = true; E.letter = 'end';
  } else {
    E.chapter++;
    const next = CHAPTERS[E.chapter];
    E.due = monthIndex(S) + next.months;
    E.letter = next.id;
    if (next.start === 'crane' && !E.crane.started) {
      E.crane.started = true;
      E.crane.cities = [...CRANE_START];
      E.crane.pressure = 0.03;
    }
  }
  return { kind: 'chapter', done: ch, next: CHAPTERS[E.chapter] };
}

/** The numbers chapters are measured against, worked out from sim's figures. */
export function emGroupValue(S, worth) {
  const E = S.empire;
  if (!E) return worth;
  const hist = E.history.slice(-3);
  const avg = hist.length ? hist.reduce((a, n) => a + n, 0) / hist.length : 0;
  // A business that makes money is worth more than what is in it: about two
  // years of what it makes, on top, and the stock market pays a premium for
  // being able to see the books.
  const goodwill = Math.max(0, avg) * 24;
  return Math.round((worth + goodwill) * (E.floated ? 1.25 : 1));
}
export const monthlyRun = S => {
  const E = S.empire;
  if (!E || !E.history.length) return 0;
  const hist = E.history.slice(-3);
  return Math.round(hist.reduce((a, n) => a + n, 0) / hist.length);
};

/* ========================================================================
   What the player does
   ======================================================================== */

export function emOpenBranch(S, cityId, formatId, managerId, h) {
  const E = S.empire;
  const f = FORMAT_BY_ID[formatId];
  if (!E || !f || !formatOpen(S, f)) return { ok: false, reason: 'locked' };
  if (cityId === 'home' || !h.cities[cityId]) return { ok: false, reason: 'city' };
  if (E.branches.some(b => b.city === cityId)) return { ok: false, reason: 'taken' };
  const cost = openCost(f);
  if (S.cash < cost) return { ok: false, reason: 'cash', need: cost };
  const m = E.pool.find(p => p.id === managerId) || null;
  S.cash -= cost;
  const b = {
    id: `B${Date.now().toString(36)}${E.branches.length}`,
    city: cityId, name: `${h.cities[cityId].name}`, format: formatId,
    manager: m, franchise: null, opened: monthIndex(S), last: null, lifetime: 0
  };
  E.branches.push(b);
  if (m) E.pool = E.pool.filter(p => p !== m);
  if (E.crane.started && !E.crane.bought)
    E.crane.pressure = emClamp(E.crane.pressure - 0.025, 0, 0.34);
  h.note(S, `${f.name} opened in ${b.name}${m ? `, run by ${m.name}` : ' with nobody running it'}. ${emGbp(cost)} in.`, 'good');
  return { ok: true, branch: b };
}

export function emHireManager(S, branchId, managerId, h) {
  const E = S.empire;
  const b = E.branches.find(x => x.id === branchId);
  const m = E.pool.find(p => p.id === managerId);
  if (!b || !m) return { ok: false };
  // A new manager costs a month's wages to bring in, and the old one gets a month's notice
  const cost = m.wage + (b.manager ? b.manager.wage : 0);
  if (S.cash < cost) return { ok: false, reason: 'cash', need: cost };
  S.cash -= cost;
  const old = b.manager;
  b.manager = m;
  E.pool = E.pool.filter(p => p !== m);
  h.note(S, old ? `${m.name} takes over ${b.name} from ${old.name}.` : `${m.name} is running ${b.name}.`, 'good');
  return { ok: true };
}

export const upgradeCost = b => {
  const i = FORMATS.findIndex(f => f.id === b.format);
  const next = FORMATS[i + 1];
  if (!next) return null;
  const now = FORMATS[i];
  return { to: next, cost: Math.round(next.fit + stockCapital(next) - stockCapital(now) - now.fit * 0.3) };
};

export function emUpgradeBranch(S, branchId, h) {
  const E = S.empire;
  const b = E.branches.find(x => x.id === branchId);
  const up = b && upgradeCost(b);
  if (!up || !formatOpen(S, up.to)) return { ok: false, reason: 'locked' };
  if (S.cash < up.cost) return { ok: false, reason: 'cash', need: up.cost };
  S.cash -= up.cost;
  b.format = up.to.id;
  if (b.franchise && !FRANCHISE_BY_MAKE[b.franchise].per[b.format]) b.franchise = null;
  h.note(S, `${b.name} is now a ${up.to.name.toLowerCase()}. ${emGbp(up.cost)}.`, 'good');
  return { ok: true };
}

export function emSellBranch(S, branchId, h) {
  const E = S.empire;
  const b = E.branches.find(x => x.id === branchId);
  if (!b) return { ok: false };
  const f = FORMAT_BY_ID[b.format];
  const back = Math.round(f.fit * 0.45 + stockCapital(f) * 0.9);
  S.cash += back;
  E.branches = E.branches.filter(x => x !== b);
  if (E.crane.started && !E.crane.bought && !E.crane.cities.includes(b.city)) E.crane.cities.push(b.city);
  h.note(S, `Sold ${b.name} for ${emGbp(back)}. Crane had a sign up by the weekend.`, 'bad');
  return { ok: true, back };
}
export const sellBack = b => {
  const f = FORMAT_BY_ID[b.format];
  return Math.round(f.fit * 0.45 + stockCapital(f) * 0.9);
};

export function franchiseFor(S, b, make) {
  const fr = FRANCHISE_BY_MAKE[make];
  if (!fr) return { ok: false, why: 'unknown' };
  if (!chapterAt(S, 'badge')) return { ok: false, why: 'Not yet' };
  if (!fr.per[b.format]) return { ok: false, why: b.format === 'lot' ? 'Needs a showroom' : `${fr.name} will not go in a ${FORMAT_BY_ID[b.format].name.toLowerCase()}` };
  if (S.rep < fr.rep) return { ok: false, why: `Needs ${fr.rep} reputation` };
  const elsewhere = S.empire.branches.some(x => x !== b && x.franchise === make && x.city === b.city);
  if (elsewhere) return { ok: false, why: 'Already in this town' };
  if (S.cash < fr.fee) return { ok: false, why: `${emGbp(fr.fee)} fee`, cash: true };
  return { ok: true };
}

export function emSignFranchise(S, branchId, make, h) {
  const E = S.empire;
  const b = E.branches.find(x => x.id === branchId);
  if (!b) return { ok: false };
  const can = franchiseFor(S, b, make);
  if (!can.ok) return { ok: false, reason: can.why };
  const fr = FRANCHISE_BY_MAKE[make];
  S.cash -= fr.fee;
  b.franchise = make;
  h.note(S, `${fr.name} badge over the door at ${b.name}. ${emGbp(fr.fee)}.`, 'good');
  return { ok: true };
}

export function emBuyHQ(S, id, h) {
  const E = S.empire;
  const item = HQ_BY_ID[id];
  if (!item || E.hq[id] || !hqOpen(S, item)) return { ok: false, reason: 'locked' };
  if (S.cash < item.cost) return { ok: false, reason: 'cash', need: item.cost };
  S.cash -= item.cost;
  E.hq[id] = true;
  if (id === 'marketing' && E.crane.started) E.crane.pressure = emClamp(E.crane.pressure - 0.04, 0, 0.34);
  h.note(S, `${item.name} set up \u2014 ${emGbp(item.cost)}, then ${emGbp(item.monthly)} a month.`, 'good');
  return { ok: true };
}

/** Sells a quarter of the company. The money goes to the business. */
export function emFloatGroup(S, value, h) {
  const E = S.empire;
  if (E.floated || !chapterAt(S, 'float')) return { ok: false, reason: 'locked' };
  if (value < 2.5e7) return { ok: false, reason: 'small' };
  const raised = Math.round(value * 0.25);
  S.cash += raised;
  E.floated = true; E.sharesSold = 0.25;
  h.note(S, `Floated. A quarter of the group sold for ${emGbp(raised)}, all of it into the business.`, 'good');
  return { ok: true, raised };
}

/** What Crane costs, and how much of it new shares could pay for. */
export const cranePrice = S => S.empire.crane.value;
export const shareRoom = (S, value) => S.empire.floated ? Math.round(value * 0.35) : 0;

export function emBuyCrane(S, value, h) {
  const E = S.empire;
  if (E.crane.bought || !chapterAt(S, 'takeover')) return { ok: false, reason: 'locked' };
  const price = cranePrice(S);
  const shares = Math.min(shareRoom(S, value), Math.round(price * 0.5));
  const cashPart = price - shares;
  if (S.cash < cashPart) return { ok: false, reason: 'cash', need: cashPart, shares };
  S.cash -= cashPart;
  E.sharesSold = Math.min(0.9, E.sharesSold + shares / Math.max(1, value + price));
  E.crane.bought = true;
  E.crane.pressure = 0;
  // Forty-one sites, run as their own division: about 0.6% of the price a month
  E.crane.division = Math.round(price * 0.0062);
  h.note(S, `Crane Motor Group is yours: ${emGbp(cashPart)} in cash and ${emGbp(shares)} in new shares.`, 'good');
  return { ok: true, cashPart, shares };
}
