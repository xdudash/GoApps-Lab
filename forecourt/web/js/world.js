/* The world the trade happens in: where cars are, what it costs to go and get
   them, and who is selling them. Distances are the spine of the buying game —
   a cheap car four hundred miles away is not a cheap car. */

/** Your base, and everywhere a car can be. `km` is from your base. */
export const CITIES = [
  { id: 'home',   name: 'Ardwick',      km: 0,    size: 1.00 },
  { id: 'ellsby', name: 'Ellsby',       km: 38,   size: 0.72 },
  { id: 'crowe',  name: 'Crowe Bridge', km: 64,   size: 0.68 },
  { id: 'marden', name: 'Marden',       km: 95,   size: 0.88 },
  { id: 'holt',   name: 'Holtwick',     km: 140,  size: 0.80 },
  { id: 'verne',  name: 'Verne',        km: 186,  size: 1.05 },
  { id: 'kirby',  name: 'Kirby Sands',  km: 232,  size: 0.76 },
  { id: 'stram',  name: 'Stramore',     km: 288,  size: 1.12 },
  { id: 'dunfel', name: 'Dunfel',       km: 347,  size: 0.84 },
  { id: 'oster',  name: 'Osterley',     km: 412,  size: 1.18 },
  { id: 'brack',  name: 'Brackenhead',  km: 498,  size: 0.92 },
  { id: 'lindow', name: 'Lindow Vale',  km: 575,  size: 0.70 },
  { id: 'carnow', name: 'Carnow',       km: 663,  size: 1.00 },
  { id: 'thrale', name: 'Thrale',       km: 784,  size: 0.86 },
  { id: 'vossen', name: 'Vossen',       km: 905,  size: 1.08 }
];
export const CITY_BY_ID = Object.fromEntries(CITIES.map(c => [c.id, c]));

/**
 * Six ways to get a car home, and they are genuinely different decisions, not
 * six prices for the same thing. Cheap ways cost you hours or need kit you have
 * to buy first; expensive ways cost nothing but money.
 *
 *   cost(km)  what it costs in money
 *   hours(km) what it costs in game time
 *   needs     an item from the ProShop, or a member of staff, or nothing
 *   youGo     whether you are the one driving: if so, you are not at the pitch
 */
export const PICKUP = [
  {
    id: 'self',  name: 'Drive it back yourself',
    note: 'Train there, drive it home. Costs you the day.',
    cost: km => Math.round(18 + km * 0.14),
    hours: km => Math.max(3, Math.round(km / 62 * 2)),
    needs: null, youGo: true
  },
  {
    id: 'driver', name: 'Send a driver',
    note: 'One of yours goes and fetches it. You stay on the pitch.',
    cost: km => Math.round(34 + km * 0.17),
    hours: km => Math.max(4, Math.round(km / 68 * 2)),
    needs: { staff: 'driver', why: 'Hire a driver in HR' }, youGo: false
  },
  {
    id: 'trailer', name: 'Your own trailer',
    note: 'Cheapest per mile once you own the trailer. Still your day.',
    cost: km => Math.round(12 + km * 0.09),
    hours: km => Math.max(4, Math.round(km / 54 * 2)),
    needs: { item: 'trailer', why: 'Buy a trailer in the ProShop' }, youGo: true
  },
  {
    id: 'transporter', name: 'Your own transporter',
    note: 'Two or three at a time, and nothing is driven on its own wheels.',
    cost: km => Math.round(26 + km * 0.11),
    hours: km => Math.max(5, Math.round(km / 58 * 2)),
    needs: { item: 'transporter', why: 'Buy a transporter in the ProShop' }, youGo: true
  },
  {
    id: 'hired', name: 'Hire a transporter',
    note: 'No kit of your own needed. Someone else drives.',
    cost: km => Math.round(95 + km * 0.28),
    hours: km => Math.max(8, Math.round(km / 46 * 2)),
    needs: null, youGo: false
  },
  {
    id: 'freight', name: 'Freight forwarder',
    note: 'Costs the most and takes the longest. Costs you no time at all.',
    cost: km => Math.round(150 + km * 0.42),
    hours: km => Math.max(16, Math.round(km / 30 * 2)),
    needs: null, youGo: false
  }
];

/** Who you are buying from. The line is what they say when you open the advert. */
export const SELLERS = [
  { id: 'enthusiast', kind: 'Car enthusiast', firm: 0.86, honest: 0.86,
    lines: ['I am only selling because the garage is full. It has been looked after.',
            'Everything on it is documented. I would not let it go cheap.'] },
  { id: 'probate',  kind: 'Family sale', firm: 0.52, honest: 0.72,
    lines: ['It was my father\u2019s. I just want it gone to somebody sensible.',
            'I do not know much about cars. Make me a fair offer.'] },
  { id: 'trader',   kind: 'Small trader', firm: 0.92, honest: 0.42,
    lines: ['Trade price, mate. I know what it is worth.',
            'I have had three calls on it this morning.'] },
  { id: 'upgrader', kind: 'Trading up', firm: 0.64, honest: 0.78,
    lines: ['New one arrives Friday, so it has to go this week.',
            'I would rather it went to a dealer than messed about on the forecourt.'] },
  { id: 'skint',    kind: 'Needs the money', firm: 0.34, honest: 0.68,
    lines: ['I need it sold by the weekend, if I am honest with you.',
            'Nearest offer. I am not going to haggle all day.'] },
  { id: 'fleet',    kind: 'Fleet disposal', firm: 0.80, honest: 0.94,
    lines: ['Ex-contract. Full history, and every fault is on the sheet.',
            'Sold as seen, but the sheet is accurate.'] },
  { id: 'chancer',  kind: 'Private seller', firm: 0.70, honest: 0.30,
    lines: ['Nothing wrong with it at all. Drives like new.',
            'Only selling because I have got two.'] }
];

export const FIRST = ['Yuki', 'Marek', 'Ilona', 'Dermot', 'Saskia', 'Tomas', 'Nadia', 'Ruben',
  'Hana', 'Pavel', 'Elin', 'Gustav', 'Oona', 'Lasse', 'Mira', 'Jonas', 'Tereza', 'Arvo'];
export const LAST = ['Santos', 'Varga', 'Lindqvist', 'Brennan', 'Dvorak', 'Haas', 'Olsen',
  'Kowal', 'Rutten', 'Falk', 'Nemec', 'Aalto', 'Bergmann', 'Soto', 'Keller', 'Novak'];

/** Yearly maintenance on a vehicle you own, charged monthly. */
export const FLEET_UPKEEP = { trailer: 18, transporter: 64 };
