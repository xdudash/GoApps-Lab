/* Rally — headless smoke test. Plays real cities through the real input:
   a thumb is held on the screen and steered every frame toward what the
   autopilot would do (window.__game.aiDir), as a player drags.
   Plays cities 1-3 and the daily at 390x844 and 440x956; fails on any console
   error or a city that is not cleared.
   Usage (server on :8788 serving the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node rally/web/tools/smoke.js [--shots] */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/';
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const TMP = path.join('/tmp', 'rally-smoke'); fs.mkdirSync(TMP, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* The thumb: installed in the page so it can steer every frame. It sends the
   same pointer events a finger does, to the same canvas. */
async function installThumb(page) {
  await page.evaluate(() => {
    if (window.__thumb) return;
    const cv = document.getElementById('cv');
    const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true,
      clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const th = window.__thumb = { on: false, down: false };
    const loop = () => {
      const g = window.__game;
      const cx = innerWidth / 2, cy = innerHeight * 0.62;
      if (th.on && g.screen === 'run' && g.round && !g.round.over) {
        if (!th.down) { ev('pointerdown', cx, cy); th.down = true; }
        const d = g.aiDir();
        ev('pointermove', cx + d[0] * 40, cy + d[1] * 40);
      } else if (th.down) { ev('pointerup', cx, cy); th.down = false; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

async function playRound(page, { speed = 3, shotAt = null, shotPath = null, thumb = true } = {}) {
  await installThumb(page);
  await page.evaluate(([s, t]) => { window.__game.speed = s; window.__thumb.on = t; }, [speed, thumb]);
  let shot = false; const t0 = Date.now();
  while (true) {
    const st = await page.evaluate(() => { const r = window.__game.round; return { screen: window.__game.screen, time: r ? r.time : 0, size: r && r.crowds[0].alive ? r.crowds[0].members.length + 1 : 0,
        inner: r ? Math.min(r.crowds[0].x, r.crowds[0].y, r.city.W - r.crowds[0].x, r.city.H - r.crowds[0].y) : 0 }; });
    if (st.screen !== 'run') break;
    if (shotAt !== null && !shot && (typeof shotAt === 'function' ? shotAt(st) : st.time >= shotAt)) {
      await page.evaluate(() => { window.__game.speed = 0; window.__thumb.on = false; });
      await sleep(300);
      await page.screenshot({ path: shotPath }); shot = true;
      await page.evaluate(([s, t]) => { window.__game.speed = s; window.__thumb.on = t; }, [speed, thumb]);
    }
    if (Date.now() - t0 > 150000) throw new Error('round did not finish');
    await sleep(60);
  }
  await page.evaluate(() => { window.__thumb.on = false; });
  await page.waitForFunction(() => window.__game.screen === 'result', null, { timeout: 8000 });
  await sleep(1100);
  return page.evaluate(() => window.__game.round.result);
}

(async () => {
  const browser = await chromium.launch();
  let failed = false;
  for (const [w, h] of [[390, 844], [440, 956]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: SHOTS && w === 440 ? 3 : 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${BASE}rally/web/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__game);
    await page.evaluate(() => { localStorage.clear(); });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__game);
    await page.screenshot({ path: `${TMP}/${w}-home-first.png` });
    const big = SHOTS && w === 440;
    for (let n = 1; n <= 3; n++) {
      // city 1 is started from the PLAY button like a new player would
      if (n === 1) await page.click('#play'); else await page.evaluate(k => window.__game.startLevel(k), n);
      if (n === 1) { await sleep(700); await page.screenshot({ path: `${TMP}/${w}-tutorial.png` }); }
      const res = await playRound(page, { shotAt: n === 3 ? 12 : null, shotPath: big ? path.join(OUT, 'raw-1-run.png') : `${TMP}/${w}-run-${n}.png` });
      console.log(`${w}x${h} city ${n}: place ${res.place}, crowd ${res.size}, peak ${res.peak}, ${res.passed ? 'cleared' : 'NOT cleared'} (${res.why}, ${res.time.toFixed(0)}s)`);
      if (!res.passed) {
        // a lost city is retried, as a player would
        console.log('  retrying'); await page.evaluate(k => window.__game.startLevel(k), n);
        const r2 = await playRound(page);
        console.log(`  retry: place ${r2.place}, ${r2.passed ? 'cleared' : 'NOT cleared'}`);
        if (!r2.passed) failed = true;
      }
      await page.screenshot({ path: big && n === 3 ? path.join(OUT, 'raw-3-result.png') : `${TMP}/${w}-result-${n}.png` });
    }
    // a big crowd mid-round for the second store shot
    // (played by the autopilot directly, so the shot shows a crowd at its best)
    await page.evaluate(() => { window.__game.startLevel(5); window.__game.round.autopilot = true; });
    const r8 = await playRound(page, { thumb: false, shotAt: st => (st.size >= 110 && st.inner > 220) || st.time >= 70, shotPath: big ? path.join(OUT, 'raw-2-run.png') : `${TMP}/${w}-run-8.png` });
    console.log(`${w}x${h} city 5 (autopilot): place ${r8.place}, peak ${r8.peak}, ${r8.passed ? 'cleared' : 'not cleared'}`);
    // daily
    await page.evaluate(() => window.__game.go('home'));
    await sleep(300);
    await page.click('#daily');
    const rd = await playRound(page);
    console.log(`${w}x${h} daily: place ${rd.place}, peak ${rd.peak}`);
    const st = await page.evaluate(() => window.__game.state);
    if (!st.daily || !Object.keys(st.daily).length) { console.log('daily not recorded'); failed = true; }
    // persistence survives a reload
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => !!window.__game);
    const st2 = await page.evaluate(() => window.__game.state);
    if (st2.unlocked < 4) { console.log('progress lost on reload'); failed = true; }
    console.log(`${w}x${h} after reload: unlocked ${st2.unlocked}, coins ${st2.coins}`);
    // every other screen
    for (const s of ['home', 'levels', 'shop', 'stats', 'settings']) {
      await page.evaluate(x => window.__game.go(x), s); await sleep(450);
      await page.screenshot({ path: `${TMP}/${w}-${s}.png` });
    }
    // buy the first crew we can afford through the real button
    await page.evaluate(() => window.__game.go('shop')); await sleep(300);
    const bought = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.skin:not(.cant):not(.wearing)')][0]; if (!b) return null; b.click(); return b.dataset.id;
    });
    console.log(`${w}x${h} bought crew: ${bought || 'none affordable'}`);
    await sleep(400);
    if (big) {
      await page.screenshot({ path: path.join(OUT, 'raw-4-shop.png') });
      await page.evaluate(() => window.__game.go('levels')); await sleep(600);
      await page.screenshot({ path: path.join(OUT, 'raw-5-cities.png') });
    }
    if (errors.length) { console.log('CONSOLE ERRORS:', errors); failed = true; }
    else console.log(`${w}x${h}: no console errors`);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? 'SMOKE FAILED' : 'SMOKE OK');
  process.exit(failed ? 1 : 0);
})();
