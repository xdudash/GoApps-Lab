/* Draws the app icon with the game's own code.
 *
 * The car on the icon is drawn by art.js, from a real car made by cars.js, so
 * the icon cannot drift away from what the game looks like: change the way
 * cars are drawn and the icon changes with it.
 *
 *   node tools/icon.mjs
 */

import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const URL = process.env.FORECOURT_URL || 'http://127.0.0.1:8788/forecourt/web/';
const out = path.join(here, '..', 'ios', 'Forecourt', 'Assets.xcassets',
                      'AppIcon.appiconset', 'icon-1024.png');

const browser = await chromium.launch();
const page = await (await browser.newContext({
  viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1
})).newPage();
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);

await page.evaluate(async () => {
  const { drawCar } = await import('./js/art.js');
  const { makeCar } = await import('./js/cars.js');
  document.body.innerHTML = '<canvas id="ic" width="1024" height="1024"></canvas>';
  document.body.style.margin = '0';
  const c = document.getElementById('ic').getContext('2d');

  // The brand colour, flat, across the whole field. An icon is looked at
  // mostly at sixty pixels on a crowded home screen, where one strong colour
  // and one clear shape beat any amount of detail — and a flat field carries
  // no banding when the file is compressed.
  c.fillStyle = '#F2591F';
  c.fillRect(0, 0, 1024, 1024);

  // the ground the car stands on
  c.fillStyle = 'rgba(255,255,255,.14)';
  c.beginPath(); c.ellipse(512, 760, 430, 46, 0, 0, Math.PI * 2); c.fill();

  // one car, drawn by the game
  let r = 20250101;
  const rng = () => (r = (r * 48271) % 2147483647) / 2147483647;
  let car = null;
  for (let i = 0; i < 200; i++) {
    const c2 = makeCar(rng, { year: 2024, monthFraction: 0.2 }, { segment: 'family' });
    // a bright one, and a clean one: the icon is the best car on the pitch
    if (c2.colour.hex && c2.faults.length === 0) { car = c2; break; }
    if (!car) car = c2;
  }
  // a pale car on the orange: the silhouette has to survive being sixty
  // pixels wide, and a dark car on a dark field does not
  car.colour = { name: 'Cream', hex: '#FBF6EC', shade: 0.30 };
  car.faults = []; car.knownFaults = []; car.disclosed = [];
  car.kit = [...new Set([...(car.kit || []), 'alloys'])];
  drawCar(c, car, { x: 18, y: 318, w: 988, h: 470 }, [], { valeted: true });

  // the price ticket, which is the other half of the job
  c.save();
  c.translate(618, 150);
  c.rotate(-0.08);
  c.fillStyle = '#171511';
  c.beginPath(); c.roundRect(0, 0, 290, 190, 38); c.fill();
  c.fillStyle = 'rgba(255,255,255,.92)';
  c.beginPath(); c.arc(52, 52, 19, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff';
  c.font = '800 124px ui-sans-serif, system-ui, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('\u00a3', 168, 104);
  c.restore();
});

await page.waitForTimeout(300);
const buf = await page.locator('#ic').screenshot();
fs.writeFileSync(out, buf);
console.log('icon written:', out, Math.round(buf.length / 1024) + ' KB');
await browser.close();
