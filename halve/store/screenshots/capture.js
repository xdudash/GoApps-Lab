/* Generates App Store screenshots from the real build.
   Usage: node halve/store/screenshots/capture.js      (server on :8788)
   Output: raw-*.png at 1320x2868, the 6.9" iPhone size Apple asks for. */
const { chromium } = require('playwright');
const path = require('path');

const OUT = __dirname;
const BASE = process.env.BASE || 'http://127.0.0.1:8788/halve/web/';

/** Ordinary play data. Every error below is one the game could produce. */
const SEED = {
  version: 1, runs: [], daily: {},
  settings: { sound: true, haptics: true, perfect: true },
  missions: { 'halve-perfect': { at: Date.now() }, 'halve-mean': { at: Date.now() },
              'halve-daily': { at: Date.now() } },
  figures: {},
  purchases: { removeAds: false }, consent: null
};

/**
 * One swipe at `angle`, aimed `missBy` pixels away from the line that would
 * have been perfect at that angle. The screenshots should show a good cut and
 * the perfect line beside it — a wild miss shows the feature but sells nothing
 * — and this is the honest way to get one: the game measures the result as it
 * measures any other swipe.
 */
async function cut(page, angle, missBy) {
  const box = await page.locator('#cv').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const offset = await page.evaluate(async a => {
    const { perfectParallel } = await import('./js/geom.js');
    const g = window.__game.g, C = g.custom;
    const shape = C.shapes[C.shapes.length - 1];
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    const p = perfectParallel(shape, dir, C.ratio);
    const r = Math.min(g.w, g.h) * 0.42;        // the fit the game uses
    return (-Math.sin(a) * p.x + Math.cos(a) * p.y) * r;   // along the normal
  }, angle) + missBy;
  const nx = -Math.sin(angle), ny = Math.cos(angle);
  const px = cx + nx * offset, py = cy + ny * offset;
  const L = Math.min(box.width, box.height) * 0.46;
  const m = page.mouse;
  await m.move(px - Math.cos(angle) * L, py - Math.sin(angle) * L);
  await m.down();
  for (let k = 1; k <= 8; k++) {
    await m.move(px - Math.cos(angle) * L + Math.cos(angle) * 2 * L * k / 8,
                 py - Math.sin(angle) * L + Math.sin(angle) * 2 * L * k / 8);
  }
  return m;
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
    const scores = [934, 889, 861, 828, 795, 762, 738, 701, 674, 640, 612, 588];
    const modes = ['open', 'blind', 'thirds', 'survival', 'attack', 'figure'];
    scores.forEach((sc, i) => seed.runs.push({
      score: sc, metric: 0.012 + i * 0.004, ms: 42000 + i * 1200, seed: 3000 + i,
      daily: i % 6 === 0, mode: modes[i % modes.length],
      figure: modes[i % modes.length] === 'figure' ? 'f5' : null,
      at: now - i * 3.1 * 3600 * 1000
    }));
    // best cuts on the first two chapters; f5 left weak so the run below beats it
    const best = { f1: 0.0041, f2: 0.0062, f3: 0.0088, f4: 0.0095, f5: 0.0510, f6: 0.0104,
                   f7: 0.0121, f8: 0.0139, f9: 0.0168, f10: 0.0147, f11: 0.0302, f12: 0.0205,
                   f13: 0.0188 };
    const stars = { f1: 3, f2: 3, f3: 3, f4: 3, f5: 1, f6: 3,
                    f7: 3, f8: 2, f9: 2, f10: 3, f11: 1, f12: 2, f13: 2 };
    Object.keys(best).forEach(id => {
      seed.figures[id] = { stars: stars[id], best: best[id], runs: 2 + (id.length % 3) };
    });
    seed.daily[new Date(now - 864e5).toISOString().slice(0, 10)] = { score: 889, at: now - 864e5 };
    localStorage.setItem('goapps.halve.v1', JSON.stringify(seed));
    localStorage.setItem('goapps.halve.mode', 'open');
  }, SEED);

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  const shot = n => page.screenshot({ path: path.join(OUT, `raw-${n}.png`) });

  await shot('1-home');

  await page.evaluate(() => window.__game.go('figures'));
  await page.waitForTimeout(900);
  await shot('4-figures');

  await page.evaluate(() => window.__game.go('modes'));
  await page.waitForTimeout(500);
  await shot('6-modes');

  await page.evaluate(() => window.__game.go('records'));
  await page.waitForTimeout(600);
  await shot('7-records');

  // --- a live cut: the aiming line across the shape, before release
  await page.evaluate(() => window.__game.go('figures'));
  await page.waitForTimeout(400);
  await page.click('[data-f="f5"]');
  await page.waitForFunction(() => window.__game.g && window.__game.g.started, null, { timeout: 9000 });
  let m = await cut(page, 0.26, 0.4);
  await page.waitForTimeout(220);
  await shot('2-run');

  // --- release: the verdict, with the perfect line beside the player's
  await m.up();
  await page.waitForTimeout(380);
  await shot('3-perfect');

  await page.waitForTimeout(1200);
  await shot('5-result');

  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no console errors');
  console.log('raw screenshots written to', OUT);
  await browser.close();
})();
