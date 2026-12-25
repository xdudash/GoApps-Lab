/* Glaze — raw App Store screenshots from the real build at 440x956 @3
   (1320x2868). Plays real boards through the game's own swipe handler first,
   so the map, stars and coins on screen are earned, not injected.
   Usage (server on :8788 at the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node glaze/store/screenshots/capture.js */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/glaze/web/';
const OUT = __dirname;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function solve(page, upto = Infinity) {
  const sol = await page.evaluate(() => window.__game.play.board.solution.slice());
  for (let i = 0; i < Math.min(upto, sol.length); i++) {
    await page.waitForFunction(() => !window.__game.play.sliding);
    await page.evaluate(d => window.__game.swipe(d), sol[i]);
    await sleep(40);
  }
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
  // play the opening for real; a couple of boards a move over par for honest stars
  for (let n = 1; n <= 23; n++) {
    await page.evaluate(n => window.__game.startLevel(n), n);
    await sleep(150);
    if (n === 6 || n === 13) {
      // one wasted move first: a slide and its way back
      const ok = await page.evaluate(() => { const p = window.__game.play; for (const d of [0, 1, 2, 3]) { if (p.swipe(d)) return true; } return false; });
      await sleep(500);
      await page.evaluate(() => window.__game.play.undo());
    }
    await solve(page);
    await page.waitForSelector('#done:not([hidden])');
    await sleep(200);
  }
  // shot 1: a generated board with a pin, mid-play
  await page.evaluate(() => window.__game.startLevel(24));
  await sleep(300);
  await solve(page, 9);
  await sleep(500);
  await page.screenshot({ path: path.join(OUT, 'raw-1-play.png') });
  // shot 2: the daily board, mid-slide
  await page.evaluate(() => window.__game.startDaily());
  await sleep(300);
  await solve(page, 7);
  await sleep(400);
  const d = await page.evaluate(() => window.__game.play.board.solution[7]);
  await page.evaluate(d => window.__game.swipe(d), d);
  await sleep(110);
  await page.screenshot({ path: path.join(OUT, 'raw-2-daily.png') });
  // shot 3: a finished board turning into its mosaic, result card up
  await page.evaluate(() => window.__game.startLevel(24));
  await sleep(300);
  await solve(page);
  await page.waitForSelector('#done:not([hidden])');
  await sleep(1700);
  await page.screenshot({ path: path.join(OUT, 'raw-3-done.png') });
  // shot 4: the glaze shop with one bought
  await page.evaluate(() => { const G = window.__game; G.Store.buy('persimmon', 220); G.go('shop'); });
  await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'raw-4-shop.png') });
  // shot 5: the map
  await page.evaluate(() => window.__game.go('map'));
  await sleep(900);
  await page.evaluate(() => document.getElementById('mapScroll').scrollTo(0, 0));
  await sleep(300);
  await page.screenshot({ path: path.join(OUT, 'raw-5-map.png') });
  console.log('coins', await page.evaluate(() => window.__game.state.coins));
  await browser.close();
})();
