/* What is actually fitted to a car. Equipment is the difference between two
   otherwise identical cars on the same forecourt, and buyers notice it — so it
   is worth money, it is worth listing, and some of it you can fit yourself once
   you have a workshop. */

/**
 * `v` is what it adds, as a fraction of the car's base value.
 * `from` is the first year it is commonly fitted, so a 2004 car cannot have
 * a reversing camera and a 2022 one almost certainly has Bluetooth.
 * `rare` is how unusual it is at the time, which decides how often it appears.
 * `fit` is what it costs to retrofit in your own workshop, or null if you cannot.
 */
export const KIT = [
  /* ---------------------------------------------------------- comfort */
  { id: 'elecwin', g: 'comfort', name: 'Power Windows',       v: 0.004, from: 1998, rare: 0.10, fit: null },
  { id: 'central', g: 'comfort', name: 'Central Locking',     v: 0.004, from: 1998, rare: 0.12, fit: null },
  { id: 'psteer',  g: 'comfort', name: 'Power Steering',      v: 0.004, from: 1998, rare: 0.08, fit: null },
  { id: 'aircon',  g: 'comfort', name: 'Air Conditioning',    v: 0.022, from: 2000, rare: 0.34, fit: null },
  { id: 'climate', g: 'comfort', name: 'Climate Control',     v: 0.028, from: 2006, rare: 0.52, fit: null },
  { id: 'cruise',  g: 'comfort', name: 'Cruise Control',      v: 0.016, from: 2004, rare: 0.48, fit: 180 },
  { id: 'heseat',  g: 'comfort', name: 'Heated Seats',        v: 0.024, from: 2006, rare: 0.58, fit: 320 },
  { id: 'leather', g: 'comfort', name: 'Leather Interior',    v: 0.042, from: 2002, rare: 0.70, fit: null },
  { id: 'trip',    g: 'comfort', name: 'Trip Computer',       v: 0.006, from: 2004, rare: 0.30, fit: null },
  { id: 'armrest', g: 'comfort', name: 'Armrest',             v: 0.003, from: 2000, rare: 0.26, fit: 60 },
  { id: 'keyless', g: 'comfort', name: 'Keyless Entry',       v: 0.020, from: 2012, rare: 0.60, fit: null },
  { id: 'sunroof', g: 'comfort', name: 'Panoramic Roof',      v: 0.038, from: 2008, rare: 0.78, fit: null },

  /* ----------------------------------------------------------- safety */
  { id: 'abs',     g: 'safety',  name: 'ABS',                 v: 0.005, from: 1998, rare: 0.10, fit: null },
  { id: 'airbag',  g: 'safety',  name: 'Driver & Passenger Airbags', v: 0.006, from: 1999, rare: 0.14, fit: null },
  { id: 'sideair', g: 'safety',  name: 'Side Airbags',        v: 0.008, from: 2003, rare: 0.36, fit: null },
  { id: 'esp',     g: 'safety',  name: 'ESP',                 v: 0.010, from: 2005, rare: 0.40, fit: null },
  { id: 'immob',   g: 'safety',  name: 'Immobiliser',         v: 0.006, from: 2000, rare: 0.22, fit: 140 },
  { id: 'isofix',  g: 'safety',  name: 'ISOFIX',              v: 0.006, from: 2004, rare: 0.30, fit: null },
  { id: 'psensor', g: 'safety',  name: 'Parking Sensors',     v: 0.016, from: 2007, rare: 0.52, fit: 210 },
  { id: 'camera',  g: 'safety',  name: 'Rear-View Camera',    v: 0.026, from: 2012, rare: 0.62, fit: 290 },
  { id: 'lane',    g: 'safety',  name: 'Lane Assist',         v: 0.022, from: 2015, rare: 0.66, fit: null },
  { id: 'aeb',     g: 'safety',  name: 'Autonomous Braking',  v: 0.030, from: 2016, rare: 0.70, fit: null },

  /* ------------------------------------------------------- multimedia */
  { id: 'blue',    g: 'media',   name: 'Bluetooth',           v: 0.010, from: 2008, rare: 0.26, fit: 120 },
  { id: 'hands',   g: 'media',   name: 'Hands-Free System',   v: 0.010, from: 2009, rare: 0.40, fit: 150 },
  { id: 'usb',     g: 'media',   name: 'USB Port',            v: 0.005, from: 2010, rare: 0.22, fit: 70 },
  { id: 'nav',     g: 'media',   name: 'Navigation System',   v: 0.032, from: 2006, rare: 0.64, fit: 380 },
  { id: 'dab',     g: 'media',   name: 'DAB Radio',           v: 0.008, from: 2010, rare: 0.44, fit: 110 },
  { id: 'carplay', g: 'media',   name: 'Phone Mirroring',     v: 0.024, from: 2016, rare: 0.54, fit: 260 },
  { id: 'hifi',    g: 'media',   name: 'Upgraded Speakers',   v: 0.026, from: 2004, rare: 0.74, fit: 340 },

  /* ----------------------------------------------------------- extras */
  { id: 'alloys',  g: 'extras',  name: 'Alloy Wheels',        v: 0.018, from: 2000, rare: 0.44, fit: 400 },
  { id: 'tow',     g: 'extras',  name: 'Tow Hitch',           v: 0.014, from: 1998, rare: 0.68, fit: 290 },
  { id: 'nonsmoke',g: 'extras',  name: 'Non-Smoker Vehicle',  v: 0.012, from: 1998, rare: 0.40, fit: null },
  { id: 'history', g: 'extras',  name: 'Full Service History',v: 0.046, from: 1998, rare: 0.56, fit: null },
  { id: 'twokeys', g: 'extras',  name: 'Two Keys',            v: 0.008, from: 1998, rare: 0.34, fit: 150 },
  { id: 'winter',  g: 'extras',  name: 'Winter Wheels',       v: 0.020, from: 2002, rare: 0.80, fit: 450 },
  { id: 'spare',   g: 'extras',  name: 'Full-Size Spare',     v: 0.007, from: 1998, rare: 0.60, fit: 120 },
  { id: 'warranty',g: 'extras',  name: 'Balance of Warranty', v: 0.040, from: 2014, rare: 0.86, fit: null }
];

export const KIT_BY_ID = Object.fromEntries(KIT.map(k => [k.id, k]));
export const GROUPS = [
  { id: 'comfort', name: 'Comfort' },
  { id: 'safety',  name: 'Safety' },
  { id: 'media',   name: 'Multimedia' },
  { id: 'extras',  name: 'Extras' }
];

/**
 * Picks what a given car actually has. A newer, higher-trimmed, pricier car
 * carries more: `lift` is how far above the ordinary this one is specified.
 */
export function fitKit(rng, year, trimMult, listPrice) {
  const lift = Math.min(0.80,
      (trimMult - 0.94) * 1.5                              // the trim
    + Math.min(0.28, listPrice / 140000)                   // the price bracket
    + (year - 2004) * 0.009);                              // the decade
  // `rare` is the share of cars of the day that went without it, so (1 - rare)
  // is the plain chance of finding it. Raising that chance to a power turns one
  // number into the whole curve: a well-specified car (high lift, low exponent)
  // keeps the unusual things, a poverty-spec one loses everything but the basics.
  const exponent = Math.max(0.35, 2.3 - lift * 2.4);
  const on = [];
  for (const k of KIT) {
    if (year < k.from) continue;
    if (rng() < Math.pow(1 - k.rare, exponent)) on.push(k.id);
  }
  return on;
}

/** What the fitted equipment is worth, as a multiplier on the base value. */
export function kitFactor(ids) {
  let add = 0;
  for (const id of ids) { const k = KIT_BY_ID[id]; if (k) add += k.v; }
  // The twentieth gadget is worth far less than the first, and no amount of
  // equipment turns a cheap car into an expensive one: the curve flattens out
  // a little under a fifth.
  return 1 + 0.19 * (1 - Math.exp(-add / 0.19));
}

/** What a buyer would call out as worth having, best first. */
export function headlineKit(ids, n = 3) {
  return ids.map(id => KIT_BY_ID[id]).filter(Boolean)
    .sort((a, b) => b.v - a.v).slice(0, n).map(k => k.name);
}

/** What you could still fit yourself, given a workshop. */
export function retrofittable(ids, year) {
  return KIT.filter(k => k.fit && year >= k.from && !ids.includes(k.id));
}
