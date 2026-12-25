/* Tally — headless smoke test. Plays levels 1-3 to the finish line by really
   dragging the mouse on the canvas (a bot reads the track and steers like a
   thumb would), plays the daily track and an endless run, buys a snake,
   visits every screen, checks state survives a reload, and fails on any
   console error. Runs at 390x844 and 440x956.
   Usage (server on :8788 serving the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node tally/web/tools/smoke.js
   Screenshots go to tally/mockups/shots/. */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/tally/web/';
const OUT = path.join(__dirname, '..', '..', 'mockups', 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Holds the mouse down and keeps moving it so the head goes where the bot
 *  wants, until the run ends. Returns the run's outcome. */
async function playRun(page, { shotAt = null, shot = null, maxMs = 150000, stopAfter = Infinity } = {}) {
  const box = await page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  const y = box.t + box.h * 0.8;
  let x = box.l + box.w / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const t0 = Date.now(); let shotDone = false;
  for (;;) {
    const s = await page.evaluate(() => {
      const g = window.__game.run; if (!g) return null;
      g.strict = true;   // the bot keeps to the planned route
      return { over: g.over, fin: g.finished, want: g.botTarget(), ax: g.anchor ? g.anchor.px : null, ahx: g.anchor ? g.anchor.hx : null, L: g.lay.L, hy: g.hy };
    });
    if (!s || s.over || s.fin) break;
    if (s.ax != null && Date.now() - t0 < stopAfter) {
      x = s.ax + (s.want - s.ahx) * s.L / 1.15;
      x = Math.max(box.l + 2, Math.min(box.l + box.w - 2, x));
      await page.mouse.move(x, y);
    }
    if (shot && !shotDone && s.hy > shotAt) { await shot(); shotDone = true; }
    if (Date.now() - t0 > maxMs) throw new Error('run did not end');
    await sleep(16);
  }
  await page.mouse.up();
  await page.waitForSelector('#result:not([hidden])', { timeout: 5000 });
  await sleep(1200);
  return page.evaluate(() => { const g = window.__game.run; return { finished: g.finished, len: g.len, score: g.score, dist: g.distance() }; });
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
  await sleep(2500); await shot('1-home');

  await page.click('#playLevel'); await sleep(700); await shot('2-ready');
  for (let n = 1; n <= 3; n++) {
    const r = await playRun(page, n === 3 ? { shotAt: 14, shot: () => shot('3-run') } : {});
    console.log(`  level ${n}: ${r.finished ? 'finished' : 'OUT'} with ${r.len} balls, ${r.score} points`);
    if (!r.finished) throw new Error(`level ${n} not finished`);
    if (n === 2) await shot('4-level-done');
    await page.click('#resMain'); await sleep(500);
  }
  await page.click('#runBack'); await sleep(300);
  // daily, from the home screen
  await page.evaluate(() => window.__game.go('home')); await sleep(300);
  await page.click('#dailyBtn'); await sleep(500);
  const d = await playRun(page, { shotAt: 30, shot: () => shot('5-daily-run') });
  console.log(`  daily: ${d.finished ? 'finished' : 'out'} ${d.score} points`);
  await shot('6-daily-done');
  const daily = await page.evaluate(() => Object.keys(window.__game.state.daily).length);
  if (daily !== 1) throw new Error('daily not recorded');
  // endless
  await page.click('#resHome'); await sleep(300);
  await page.click('#playEndless'); await sleep(500);
  // steer for 25 s, then let go of the wheel so the run ends on its own
  const e = await playRun(page, { stopAfter: 25000 });
  console.log(`  endless: ${e.score} points, ${e.dist} m`);
  await shot('7-endless-done');
  // shop
  await page.click('#resHome'); await sleep(300);
  await page.click('#tabbar [data-go="shop"]'); await sleep(400);
  await page.click('.skin[data-id="volt"]'); await sleep(200);
  await page.click('.sheet [data-y]'); await sleep(300);
  if ((await page.evaluate(() => window.__game.state.skin)) !== 'volt') throw new Error('purchase failed');
  await shot('8-shop');
  await page.click('#tabbar [data-go="levels"]'); await sleep(500); await shot('9-levels');
  await page.click('#tabbar [data-go="stats"]'); await sleep(400); await shot('10-stats');
  await page.evaluate(() => window.__game.go('settings')); await sleep(300); await shot('11-settings');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const st = await page.evaluate(() => ({ u: window.__game.state.unlocked, s: window.__game.state.skin, runs: window.__game.state.totals.runs }));
  if (st.u !== 4 || st.s !== 'volt' || st.runs < 5) throw new Error('state lost on reload ' + JSON.stringify(st));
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
