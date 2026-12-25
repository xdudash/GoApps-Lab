/* Tumble — headless smoke test. Plays levels 1-3 and the daily box by tapping
   jars like a player (the bot asks the game's own solver which jar to tap),
   at 390x844 and 440x956, and fails on any console error.
   Usage: (server on :8788 serving the repo root)
     NODE_PATH=/opt/npm-tools/node_modules node tumble/web/tools/smoke.js
   SHOTS=1 also writes the store raw screenshots at 440x956 @3. */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/tumble/web/';
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const SHOTDIR = process.env.SHOTDIR || '/tmp/tumble-shots';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function playBoard(page, { speed = 3, maxMs = 120000, stopAt } = {}) {
  await page.evaluate(k => window.__game.board.setTimeScale(k), speed);
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const s = await page.evaluate(() => window.__game.state);
    if (s.modal) {
      // twist cards: dismiss them like a player
      const ok = await page.$('#sheet #ok');
      if (ok) { await ok.click(); await sleep(150); continue; }
      if (s.info && s.info.over) return s.info.outcome;
    }
    if (s.info && s.info.over) { await sleep(200); continue; }
    if (stopAt && await page.evaluate(stopAt)) return 'stopped';
    if (s.info && s.info.free >= 0 && !s.info.busy && !s.info.outcome) {
      const col = await page.evaluate(() => window.__game.board.suggest());
      if (col >= 0) {
        const p = await page.evaluate(i => window.__game.board.colPoint(i), col);
        await page.touchscreen.tap(p.x, p.y);
        await sleep(120);
        continue;
      }
    }
    await sleep(60);
  }
  return 'timeout';
}

async function run(w, h, dpr, shots) {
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
  await sleep(1200); await snap('home');

  const results = [];
  // level 1 from the Play button, like a new player
  await page.click('#playBtn');
  await sleep(1500); await snap('l1-start');
  for (let n = 1; n <= 3; n++) {
    if (n > 1) { await page.click('#nextBtn'); await sleep(300); }
    const r = await playBoard(page);
    results.push(`L${n}:${r}`);
    await sleep(900);
    if (n === 1) await snap('l1-win');
    if (r !== 'win') break;
  }
  const lvl = await page.evaluate(() => window.__game.state.level);
  await page.evaluate(() => { window.__game.closeModal(); window.__game.go('home'); });
  await sleep(500);
  await page.click('#dailyBtn'); await sleep(800); await snap('daily');
  const dr = await playBoard(page, { maxMs: 240000 });
  results.push(`daily:${dr}`);
  await sleep(900); await snap('daily-win');
  // reload: progress must survive
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const after = await page.evaluate(() => ({ level: window.__game.state.level, coins: window.__game.state.coins }));
  for (const s of ['levels', 'shop', 'stats', 'settings']) {
    await page.evaluate(x => window.__game.go(x), s); await sleep(500); await snap(s);
  }
  // a later level with every twist, a few seconds in
  await page.evaluate(() => window.__game.startLevel(10)); await sleep(400);
  const ok = await page.$('#sheet #ok'); if (ok) await ok.click();
  await page.evaluate(() => window.__game.board.setTimeScale(1));
  await sleep(4000); await snap('l10');
  console.log(`${w}x${h}`, results.join(' '), `level after reload ${after.level}, coins ${after.coins} (was ${lvl})`,
              errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
  return errors.length === 0 && results.every(r => r.endsWith('win')) && after.level === 4;
}

(async () => {
  const a = await run(390, 844, 2);
  const b = await run(440, 956, 2);
  console.log(a && b ? 'SMOKE PASS' : 'SMOKE FAIL');
  process.exit(a && b ? 0 : 1);
})();
