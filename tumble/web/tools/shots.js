/* Tumble — App Store raw screenshots from real play, 440x956 @3 (1320x2868).
   Usage (server on :8788 at the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node tumble/web/tools/shots.js
   Writes tumble/store/screenshots/raw-*.png; then run compose.sh there. */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/tumble/web/';
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tapSuggested(page, n) {
  for (let k = 0; k < n; k++) {
    await page.waitForFunction(() => { const i = window.__game.state.info; return i && i.free >= 0 && !i.busy; }, null, { timeout: 20000 }).catch(() => {});
    const c = await page.evaluate(() => window.__game.board.suggest());
    if (c < 0) return;
    const p = await page.evaluate(i => window.__game.board.colPoint(i), c);
    await page.touchscreen.tap(p.x, p.y); await sleep(250);
  }
}
async function playOut(page) {
  await page.evaluate(() => window.__game.board.setTimeScale(3));
  for (let t = 0; t < 2000; t++) {
    const s = await page.evaluate(() => window.__game.state);
    if (process.env.DEBUG && t % 50 === 0) console.log(JSON.stringify(s));
    if (s.info && s.info.over) return s.info.outcome;
    if (s.info && s.info.free >= 0 && !s.info.busy && !s.info.outcome) await tapSuggested(page, 1); else await sleep(60);
  }
}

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
  // earn some real progress: levels 1-5 and the daily box
  for (let n = 1; n <= 5; n++) {
    await page.evaluate(k => window.__game.startLevel(k), n); await sleep(300);
    const ok = await page.$('#sheet #ok'); if (ok) { await ok.click(); await sleep(200); }
    const r = await playOut(page); console.log('level', n, r); await sleep(1200);
  }
  await page.evaluate(() => { window.__game.closeModal(); window.__game.startDaily(); }); await sleep(300);
  await playOut(page); await sleep(1200);
  await page.evaluate(() => window.__game.closeModal());
  // shot 1: level 6 in play, belt busy, jars filling
  await page.evaluate(() => window.__game.startLevel(6)); await sleep(300);
  let ok = await page.$('#sheet #ok'); if (ok) { await ok.click(); await sleep(200); }
  await page.evaluate(() => window.__game.board.setTimeScale(1));
  await tapSuggested(page, 4); await sleep(2600);
  await page.screenshot({ path: path.join(OUT, 'raw-1-play.png') });
  await playOut(page); await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'raw-3-win.png') });
  await page.evaluate(() => window.__game.closeModal());
  // shot 2: wrapped jars, mystery marbles and the locked dock on level 10
  await page.evaluate(() => { window.__game.store.s.level = Math.max(window.__game.store.s.level, 10); window.__game.store.save(); window.__game.startLevel(10); });
  await sleep(300); ok = await page.$('#sheet #ok'); if (ok) { await ok.click(); await sleep(200); }
  await page.evaluate(() => window.__game.board.setTimeScale(1));
  await tapSuggested(page, 2); await sleep(2400);
  await page.screenshot({ path: path.join(OUT, 'raw-2-play.png') });
  await page.evaluate(() => window.__game.go('shop')); await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'raw-4-shop.png') });
  await page.evaluate(() => window.__game.go('levels')); await sleep(900);
  await page.screenshot({ path: path.join(OUT, 'raw-5-levels.png') });
  await page.evaluate(() => window.__game.go('stats')); await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'raw-6-stats.png') });
  await page.evaluate(() => window.__game.go('home')); await sleep(2500);
  await page.screenshot({ path: path.join(OUT, 'raw-0-home.png') });
  console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'shots ok');
  await browser.close();
})();
