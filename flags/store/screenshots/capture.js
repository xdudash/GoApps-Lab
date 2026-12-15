/* Generates App Store screenshots from the real build.
   Usage: node flags/store/screenshots/capture.js      (server on :8788)
   Output: raw-*.png at 1320x2868, the 6.9" iPhone size Apple asks for. */
const { chromium } = require('playwright');
const path = require('path');

const OUT = __dirname;
const BASE = process.env.BASE || 'http://127.0.0.1:8788/flags/web/';

/** A demo profile, so the screenshots show a used app rather than an empty one.
 *  Everything here is ordinary play data: scores, progress, a streak. */
const SEED = {
  version: 1,
  runs: [],
  daily: {},
  settings: { sound: true, haptics: true },
  purchases: { removeAds: false },
  consent: null,
  missions: { 'flags-fast': { at: Date.now() }, 'flags-streak': { at: Date.now() } },
  progress: {}
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 440, height: 956 }, deviceScaleFactor: 3,
    hasTouch: true, isMobile: true
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });

  // build the demo profile from the real country list
  await page.evaluate(seed => {
    const names = window.__game ? null : null;
    const scores = [742, 688, 651, 634, 602, 588, 547, 521, 498, 455, 430, 402];
    const modes = ['sprint', 'attack', 'survival', 'marathon', 'weak'];
    const regions = ['All', 'Europe', 'Africa', 'Asia', 'Americas'];
    const now = Date.now();
    scores.forEach((sc, i) => {
      seed.runs.push({
        score: sc, metric: 60000 + i * 1200, accuracy: null, ms: 70000,
        seed: 1000 + i, daily: i % 5 === 0, mode: modes[i % modes.length],
        region: regions[i % regions.length], at: now - i * 3.1 * 3600 * 1000
      });
    });
    seed.daily[new Date(now - 864e5).toISOString().slice(0, 10)] = { score: 688, at: now - 864e5 };
    localStorage.setItem('goapps.flags.v1', JSON.stringify(seed));
    localStorage.setItem('goapps.flags.onboarded', '1');
    localStorage.setItem('goapps.flags.region', 'All');
  }, SEED);

  // learning progress for a believable atlas
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const { COUNTRIES } = await import('./js/data.js');
    const raw = JSON.parse(localStorage.getItem('goapps.flags.v1'));
    COUNTRIES.forEach((c, i) => {
      if (i % 5 === 4) return;                       // some never met
      const learned = i % 3 !== 2;
      raw.progress[c.n] = {
        seen: 2 + (i % 4), ok: learned ? 2 + (i % 4) : 1 + (i % 2),
        streak: learned ? 3 + (i % 3) : (i % 2), last: Date.now() - i * 60000
      };
    });
    localStorage.setItem('goapps.flags.v1', JSON.stringify(raw));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const shot = n => page.screenshot({ path: path.join(OUT, `raw-${n}.png`) });

  await shot('1-home');

  await page.evaluate(() => window.__game.go('atlas'));
  await page.waitForTimeout(600);
  await shot('3-atlas');

  await page.evaluate(() => window.__game.go('records'));
  await page.waitForTimeout(600);
  await shot('5-records');

  await page.evaluate(() => window.__game.go('modes'));
  await page.waitForTimeout(700);
  await shot('6-modes');

  // a live question
  await page.evaluate(() => window.__game.go('home'));
  await page.waitForTimeout(300);
  await page.click('#play');
  await page.waitForSelector('[data-m]', { timeout: 5000 });
  await page.click('[data-m="sprint"]');
  await page.waitForSelector('#start', { timeout: 5000 });
  await page.click('#start');
  await page.waitForFunction(() => window.__game.g && window.__game.g.started, null, { timeout: 9000 });
  // pick a flag question for the shot
  for (let i = 0; i < 6; i++) {
    const kind = await page.evaluate(() => {
      const g = window.__game.g;
      return g.custom.quiz[g.custom.i] ? g.custom.quiz[g.custom.i].kind : null;
    });
    if (kind === 'flag') break;
    const opts = await page.$$('[data-i]');
    if (!opts.length) break;
    await opts[0].click();
    await page.waitForTimeout(650);
  }
  await page.waitForTimeout(400);
  await shot('2-question');

  // walk on to a globe question for its own screenshot
  for (let i = 0; i < 8; i++) {
    const kind = await page.evaluate(() => {
      const g = window.__game.g;
      return g.custom.quiz[g.custom.i] ? g.custom.quiz[g.custom.i].kind : null;
    });
    if (kind === 'where') break;
    await page.evaluate(() => {
      const g = window.__game.g, q = g.custom.quiz[g.custom.i];
      const i = q.options.findIndex(o => o.n === q.country.n);
      document.querySelector(`[data-i="${i}"]`).click();
    });
    await page.waitForTimeout(420);
  }
  await page.waitForTimeout(2400);
  await shot('7-globe');

  // finish the run for the review
  for (let i = 0; i < 24; i++) {
    const opts = await page.$$('[data-i]');
    if (!opts.length) break;
    try { await opts[i % opts.length].click({ timeout: 1200 }); } catch (e) { break; }
    await page.waitForTimeout(620);
  }
  await page.waitForTimeout(900);
  const rb = await page.$('#rewardBtn');
  if (rb) { try { await rb.click({ timeout: 2500 }); } catch (e) {} }
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const sc = document.querySelector('[data-screen="result"] .scroll');
    if (sc) sc.scrollTop = 520;
  });
  await page.waitForTimeout(400);
  await shot('4-review');

  await browser.close();
  console.log('raw screenshots written to', OUT);
})();
