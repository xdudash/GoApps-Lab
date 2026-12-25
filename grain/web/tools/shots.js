/* Grain — App Store raw screenshots from real play, 440x956 @3 (1320x2868).
   Usage (server on :8788 at the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node grain/web/tools/shots.js
   Writes grain/store/screenshots/raw-*.png; then run compose.sh there. */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/grain/web/';
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

let idle = 0;
async function step(page) {
  const s = await page.evaluate(() => window.__game.state);
  if (s.info && s.info.free > 0 && !s.info.busy && !s.info.outcome) {
    const a = await page.evaluate(() => window.__game.board.advice());
    if (a.col >= 0 && (a.useful || s.info.free === s.info.K || idle > 40)) {
      idle = 0;
      const p = await page.evaluate(i => window.__game.board.colPoint(i), a.col);
      await page.touchscreen.tap(p.x, p.y); await sleep(150); return s;
    }
  }
  idle++; await sleep(80); return s;
}
async function playOut(page, speed = 4) {
  await page.evaluate(k => window.__game.board.setTimeScale(k), speed);
  for (let t = 0; t < 4000; t++) {
    const s = await step(page);
    if (s.info && s.info.over) return s.info.outcome;
  }
}
async function playUntil(page, fraction) {
  await page.evaluate(() => window.__game.board.setTimeScale(1));
  for (let t = 0; t < 4000; t++) {
    const s = await step(page);
    const total = await page.evaluate(() => window.__game.board.state.total);
    if (s.info && (s.info.left < total * fraction || s.info.outcome)) return s.info.outcome;
  }
}
async function dismiss(page) { const ok = await page.$('#sheet #ok'); if (ok) { await ok.click(); await sleep(250); } }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  for (let n = 1; n <= 5; n++) {
    await page.evaluate(k => window.__game.startLevel(k), n); await sleep(400); await dismiss(page);
    console.log('picture', n, await playOut(page)); await sleep(1500);
  }
  await page.evaluate(() => window.__game.startDaily()); await sleep(500);
  console.log('daily', await playOut(page)); await sleep(1500);
  // shot 1: picture 6, a third poured
  await page.evaluate(() => window.__game.startLevel(6)); await sleep(400); await dismiss(page);
  console.log('p6 until', await playUntil(page, 0.75)); await sleep(300);
  await page.screenshot({ path: path.join(OUT, 'raw-1-play.png') });
  console.log('picture 6', await playOut(page)); await sleep(1800);
  await page.screenshot({ path: path.join(OUT, 'raw-3-win.png') });
  // shot 2: picture 7, deep into the pour
  await page.evaluate(() => window.__game.startLevel(7)); await sleep(400); await dismiss(page);
  console.log('p7 until', await playUntil(page, 0.45)); await sleep(200);
  await page.screenshot({ path: path.join(OUT, 'raw-2-play.png') });
  await page.evaluate(() => window.__game.go('gallery')); await sleep(900);
  await page.screenshot({ path: path.join(OUT, 'raw-4-gallery.png') });
  await page.evaluate(() => window.__game.go('shop')); await sleep(800);
  await page.screenshot({ path: path.join(OUT, 'raw-5-shop.png') });
  await page.evaluate(() => window.__game.go('journal')); await sleep(800);
  await page.screenshot({ path: path.join(OUT, 'raw-6-journal.png') });
  await page.evaluate(() => window.__game.go('home')); await sleep(2500);
  await page.screenshot({ path: path.join(OUT, 'raw-0-home.png') });
  console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'shots ok');
  await browser.close();
})();
