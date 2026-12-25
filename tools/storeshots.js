/* App Store screenshots for the arcade games, taken from the real build at
   440x956 @3 (1320x2868, the 6.9" size). Three real runs are played first by the
   smoke-test bots so the statistics screen shows the game's own numbers.
   Usage: node tools/storeshots.js spot trap weave      (server on :8788)
   Output: <game>/store/screenshots/raw-{1-home,2-run,3-result,4-stats}.png */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const { BOTS } = require('./smoke.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function startRun(page) {
  await page.evaluate(() => window.__game.go && window.__game.go('home')).catch(() => {});
  await sleep(300);
  await page.click('#play');
  const got = await page.waitForSelector('.ad-layer button', { timeout: 2500 }).catch(() => null);
  if (got) await got.click();
  await page.waitForFunction(() => window.__game.g && window.__game.g.started, null, { timeout: 12000 });
}
async function finish(page) {
  const endBtn = await page.waitForSelector('#endBtn', { timeout: 3000 }).catch(() => null);
  if (endBtn) { try { await endBtn.click({ timeout: 2000 }); } catch (e) {} }
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-screen="result"]');
    return el && el.classList.contains('active');
  }, null, { timeout: 45000 }).catch(() => {});
  await sleep(900);
}

(async () => {
  const games = process.argv.slice(2);
  const browser = await chromium.launch();
  for (const game of games) {
    const OUT = path.join(__dirname, '..', game, 'store', 'screenshots');
    fs.mkdirSync(OUT, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${BASE}${game}/web/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 10000 });
    for (let i = 0; i < 2; i++) { await startRun(page); await BOTS[game](page); await finish(page); }
    // the shown run: a frame mid-play, then its result
    await startRun(page);
    const bot = BOTS[game](page);
    if (game === 'trap') {
      // the shot sells the game only with a clay in the air, about mid-flight
      await page.waitForFunction(() => { const c = window.__game.g && window.__game.g.custom.clay;
        return c && window.__game.g.custom.state === 'flight'; }, null, { timeout: 20000 }).catch(() => {});
      await sleep(330);
    } else await sleep({ spot: 900, weave: 5200 }[game] || 1600);
    await page.screenshot({ path: path.join(OUT, 'raw-2-run.png') });
    await bot; await finish(page);
    await page.screenshot({ path: path.join(OUT, 'raw-3-result.png') });
    await page.evaluate(() => window.__game.go ? window.__game.go('stats') : document.getElementById('statsBtn').click()).catch(async () => { await page.click('#statsBtn'); });
    await sleep(800);
    await page.screenshot({ path: path.join(OUT, 'raw-4-stats.png') });
    await page.evaluate(() => window.__game.go ? window.__game.go('home') : null).catch(() => {});
    await sleep(900);
    await page.screenshot({ path: path.join(OUT, 'raw-1-home.png') });
    console.log(game, errors.length ? 'ERRORS ' + errors.join(' | ') : 'ok');
    await ctx.close();
  }
  await browser.close();
})();
