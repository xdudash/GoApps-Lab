// Forecourt — the world: segments, marques, models, faults, buyers.
//
// Every marque here is invented. The point is not to dodge trademarks for its
// own sake: a made-up marque can be given a *character* — reliable but dull,
// fast and fragile, cheap to buy and ruinous to fix — and the player learns
// those characters by losing money on them. Real badges would carry the
// player's existing opinions instead of the ones the game teaches.

/* ------------------------------------------------------------- segments */
/** demand: baseline share of buyers. dep: yearly depreciation. */
export const SEGMENTS = {
  city:   { name: 'City car',   demand: 1.15, dep: 0.155, labour: 0.85, band: [1200, 9000] },
  family: { name: 'Family',     demand: 1.30, dep: 0.150, labour: 1.00, band: [2000, 18000] },
  estate: { name: 'Estate',     demand: 0.85, dep: 0.145, labour: 1.05, band: [2500, 21000] },
  exec:   { name: 'Executive',  demand: 0.70, dep: 0.185, labour: 1.35, band: [4000, 42000] },
  suv:    { name: 'SUV',        demand: 1.05, dep: 0.160, labour: 1.20, band: [4000, 46000] },
  sports: { name: 'Sports',     demand: 0.45, dep: 0.170, labour: 1.55, band: [6000, 68000] },
  van:    { name: 'Van',        demand: 0.60, dep: 0.140, labour: 1.10, band: [3000, 26000] },
  ev:     { name: 'Electric',   demand: 0.80, dep: 0.205, labour: 1.30, band: [6000, 52000] }
};

export const SEGMENT_IDS = Object.keys(SEGMENTS);

/* -------------------------------------------------------------- marques */
/**
 * prestige  — how much the badge adds to what a buyer will pay
 * reliability — how often it arrives with something expensive wrong
 * parts     — multiplier on every repair bill
 * dep       — multiplier on depreciation
 * appeal    — multiplier on how often buyers ask about it
 */
export const MARQUES = {
  daiko:   { name: 'Daiko',   country: 'JP', prestige: 0.38, reliability: 0.92, parts: 0.80, dep: 0.92, appeal: 1.15 },
  wolka:   { name: 'Wolka',   country: 'CZ', prestige: 0.22, reliability: 0.72, parts: 0.72, dep: 1.05, appeal: 1.05 },
  fennic:  { name: 'Fennic',  country: 'FR', prestige: 0.34, reliability: 0.56, parts: 0.95, dep: 1.08, appeal: 0.98 },
  kestrel: { name: 'Kestrel', country: 'UK', prestige: 0.46, reliability: 0.58, parts: 1.05, dep: 1.04, appeal: 1.00 },
  halvard: { name: 'Halvard', country: 'SE', prestige: 0.62, reliability: 0.78, parts: 1.22, dep: 1.00, appeal: 0.92 },
  brecken: { name: 'Brecken', country: 'DE', prestige: 0.78, reliability: 0.70, parts: 1.38, dep: 0.96, appeal: 1.10 },
  arden:   { name: 'Arden',   country: 'DE', prestige: 0.74, reliability: 0.66, parts: 1.42, dep: 0.98, appeal: 1.05 },
  avanti:  { name: 'Avanti',  country: 'IT', prestige: 0.84, reliability: 0.42, parts: 1.62, dep: 1.12, appeal: 0.88 },
  mirado:  { name: 'Mirado',  country: 'ES', prestige: 0.30, reliability: 0.64, parts: 0.86, dep: 1.06, appeal: 1.02 },
  norvel:  { name: 'Norvel',  country: 'US', prestige: 0.52, reliability: 0.54, parts: 1.14, dep: 1.14, appeal: 0.90 },
  tessara: { name: 'Tessara', country: 'US', prestige: 0.72, reliability: 0.50, parts: 1.70, dep: 1.18, appeal: 1.12 },
  sunjo:   { name: 'Sunjo',   country: 'KR', prestige: 0.40, reliability: 0.84, parts: 0.84, dep: 0.98, appeal: 1.08 }
};

export const MARQUE_IDS = Object.keys(MARQUES);

/* --------------------------------------------------------------- models */
/** marque, name, segment, first/last year, list price when new. */
export const MODELS = [
  // city
  { m: 'daiko',   n: 'Pico',     seg: 'city',   from: 2009, to: 2022, list: 11500 },
  { m: 'wolka',   n: 'Minor',    seg: 'city',   from: 2008, to: 2021, list: 9800 },
  { m: 'fennic',  n: 'Bijou',    seg: 'city',   from: 2010, to: 2023, list: 12900 },
  { m: 'mirado',  n: 'Pepita',   seg: 'city',   from: 2011, to: 2024, list: 12200 },
  { m: 'sunjo',   n: 'Dot',      seg: 'city',   from: 2013, to: 2024, list: 13400 },

  // family
  { m: 'daiko',   n: 'Civera',   seg: 'family', from: 2007, to: 2023, list: 19500 },
  { m: 'wolka',   n: 'Rapida',   seg: 'family', from: 2009, to: 2024, list: 17800 },
  { m: 'kestrel', n: 'Harrier',  seg: 'family', from: 2006, to: 2020, list: 20400 },
  { m: 'fennic',  n: 'Alize',    seg: 'family', from: 2008, to: 2022, list: 19100 },
  { m: 'sunjo',   n: 'Meridian', seg: 'family', from: 2012, to: 2025, list: 21200 },
  { m: 'brecken', n: 'Kuro',     seg: 'family', from: 2010, to: 2024, list: 26800 },

  // estate
  { m: 'halvard', n: 'Vagn',     seg: 'estate', from: 2007, to: 2022, list: 28400 },
  { m: 'kestrel', n: 'Drover',   seg: 'estate', from: 2008, to: 2021, list: 23600 },
  { m: 'brecken', n: 'Kuro SW',  seg: 'estate', from: 2011, to: 2024, list: 29900 },
  { m: 'fennic',  n: 'Brise',    seg: 'estate', from: 2009, to: 2023, list: 22100 },

  // exec
  { m: 'brecken', n: 'Sieben',   seg: 'exec',   from: 2008, to: 2023, list: 44500 },
  { m: 'arden',   n: 'Konsul',   seg: 'exec',   from: 2007, to: 2022, list: 47200 },
  { m: 'halvard', n: 'Regent',   seg: 'exec',   from: 2009, to: 2021, list: 39800 },
  { m: 'norvel',  n: 'Senator',  seg: 'exec',   from: 2010, to: 2020, list: 36500 },
  { m: 'avanti',  n: 'Nobile',   seg: 'exec',   from: 2011, to: 2023, list: 58000 },

  // suv
  { m: 'daiko',   n: 'Terra',    seg: 'suv',    from: 2010, to: 2024, list: 27600 },
  { m: 'kestrel', n: 'Moorland', seg: 'suv',    from: 2007, to: 2022, list: 33400 },
  { m: 'arden',   n: 'Alpin',    seg: 'suv',    from: 2011, to: 2025, list: 46800 },
  { m: 'sunjo',   n: 'Summit',   seg: 'suv',    from: 2013, to: 2025, list: 29400 },
  { m: 'norvel',  n: 'Ranger X', seg: 'suv',    from: 2009, to: 2023, list: 38200 },
  { m: 'mirado',  n: 'Sierra',   seg: 'suv',    from: 2012, to: 2024, list: 25900 },

  // sports
  { m: 'avanti',  n: 'Furia',    seg: 'sports', from: 2008, to: 2022, list: 72000 },
  { m: 'brecken', n: 'Sieben C', seg: 'sports', from: 2010, to: 2023, list: 58600 },
  { m: 'norvel',  n: 'Comet',    seg: 'sports', from: 2007, to: 2021, list: 41500 },
  { m: 'daiko',   n: 'Zenka',    seg: 'sports', from: 2009, to: 2020, list: 33800 },

  // van
  { m: 'fennic',  n: 'Cargo',    seg: 'van',    from: 2007, to: 2023, list: 24600 },
  { m: 'wolka',   n: 'Porter',   seg: 'van',    from: 2008, to: 2024, list: 21900 },
  { m: 'brecken', n: 'Lastwagen',seg: 'van',    from: 2009, to: 2024, list: 31200 },

  // ev
  { m: 'tessara', n: 'Volt S',   seg: 'ev',     from: 2015, to: 2025, list: 48900 },
  { m: 'tessara', n: 'Volt C',   seg: 'ev',     from: 2018, to: 2025, list: 36400 },
  { m: 'daiko',   n: 'Pico-e',   seg: 'ev',     from: 2017, to: 2025, list: 26800 },
  { m: 'sunjo',   n: 'Lumen',    seg: 'ev',     from: 2019, to: 2025, list: 33900 },
  { m: 'fennic',  n: 'Zephyr e', seg: 'ev',     from: 2018, to: 2025, list: 31500 }
];

/* --------------------------------------------------------------- trims */
export const TRIMS = [
  { id: 'base',  name: 'Base',    mult: 0.94, weight: 3 },
  { id: 'mid',   name: 'SE',      mult: 1.00, weight: 4 },
  { id: 'high',  name: 'Sport',   mult: 1.09, weight: 2 },
  { id: 'lux',   name: 'Premium', mult: 1.16, weight: 1 }
];

/** `hex` is the paint; `shade` is the same paint in shadow, for the lower
 *  body and the wheel arches. Both are used by the car drawing in art.js. */
export const COLOURS = [
  { name: 'White',   mult: 1.00, weight: 5, hex: '#E8EAEF', shade: '#AFB5C2' },
  { name: 'Black',   mult: 1.02, weight: 5, hex: '#23262E', shade: '#14161B' },
  { name: 'Silver',  mult: 0.99, weight: 4, hex: '#B9BFC9', shade: '#868D99' },
  { name: 'Grey',    mult: 1.01, weight: 4, hex: '#6E7682', shade: '#4A5059' },
  { name: 'Blue',    mult: 1.00, weight: 3, hex: '#2F62B8', shade: '#1D3F7B' },
  { name: 'Red',     mult: 0.98, weight: 2, hex: '#C03535', shade: '#7E2121' },
  { name: 'Green',   mult: 0.95, weight: 1, hex: '#2E7D5B', shade: '#1C523B' },
  { name: 'Brown',   mult: 0.91, weight: 1, hex: '#7A5533', shade: '#4F3620' },
  { name: 'Yellow',  mult: 0.90, weight: 1, hex: '#D8A62A', shade: '#96701A' }
];

/* --------------------------------------------------------------- faults */
/**
 * hit     — fraction of the car's value a buyer knocks off if they know
 * cost    — base repair bill before marque parts and segment labour
 * days    — workshop days
 * hidden  — chance it is NOT obvious on a walk-round
 * severity— 'cosmetic' | 'wear' | 'mechanical' | 'serious'
 * ev      — only on electric cars; noEv — never on electric cars
 */
export const FAULTS = [
  { id: 'kerbed',   name: 'Kerbed alloys',       hit: 0.012, cost: 180,  days: 0.5, hidden: 0.05, severity: 'cosmetic' },
  { id: 'dent',     name: 'Door dent',           hit: 0.018, cost: 260,  days: 0.5, hidden: 0.05, severity: 'cosmetic' },
  { id: 'scuff',    name: 'Bumper scuffs',       hit: 0.013, cost: 190,  days: 0.5, hidden: 0.05, severity: 'cosmetic' },
  { id: 'interior', name: 'Tired interior',      hit: 0.020, cost: 240,  days: 1.0, hidden: 0.15, severity: 'cosmetic' },
  { id: 'paint',    name: 'Mismatched panel',    hit: 0.030, cost: 520,  days: 1.5, hidden: 0.30, severity: 'cosmetic' },
  { id: 'tyres',    name: 'Tyres on the limit',  hit: 0.022, cost: 390,  days: 0.5, hidden: 0.20, severity: 'wear' },
  { id: 'brakes',   name: 'Brakes worn',         hit: 0.028, cost: 430,  days: 0.5, hidden: 0.45, severity: 'wear' },
  { id: 'aircon',   name: 'Air conditioning dead', hit: 0.026, cost: 380, days: 1.0, hidden: 0.55, severity: 'wear' },
  { id: 'battery',  name: 'Weak 12V battery',    hit: 0.010, cost: 140,  days: 0.5, hidden: 0.40, severity: 'wear' },
  { id: 'service',  name: 'Service overdue',     hit: 0.018, cost: 260,  days: 0.5, hidden: 0.50, severity: 'wear' },
  { id: 'suspension', name: 'Suspension knock',  hit: 0.042, cost: 680,  days: 1.5, hidden: 0.55, severity: 'mechanical' },
  { id: 'clutch',   name: 'Clutch slipping',     hit: 0.070, cost: 1150, days: 2.0, hidden: 0.60, severity: 'mechanical', noEv: true },
  { id: 'dmf',      name: 'Dual-mass flywheel',  hit: 0.075, cost: 1280, days: 2.0, hidden: 0.70, severity: 'mechanical', noEv: true },
  { id: 'cambelt',  name: 'Cambelt overdue',     hit: 0.045, cost: 720,  days: 1.0, hidden: 0.75, severity: 'mechanical', noEv: true },
  { id: 'dpf',      name: 'DPF clogged',         hit: 0.060, cost: 980,  days: 1.5, hidden: 0.70, severity: 'mechanical', noEv: true },
  { id: 'turbo',    name: 'Turbo failing',       hit: 0.105, cost: 1850, days: 2.5, hidden: 0.72, severity: 'serious', noEv: true },
  { id: 'gearbox',  name: 'Gearbox on the way out', hit: 0.145, cost: 2600, days: 3.5, hidden: 0.74, severity: 'serious', noEv: true },
  { id: 'headgasket', name: 'Head gasket',       hit: 0.160, cost: 2950, days: 4.0, hidden: 0.80, severity: 'serious', noEv: true },
  { id: 'rust',     name: 'Structural rust',     hit: 0.130, cost: 2200, days: 3.0, hidden: 0.55, severity: 'serious' },
  { id: 'electrics',name: 'Electrical gremlins', hit: 0.055, cost: 820,  days: 1.5, hidden: 0.68, severity: 'mechanical' },
  { id: 'evbatt',   name: 'Battery health poor', hit: 0.185, cost: 4200, days: 3.0, hidden: 0.78, severity: 'serious', ev: true },
  { id: 'charger',  name: 'Onboard charger fault', hit: 0.090, cost: 1650, days: 2.0, hidden: 0.72, severity: 'serious', ev: true }
];

export const FAULT_BY_ID = Object.fromEntries(FAULTS.map(f => [f.id, f]));

/* --------------------------------------------------------------- buyers */
/**
 * Buyers are not a difficulty slider. Each one wants a different thing, and
 * the player's job is to work out which one is standing in front of them.
 *
 * pay      — multiplier on fair retail they will go to at the very most
 * patience — how many rounds of haggling before they walk
 * nose     — how likely they are to spot or ask about an undisclosed fault
 * talk     — how hard they push on the first offer
 */
export const BUYERS = [
  { id: 'family',   name: 'Young family',   finance: 0.52, pay: 1.04, patience: 3, nose: 0.45, talk: 0.90, line: 'Needs to be safe, and it needs to be today.' },
  { id: 'bargain',  name: 'Bargain hunter', finance: 0.44, pay: 0.96, patience: 5, nose: 0.60, talk: 0.72, line: 'I have seen three others this week.' },
  { id: 'enthusiast', name: 'Enthusiast',   finance: 0.22, pay: 1.12, patience: 2, nose: 0.85, talk: 0.95, line: 'I know these cars. I know what they go wrong with.' },
  { id: 'firsttime', name: 'First car',     finance: 0.68, pay: 1.07, patience: 2, nose: 0.20, talk: 0.97, line: 'My dad said to ask about the service history.' },
  { id: 'trader',   name: 'Trade buyer',    finance: 0.0, pay: 0.86, patience: 4, nose: 0.90, talk: 0.62, line: 'Trade price or I am wasting both our time.' },
  { id: 'business', name: 'Business buyer', finance: 0.4, pay: 1.09, patience: 2, nose: 0.40, talk: 0.93, line: 'If the paperwork is clean I will take it now.' },
  { id: 'cash',     name: 'Cash buyer',     finance: 0.0, pay: 0.99, patience: 3, nose: 0.50, talk: 0.80, line: 'Cash, today, no finance nonsense.' },
  { id: 'tyre',     name: 'Tyre kicker',    finance: 0.3, pay: 0.90, patience: 6, nose: 0.55, talk: 0.68, line: 'Just looking, really.' }
];

/* ------------------------------------------------------------ city names */
export const DISTRICTS = [
  { id: 'yard',    name: 'The old yard',    slots: 3,  rent: 22,  footfall: 0.86, cost: 0 },
  { id: 'arches',  name: 'Railway arches',  slots: 6,  rent: 58,  footfall: 0.92, cost: 12000 },
  { id: 'retail',  name: 'Retail park',     slots: 11, rent: 140, footfall: 1.18, cost: 46000 },
  { id: 'highroad',name: 'High road',       slots: 18, rent: 290, footfall: 1.42, cost: 128000 },
  { id: 'flagship',name: 'Flagship showroom', slots: 28, rent: 520, footfall: 1.70, cost: 310000 }
];
