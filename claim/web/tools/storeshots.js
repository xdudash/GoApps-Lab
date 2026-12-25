/* Claim — raw App Store screenshots, from real play at 440x956 @3 (1320x2868).
   The bot plays islands 1-3 for real (that is where the coins on the skins
   screen come from), then island 4 for the two gameplay shots, then plays
   until an island is won for the result shot.
   Usage: (server on :8788) NODE_PATH=/opt/npm-tools/node_modules node claim/web/tools/storeshots.js
   Output: claim/store/screenshots/raw-{1-play,2-claim,3-win,4-skins,5-islands}.png */
const { chromium } = require('playwright');
const path = require('path');
const { step, playRound, sleep } = require('./bot.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/claim/web/';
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
  // islands 1-3, for real
  await page.click('#play');
  let wins = 0;
  for (let k = 0; k < 10 && wins < 3; k++) { const r = await playRound(page); console.log('round', JSON.stringify(r)); if (r && r.won) wins++; await page.click('#rNext'); await sleep(400); }
  await page.click('#pauseBtn'); await sleep(200); await page.click('#quit'); await sleep(300);
  // a skin bought with those coins
  await page.click('[data-tab="skins"]'); await sleep(400);
  const skins = await page.$$('.skin');
  await skins[1].click(); await sleep(300);
  await page.click('[data-tab="home"]'); await sleep(300);
  // island 4: one shot with a loop out, one right after a claim
  await page.evaluate(() => window.__game.startLevel(4));
  let gotLoop = false, gotClaim = false, lastClaim = 0;
  for (let tries = 0; tries < 6 && !(gotLoop && gotClaim); tries++) {
    const t0 = Date.now();
    while (Date.now() - t0 < 200000) {
      const s = await page.evaluate(step);
      const st = await page.evaluate(() => { const m = window.__game.match; if (!m || m.over) return null;
        const p = m.player; const vis = m.units.filter(u => u.alive && !u.player && Math.abs(u.x - p.x) < 9 && Math.abs(u.y - p.y) < 15).length;
        return { tr: p.tr.length, claimed: m.claimedTotal, vis, pct: m.pctOf(p.id), t: m.time }; });
      if (!st) break;
      if (!gotLoop && st.tr >= 7 && st.vis >= 1 && st.pct > 3) { await shot('1-play'); gotLoop = true; }
      if (!gotClaim && st.claimed - lastClaim >= 20 && st.pct > 4) { await sleep(90); await shot('2-claim'); gotClaim = true; }
      lastClaim = st.claimed;
      await sleep(8);
    }
    console.log('island 4 pass', { gotLoop, gotClaim });
    await sleep(1500);
    if (!(gotLoop && gotClaim)) { await page.click('#rNext'); await sleep(400); }
  }
  // play on until an island is won, for the result
  for (let k = 0; k < 8; k++) {
    if (await page.evaluate(() => document.getElementById('resultSheet').hidden)) { const r = await playRound(page); if (!r) break; }
    const won = await page.evaluate(() => window.__game.match && window.__game.match.result && window.__game.match.result.won);
    if (won) { await sleep(1300); await shot('3-win'); break; }
    await page.click('#rNext'); await sleep(400);
  }
  await page.click('#rHome'); await sleep(300);
  await page.click('[data-tab="skins"]'); await sleep(600); await shot('4-skins');
  await page.click('[data-tab="levels"]'); await sleep(500); await shot('5-islands');
  console.log('claim store shots', { gotLoop, gotClaim }, errors.length ? 'ERRORS ' + errors.join(' | ') : 'no errors');
  await browser.close();
})();
