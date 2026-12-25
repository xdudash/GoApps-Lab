/* Grain — headless smoke test. Plays pictures 1-3 and the daily dune by tapping
   buckets like a player (the bot only adds a bucket whose colour is showing at
   the bottom of the picture, any bucket when the belt is empty, or the best
   one there is after a pause), at 390x844
   and 440x956, and fails on any console error.
   Usage (server on :8788 serving the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node grain/web/tools/smoke.js */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/grain/web/';
const SHOTDIR = process.env.SHOTDIR || '/tmp/grain-shots';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function playBoard(page, { speed = 4, maxMs = 240000 } = {}) {
  await page.evaluate(k => window.__game.board.setTimeScale(k), speed);
  const t0 = Date.now(); let idle = 0;
  while (Date.now() - t0 < maxMs) {
    const s = await page.evaluate(() => window.__game.state);
    if (s.modal) {
      const ok = await page.$('#sheet #ok');
      if (ok) { await ok.click(); await sleep(150); continue; }
      if (s.info && s.info.over) return s.info.outcome;
    }
    if (s.info && s.info.over) { await sleep(200); continue; }
    if (s.info && s.info.free > 0 && !s.info.busy && !s.info.outcome) {
      const a = await page.evaluate(() => window.__game.board.advice());
      // like a player: add the clearly useful bucket, or after a while the best one there is
      if (a.col >= 0 && (a.useful || s.info.free === s.info.K || idle > 40)) {
        idle = 0;
        const p = await page.evaluate(i => window.__game.board.colPoint(i), a.col);
        await page.touchscreen.tap(p.x, p.y);
        await sleep(150);
        continue;
      }
    }
    idle++;
    await sleep(80);
  }
  return 'timeout';
}

async function run(w, h, dpr) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  fs.mkdirSync(SHOTDIR, { recursive: true });
  const snap = n => page.screenshot({ path: path.join(SHOTDIR, `${w}-${n}.png`) });
  await sleep(1500); await snap('home');
  const results = [];
  await page.click('#playBtn');
  await sleep(1500); await snap('p1-start');
  for (let n = 1; n <= 3; n++) {
    if (n > 1) { await page.click('#nx'); await sleep(300); }
    const r = await playBoard(page);
    results.push(`P${n}:${r}`);
    await sleep(1200);
    if (n === 1) await snap('p1-win');
    if (r !== 'win') break;
  }
  const lvl = await page.evaluate(() => window.__game.state.level);
  await page.evaluate(() => window.__game.go('home')); await sleep(400);
  await page.click('#dailyBtn'); await sleep(900); await snap('daily');
  let dr = await playBoard(page, { maxMs: 300000 });
  if (dr === 'jam') {
    // a player who gets stuck presses Try again; report it
    await page.click('#tr'); await sleep(600);
    dr = 'jam-then-' + await playBoard(page, { maxMs: 300000 });
  }
  results.push(`daily:${dr}`);
  await sleep(1200); await snap('daily-win');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const after = await page.evaluate(() => ({ level: window.__game.state.level, coins: window.__game.state.coins }));
  for (const s of ['gallery', 'shop', 'journal', 'settings']) { await page.evaluate(x => window.__game.go(x), s); await sleep(600); await snap(s); }
  await page.evaluate(() => window.__game.startLevel(6)); await sleep(500);
  const ok = await page.$('#sheet #ok'); if (ok) await ok.click();
  await sleep(4000); await snap('p6');
  console.log(`${w}x${h}`, results.join(' '), `level after reload ${after.level}, shells ${after.coins} (was ${lvl})`,
              errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
  return errors.length === 0 && results.every(r => r.endsWith('win')) && after.level === 4;
}

(async () => {
  const only = process.env.ONLY;   // '390' or '440' to run one size
  const a = only === '440' ? true : await run(390, 844, 2);
  const b = only === '390' ? true : await run(440, 956, 2);
  console.log(a && b ? 'SMOKE PASS' : 'SMOKE FAIL');
  process.exit(a && b ? 0 : 1);
})();
