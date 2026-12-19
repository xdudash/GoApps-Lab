/* The line under a car's name: "Gen 2 \u00b7 1.6 TDCX \u00b7 Diesel \u00b7 110 hp".

   None of this is stored on the model, because thirty-eight models times four
   generations times five engines is not a table anybody should maintain by
   hand. It is derived from what the car already is — its segment, its list
   price, its year — so every car has a coherent spec and no two bracket-mates
   read identically. */

import { SEGMENTS } from './data.js';

const ENGINE_CODES = ['TDCX', 'VTX', 'eCore', 'TSG', 'HDM', 'GDR', 'Si', 'CRD'];

/** Petrol, diesel, hybrid or electric — weighted by segment and by year. */
export function fuelOf(car) {
  const seg = car.model.seg, y = car.year;
  if (seg === 'ev') return 'Electric';
  const h = hash(car.id * 7 + car.year);
  if (y >= 2016 && h % 100 < 14) return 'Hybrid';
  // big and heavy went diesel for a long while, and then stopped
  const dieselish = seg === 'suv' || seg === 'van' || seg === 'estate' || seg === 'exec';
  const window = y >= 2004 && y <= 2019;
  const chance = (dieselish ? 62 : 26) * (window ? 1 : 0.35);
  return h % 100 < chance ? 'Diesel' : 'Petrol';
}

/** Litres: small cars small engines, and everything shrank after about 2014. */
export function litresOf(car) {
  if (fuelOf(car) === 'Electric') return null;
  const base = { city: 1.0, family: 1.6, estate: 1.8, exec: 2.4, suv: 2.0,
                 sports: 2.6, van: 2.0, ev: 0 }[car.model.seg] || 1.6;
  const rich = Math.min(0.9, car.model.list / 60000) * 0.8;
  const downsize = car.year >= 2014 ? -0.3 : 0;
  const jitter = (hash(car.id * 13) % 5 - 2) * 0.1;
  return Math.max(0.9, Math.round((base + rich + downsize + jitter) * 10) / 10);
}

/** Power, which follows the engine and the money. */
export function powerOf(car) {
  const fuel = fuelOf(car), l = litresOf(car);
  if (fuel === 'Electric') {
    // a small electric car is still a small car, whatever the battery costs
    const roof = { city: 150, family: 220, estate: 240, exec: 400, suv: 320,
                   sports: 480, van: 200, ev: 260 }[car.model.seg] || 240;
    return Math.min(roof, Math.round((95 + car.model.list / 300) * car.trim.mult / 5) * 5);
  }
  const perLitre = fuel === 'Diesel' ? 58 : fuel === 'Hybrid' ? 70 : 66;
  const modern = 1 + Math.max(0, car.year - 2004) * 0.009;
  const jitter = 1 + (hash(car.id * 17) % 9 - 4) * 0.012;
  return Math.round(l * perLitre * modern * car.trim.mult * jitter / 5) * 5;
}

/** Which generation of the model this is — older cars are earlier ones. */
export function genOf(car) {
  const life = Math.max(1, car.model.to - car.model.from);
  const through = (car.year - car.model.from) / life;
  return 1 + Math.min(3, Math.floor(through * 3.4));
}

export function gearboxOf(car) {
  const h = hash(car.id * 23 + car.year);
  if (fuelOf(car) === 'Electric') return 'Automatic';
  const autoish = car.model.list > 30000 || car.year >= 2018 ? 56 : 24;
  return h % 100 < autoish ? 'Automatic' : 'Manual';
}

export function driveOf(car) {
  const seg = car.model.seg;
  if (seg === 'suv' && hash(car.id * 29) % 100 < 58) return '4WD';
  if (seg === 'sports' && hash(car.id * 29) % 100 < 36) return 'RWD';
  return 'FWD';
}

/** The code on the bootlid: "1.6 TDCX", "e-Drive 58". */
export function engineName(car) {
  const fuel = fuelOf(car);
  if (fuel === 'Electric') return `e-Drive ${Math.round(powerOf(car) / 4) * 2}`;
  const code = ENGINE_CODES[hash(car.id * 31 + car.model.list) % ENGINE_CODES.length];
  return `${litresOf(car).toFixed(1)} ${code}`;
}

/** The whole line, as it appears under the name. */
export function specLine(car) {
  const bits = [`Gen ${genOf(car)}`, engineName(car), fuelOf(car), `${powerOf(car)} hp`];
  return bits.join(' \u00b7 ');
}

/** The short version, for a list. */
export const shortSpec = car =>
  `Gen ${genOf(car)} ${engineName(car)} \u00b7 ${car.colour.name}`;

/** Running costs a buyer would ask about: more power and more weight cost more. */
export function runningCost(car) {
  const fuel = fuelOf(car);
  const mult = fuel === 'Electric' ? 0.38 : fuel === 'Hybrid' ? 0.62
             : fuel === 'Diesel' ? 0.84 : 1;
  const size = SEGMENTS[car.model.seg] ? 1 : 1;
  return Math.round((22 + powerOf(car) * 0.42) * mult * size);
}

/** A small, stable hash so a car's spec never changes between renders. */
function hash(n) {
  n = (n ^ 61) ^ (n >>> 16);
  n = n + (n << 3); n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d);
  return Math.abs(n ^ (n >>> 15));
}
