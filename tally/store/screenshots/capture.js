/* Tally — raw App Store screenshots from the real build at 440x956 @3
   (1320x2868). The run engine plays real tracks with its route-following bot
   (the same one tools/check-tracks.mjs uses); the opening levels are played
   at fast-forward through the same engine so the stars, coins and levels on
   screen are earned, not injected.
   Usage (server on :8788 at the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node tally/store/screenshots/capture.js */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/tally/web/';
const OUT = __dirname;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function begin(page, fn) {
  await page.evaluate(fn);
  await sleep(300);
  const b = await page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.8 }; });
  await page.mouse.click(b.x, b.y);          // the first touch starts the run
  await page.evaluate(() => { const g = window.__game.run; g.autopilot = true; g.strict = true; g.dragEnd(); });
}
async function fastForward(page, steerFor = Infinity) {
  await page.evaluate(steerFor => { const g = window.__game.run;
    for (let i = 0; i < 40000 && !g.over && !g.finished; i++) { if (i > steerFor) g.autopilot = false; g.update(16); } }, steerFor);
  await page.waitForSelector('#result:not([hidden])', { timeout: 5000 });
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  for (let n = 1; n <= 9; n++) { await begin(page, `window.__game.startLevel(${n})`); await fastForward(page); }
  for (let k = 0; k < 4; k++) { await begin(page, 'window.__game.startEndless()'); await page.evaluate(() => { window.__game.run.strict = false; }); await fastForward(page, 2500 + k * 900); }

  // shot 1: level 10 in real time, caught while a big block is being counted down
  await begin(page, 'window.__game.startLevel(10)');
  // the frame is held for the picture (the engine's own update is paused, then put back)
  await page.waitForFunction(() => { const g = window.__game.run;
    const hit = g.grinding && g.grinding.b.v0 >= 9 && g.grinding.b.v <= g.grinding.b.v0 - 3 && g.grinding.b.v >= 3 && g.hy > 20;
    if (hit) { g._u = g.update; g.update = () => {}; }
    return hit; }, null, { timeout: 60000, polling: 'raf' });
  await page.screenshot({ path: path.join(OUT, 'raw-1-run.png') });
  await page.evaluate(() => { const g = window.__game.run; g.update = g._u; });
  // shot 3: its finish
  await page.waitForSelector('#result:not([hidden])', { timeout: 90000 });
  await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'raw-3-done.png') });
  // shot 2: the daily track, real time, a long snake among walls
  await begin(page, 'window.__game.startDaily()');
  await page.waitForFunction(() => { const g = window.__game.run; return g.hy > 34 && g.len >= 10 && g.walls.some(w => w.y0 < g.hy + 6 && w.y1 > g.hy + 1) && !g.grinding; }, null, { timeout: 90000, polling: 16 });
  await page.screenshot({ path: path.join(OUT, 'raw-2-daily.png') });
  await fastForward(page);
  // shot 4: the snake shop after buying with earned coins
  await page.evaluate(() => { const G = window.__game; G.Store.buy('orchid', 380); G.go('shop'); });
  await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'raw-4-shop.png') });
  // shot 5: stats
  await page.evaluate(() => window.__game.go('stats'));
  await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'raw-5-stats.png') });
  console.log('coins', await page.evaluate(() => window.__game.state.coins), 'unlocked', await page.evaluate(() => window.__game.state.unlocked));
  await browser.close();
})();
