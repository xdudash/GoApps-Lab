/* Glaze — headless smoke test. Plays real boards by swiping the solver's route
   on the canvas, plays the daily board, buys a glaze, visits every screen and
   fails on any console error. Runs at 390x844 and 440x956.
   Usage (server on :8788 serving the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node glaze/web/tools/smoke.js
   Screenshots go to glaze/mockups/shots/. */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/glaze/web/';
const OUT = path.join(__dirname, '..', '..', 'mockups', 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function swipeOn(page, d) {
  const box = await page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][d];
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x + dx * 24, box.y + dy * 24, { steps: 3 });
  await page.mouse.up();
}

/** Solves the board in play by swiping its shortest route. */
async function solveBoard(page) {
  const sol = await page.evaluate(() => window.__game.play.board.solution.slice());
  for (const d of sol) {
    await page.waitForFunction(() => !window.__game.play.sliding, null, { timeout: 5000 });
    await swipeOn(page, d);
    await sleep(30);
  }
  await page.waitForSelector('#done:not([hidden])', { timeout: 8000 });
  await sleep(1300);
  const r = await page.evaluate(() => ({ moves: window.__game.play.moves, par: window.__game.play.board.par, won: window.__game.play.won }));
  if (!r.won || r.moves !== r.par) throw new Error('board not cleared at par: ' + JSON.stringify(r));
  return r;
}

async function run(w, h) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const shot = n => page.screenshot({ path: path.join(OUT, `${w}-${n}.png`) });
  await sleep(2200); await shot('1-home');

  await page.click('#playBtn');
  await sleep(1400); await shot('2-tutorial');   // the hand should be showing
  for (let n = 1; n <= 3; n++) {
    const r = await solveBoard(page);
    console.log(`  level ${n}: ${r.moves} moves (par ${r.par})`);
    if (n === 2) await shot('3-done');
    await page.click('#nextBtn');
    await sleep(500);
  }
  // a generated board, mid-play
  await page.evaluate(() => window.__game.startLevel(14));
  await sleep(400);
  const sol = await page.evaluate(() => window.__game.play.board.solution.slice(0, 5));
  for (const d of sol) { await page.waitForFunction(() => !window.__game.play.sliding); await swipeOn(page, d); await sleep(60); }
  await sleep(400); await shot('4-generated');
  // undo and the hint work
  await page.click('#undoBtn'); await sleep(100);
  await page.click('#hintBtn'); await sleep(500);
  const hint = await page.evaluate(() => window.__game.play.hint && window.__game.play.hint.d);
  if (hint == null) throw new Error('hint did not show');

  // daily
  await page.evaluate(() => window.__game.go('home')); await sleep(300);
  await page.click('#dailyBtn'); await sleep(500);
  const dr = await solveBoard(page);
  console.log(`  daily: ${dr.moves} moves (par ${dr.par})`);
  await shot('5-daily-done');
  await page.click('#nextBtn'); await sleep(400);
  const daily = await page.evaluate(() => Object.keys(window.__game.state.daily).length);
  if (daily !== 1) throw new Error('daily not recorded');

  // shop: buy the first glaze we can afford
  await page.click('#tabbar [data-go="shop"]'); await sleep(400);
  await page.click('.glaze[data-id="cobalt"]'); await sleep(200);
  await page.click('.sheet [data-y]'); await sleep(300);
  const skin = await page.evaluate(() => window.__game.state.skin);
  if (skin !== 'cobalt') throw new Error('purchase failed, skin ' + skin);
  await shot('6-shop');
  await page.click('#tabbar [data-go="map"]'); await sleep(500); await shot('7-map');
  await page.click('#tabbar [data-go="stats"]'); await sleep(400); await shot('8-stats');
  await page.evaluate(() => window.__game.go('settings')); await sleep(300); await shot('9-settings');

  // state survives a reload
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const st = await page.evaluate(() => ({ u: window.__game.state.unlocked, s: window.__game.state.skin }));
  if (st.u !== 4 || st.s !== 'cobalt') throw new Error('state lost on reload ' + JSON.stringify(st));
  await browser.close();
  return errors;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let bad = 0;
  for (const [w, h] of [[390, 844], [440, 956]]) {
    console.log(`${w}x${h}`);
    try {
      const errs = await run(w, h);
      console.log(errs.length ? '  ERRORS\n  ' + errs.join('\n  ') : '  ok, no console errors');
      bad += errs.length;
    } catch (e) { console.log('  FAIL ' + e.message); bad++; }
  }
  process.exit(bad ? 1 : 0);
})();
