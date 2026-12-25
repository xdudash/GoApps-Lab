/* Spiral — raw App Store screenshots, from real play at 440x956 @3 (1320x2868).
   The bot clears levels 1-3 for real (the coins on the balls screen come from
   there), then plays level 4 for the gameplay shots — one mid-drop with a
   run of rings going, one the instant a ring shatters — and keeps playing
   until a level is cleared for the result shot.
   Usage: (server on :8788) NODE_PATH=/opt/npm-tools/node_modules node spiral/web/tools/storeshots.js
   Output: spiral/store/screenshots/raw-{1-drop,2-smash,3-clear,4-balls,5-tower}.png */
const { chromium } = require('playwright');
const path = require('path');
const { step, playTower, sleep } = require('./bot.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/spiral/web/';
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const shot = n => page.screenshot({ path: path.join(OUT, `raw-${n}.png`) });
  await page.click('#play');
  let wins = 0;
  for (let k = 0; k < 10 && wins < 3; k++) { const r = await playTower(page); if (r && r.won) wins++; await page.click('#resNext'); await sleep(300); }
  await page.click('#pauseBtn'); await sleep(200); await page.click('#quit'); await sleep(300);
  let got = { drop: false, smash: false };
  for (let tries = 0; tries < 8 && !(got.drop && got.smash); tries++) {
    await page.evaluate(() => window.__game.startLevel(4));
    await sleep(400);
    for (let i = 0; i < 6000; i++) {
      await page.evaluate(step);
      const st = await page.evaluate(() => { const t = window.__game.tower; return t && !t.over ? { c: t.combo, vy: t.vy, s: t.smashes, f: t.fire, sh: t.shards.length, p: t.passed } : null; });
      if (!st) break;
      if (!got.drop && st.sh === 0 && st.p >= 6 && st.c >= 1 && st.vy > 3) { await shot('1-drop'); got.drop = true; }
      if (!got.smash && st.sh > 0) { await sleep(70); await shot('2-smash'); got.smash = true; }
    }
    await sleep(1600);
    const won = await page.evaluate(() => { const t = window.__game.tower; return t && t.result && t.result.won; });
    if (won && got.drop && got.smash) { await page.waitForSelector('#resultModal:not([hidden])'); await sleep(1400); await shot('3-clear'); break; }
    if (!(got.drop && got.smash)) { await page.click('#resHome'); await sleep(300); }
  }
  for (let k = 0; k < 6; k++) {
    if (await page.evaluate(() => { const t = window.__game.tower; return t && t.result && t.result.won; })) break;
    await page.evaluate(() => window.__game.startLevel(5)); await sleep(300);
    const r = await playTower(page);
    if (r && r.won) { await sleep(1200); await shot('3-clear'); break; }
  }
  // the plain drop shot comes from level 5, where rings turn and dark segments show
  await page.click('#resHome'); await sleep(300);
  for (let tries = 0; tries < 4; tries++) {
    await page.evaluate(() => window.__game.startLevel(5)); await sleep(400);
    let done = false;
    for (let i = 0; i < 6000; i++) {
      await page.evaluate(step);
      const st = await page.evaluate(() => { const t = window.__game.tower; return t && !t.over ? { vy: t.vy, sh: t.shards.length, p: t.passed, c: t.combo } : null; });
      if (!st) break;
      if (st.sh === 0 && st.p >= 4 && st.c >= 1 && st.vy > 3) { await shot('1-drop'); done = true; break; }
    }
    await page.evaluate(() => { const t = window.__game.tower; if (t) t.over = true; });
    await page.evaluate(() => window.__game.go('home')); await sleep(300);
    if (done) break;
  }
  // one ball bought with earned coins, then the cherry back on
  await page.click('[data-screen="home"] [data-go="balls"]'); await sleep(400);
  await page.click('.ball:nth-child(2)'); await sleep(300);
  await page.click('.ball:nth-child(1)'); await sleep(300);
  await sleep(500); await shot('4-balls');
  await page.click('[data-screen="balls"] [data-go="home"]'); await sleep(250);
  await page.click('[data-screen="home"] [data-go="levels"]'); await sleep(700); await shot('5-tower');
  console.log('spiral store shots', got, errors.length ? 'ERRORS ' + errors.join(' | ') : 'no errors');
  await browser.close();
})();
