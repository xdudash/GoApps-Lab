/* Generates App Store screenshots from the real build.
   Usage: node pour/store/screenshots/capture.js      (server on :8788)
   Output: raw-*.png at 1320x2868, the 6.9" iPhone size Apple asks for. */
const { chromium } = require('playwright');
const path = require('path');

const OUT = __dirname;
const BASE = process.env.BASE || 'http://127.0.0.1:8788/pour/web/';

const SEED = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true, showTarget: true },
  missions: { 'pour-exact': { at: Date.now() }, 'pour-steady': { at: Date.now() },
              'pour-daily': { at: Date.now() } },
  challenges: {},
  purchases: { removeAds: false }, consent: null
};

/**
 * Holds the pointer for a given time, computed from the game's own flow curve
 * so the pour on screen is a real one: `missBy` is how many milliseconds late
 * the release is, which is exactly what the game then reports.
 */
async function pour(page, missBy, stopAt) {
  const hold = await page.evaluate(() => {
    const g = window.__game.g;
    const p = g.custom.pours[g.custom.pours.length - 1];
    const rate = (f, t) => f.base * (1 - Math.exp(-t / f.tau)) *
                 (1 + f.amp * Math.sin(2 * Math.PI * t / f.period + f.phase));
    let v = p.start || 0, t = 0;
    for (; t < 30000; t += 4) {
      const n = v + rate(p.flow, t) * 4 / 1000;
      if (n + rate(p.flow, t) * p.flow.tail / 2000 >= p.target) break;
      v = n;
    }
    return t;
  });
  const box = await page.locator('#cv').boundingBox();
  const m = page.mouse;
  await m.move(box.x + box.width / 2, box.y + box.height * 0.3);
  await m.down();
  if (stopAt) {
    // Pause mid-pour for the action shot, and hand back a release that waits
    // on the game's own clock. Sleeping for the remainder would be wrong: a
    // screenshot at 3x takes a few hundred milliseconds, and those land in the
    // pour, turning a 30 ms miss into a 470 ms one.
    await page.waitForTimeout(hold * stopAt);
    return {
      m,
      release: async () => {
        await page.waitForFunction(
          want => {
            const g = window.__game.g;
            return !g || g.custom.state !== 'pouring' || (g.now - g.custom.holdStart) >= want;
          }, hold + missBy, { timeout: 20000, polling: 16 });
        await m.up();
      }
    };
  }
  await page.waitForTimeout(hold + missBy);
  await m.up();
  return { m, release: async () => {} };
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
    // Real play wanders. The home screen charts one mode at a time, so each
    // mode needs its own wandering series — a single global sequence left the
    // per-mode chart a tidy straight line, which reads as invented.
    const byMode = {
      classic:  [742, 806, 771, 848, 812, 884, 921],
      blind:    [648, 712, 690, 764, 846],
      topup:    [702, 758, 735, 821, 902],
      survival: [500, 625, 563, 688, 788],
      attack:   [611, 688, 657, 742, 864]
    };
    let k = 0;
    Object.entries(byMode).forEach(([mode, list]) => {
      list.forEach((sc, i) => {
        seed.runs.push({
          score: sc, metric: 3.1 + (list.length - i) * 0.7,
          ms: 38000 + i * 1500, seed: 5000 + k,
          daily: mode === 'classic' && i % 3 === 0,
          mode, challenge: null,
          at: now - (list.length - i) * 7.5 * 3600 * 1000
        });
        k++;
      });
    });
    seed.runs.push({ score: 946, metric: 1.8, ms: 4200, seed: 5099, daily: false,
                     mode: 'challenge', challenge: 'p2', at: now - 2 * 3600 * 1000 });
    seed.runs.sort((a, b) => a.at - b.at);

    // p4 is left weak on purpose: the pour captured below beats it
    const best = { p1: 0.9, p2: 1.8, p3: 0.7, p4: 14.2, p5: 2.4, p6: 3.1,
                   p7: 3.6, p8: 2.9, p9: 5.2, p10: 6.1, p11: 4.4, p12: 7.0,
                   p13: 5.5 };
    const stars = { p1: 3, p2: 3, p3: 3, p4: 1, p5: 3, p6: 3,
                    p7: 3, p8: 3, p9: 2, p10: 2, p11: 2, p12: 2, p13: 2 };
    Object.keys(best).forEach(id => {
      seed.challenges[id] = { stars: stars[id], best: best[id], runs: 2 + (id.length % 3) };
    });
    seed.daily[new Date(now - 864e5).toISOString().slice(0, 10)] = { score: 884, at: now - 864e5 };
    localStorage.setItem('goapps.pour.v1', JSON.stringify(seed));
    localStorage.setItem('goapps.pour.mode', 'classic');
  }, SEED);

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  const shot = n => page.screenshot({ path: path.join(OUT, `raw-${n}.png`) });

  await shot('1-home');

  await page.evaluate(() => window.__game.go('challenges'));
  await page.waitForTimeout(900);
  await shot('4-glasses');

  await page.evaluate(() => window.__game.go('modes'));
  await page.waitForTimeout(500);
  await shot('6-modes');

  await page.evaluate(() => window.__game.go('records'));
  await page.waitForTimeout(600);
  await shot('7-records');

  // --- a live pour, caught with the stream running
  await page.evaluate(() => window.__game.go('challenges'));
  await page.waitForTimeout(400);
  await page.click('[data-c="p4"]');
  await page.waitForFunction(() => window.__game.g && window.__game.g.started, null, { timeout: 9000 });
  const { release } = await pour(page, 26, 0.42);
  await shot('2-run');

  // --- release a little late, and let the verdict appear
  await release();
  await page.waitForTimeout(500);
  await shot('3-verdict');

  await page.waitForTimeout(1400);
  await shot('5-result');

  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
  console.log('raw screenshots written to', OUT);
  await browser.close();
})();
