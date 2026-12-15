/* Generates App Store screenshots from the real build.
   Usage: node trace/store/screenshots/capture.js      (server on :8788)
   Output: raw-*.png at 1320x2868, the 6.9" iPhone size Apple asks for. */
const { chromium } = require('playwright');
const path = require('path');

const OUT = __dirname;
const BASE = process.env.BASE || 'http://127.0.0.1:8788/trace/web/';

/** Ordinary play data: times, stars, a streak. Nothing invented that the game
 *  could not produce itself — the times below are within the star targets. */
const SEED = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true, ghost: true },
  missions: { 'trace-clean': { at: Date.now() }, 'trace-fast': { at: Date.now() },
              'trace-daily': { at: Date.now() } },
  courses: {}, ghosts: {},
  purchases: { removeAds: false }, consent: null
};

/** Drags the finger along the live path, optionally stopping part-way. */
async function drag(page, upTo = 1, wobbleEvery = 0) {
  const box = await page.locator('#cv').boundingBox();
  const poly = await page.evaluate(() => window.__game.g.custom.poly.map(q => [q.x, q.y]));
  const m = page.mouse;
  await m.move(box.x + poly[0][0], box.y + poly[0][1]);
  await m.down();
  const end = Math.floor(poly.length * upTo);
  for (let i = 0; i < end; i += 2) {
    const off = wobbleEvery && i % wobbleEvery < 6 ? 11 : 0;
    await m.move(box.x + poly[i][0] + off, box.y + poly[i][1]);
  }
  return { m, poly, box, end };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 440, height: 956 }, deviceScaleFactor: 3,
    hasTouch: true, isMobile: true
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });

  await page.evaluate(seed => {
    const now = Date.now();
    const scores = [948, 902, 877, 840, 812, 788, 754, 731, 702, 668, 640, 611];
    const modes = ['classic', 'precision', 'attack', 'endless', 'course'];
    scores.forEach((sc, i) => seed.runs.push({
      score: sc, metric: 14000 + i * 900, ms: 16000 + i * 700, seed: 2000 + i,
      daily: i % 6 === 0, mode: modes[i % modes.length],
      course: modes[i % modes.length] === 'course' ? 'c3' : null,
      at: now - i * 3.4 * 3600 * 1000
    }));
    // stars on the first two chapters, nothing yet in the third
    // c3 is deliberately left slow: the run captured below beats it, which is
    // what stores the ghost that screenshot 5 needs.
    const times = { c1: 2.31, c2: 1.44, c3: 9.20, c4: 2.92, c5: 3.10, c6: 2.48,
                    c7: 3.90, c8: 4.12, c9: 2.77, c10: 3.52, c11: 5.01, c12: 6.30,
                    c13: 4.88 };
    const stars = { c1: 3, c2: 3, c3: 1, c4: 2, c5: 3, c6: 3,
                    c7: 2, c8: 2, c9: 3, c10: 2, c11: 1, c12: 2, c13: 1 };
    Object.keys(times).forEach(id => {
      seed.courses[id] = { stars: stars[id], best: times[id] * 1000, runs: 2 + (id.length % 3) };
    });
    seed.daily[new Date(now - 864e5).toISOString().slice(0, 10)] = { score: 902, at: now - 864e5 };
    localStorage.setItem('goapps.trace.v1', JSON.stringify(seed));
    localStorage.setItem('goapps.trace.mode', 'classic');
  }, SEED);

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  const shot = n => page.screenshot({ path: path.join(OUT, `raw-${n}.png`) });

  await shot('1-home');

  await page.evaluate(() => window.__game.go('courses'));
  await page.waitForTimeout(800);
  await shot('3-courses');

  await page.evaluate(() => window.__game.go('modes'));
  await page.waitForTimeout(500);
  await shot('6-modes');

  await page.evaluate(() => window.__game.go('records'));
  await page.waitForTimeout(600);
  await shot('7-records');

  // --- a live run, caught part-way with the finger on the line
  await page.evaluate(() => window.__game.go('courses'));
  await page.waitForTimeout(400);
  await page.click('[data-c="c3"]');
  await page.waitForFunction(() => window.__game.g && window.__game.g.started, null, { timeout: 9000 });
  let d = await drag(page, 0.52, 0);
  await page.waitForTimeout(250);
  await shot('2-run');

  // finish it for the result screen, cleanly, so the stars are earned
  for (let i = d.end; i < d.poly.length; i += 2) {
    await d.m.move(d.box.x + d.poly[i][0], d.box.y + d.poly[i][1]);
  }
  const last = d.poly[d.poly.length - 1];
  await d.m.move(d.box.x + last[0], d.box.y + last[1]);
  await d.m.up();
  await page.waitForTimeout(900);
  await shot('4-result');

  // --- the same course again: now there is a ghost to race
  await page.evaluate(() => window.__game.go('courses'));
  await page.waitForTimeout(400);
  await page.click('[data-c="c3"]');
  await page.waitForFunction(() => window.__game.g && window.__game.g.started, null, { timeout: 9000 });
  d = await drag(page, 0.34, 0);
  await page.waitForTimeout(260);
  const ghost = await page.evaluate(() => !!window.__game.g.custom.ghost);
  await shot('5-ghost');
  await d.m.up();

  console.log(ghost ? 'ghost was on screen for shot 5' : 'WARNING: no ghost on shot 5');
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
  console.log('raw screenshots written to', OUT);
  await browser.close();
})();
