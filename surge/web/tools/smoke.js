/* Surge — headless smoke test. Plays real levels through the real input: a
   thumb held on the battle screen slides to where the autopilot would aim
   (window.__game.aiMove) every frame and taps the champion button when it is
   ready, sending the same pointer events a finger does.
   Plays levels 1-3 and the daily at 390x844 and 440x956, buys an upgrade
   and a squad, reloads to check the save, and fails on any console error.
   Usage (server on :8788 serving the repo root):
     NODE_PATH=/opt/npm-tools/node_modules node surge/web/tools/smoke.js [--shots] */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/';
const SHOTS = process.argv.includes('--shots');
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const TMP = '/tmp/surge-smoke'; fs.mkdirSync(TMP, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function installThumb(page) {
  await page.evaluate(() => {
    if (window.__thumb) return;
    const cv = document.getElementById('cv'), champ = document.getElementById('champBtn');
    const ev = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const th = window.__thumb = { on: false, down: false };
    const loop = () => {
      const g = window.__game;
      const a = th.on && g.screen === 'run' ? g.aiMove() : null;
      if (a) {
        const [x, y] = g.toScreen(a.x, 610);
        if (!th.down) { ev(cv, 'pointerdown', x, y); th.down = true; } else ev(cv, 'pointermove', x, y);
        if (a.champ) ev(champ, 'pointerdown', 0, 0);
      } else if (th.down) { ev(cv, 'pointerup', 0, 0); th.down = false; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
async function playBattle(page, { speed = 3, shotAt = null, shotPath = null } = {}) {
  await installThumb(page);
  await page.evaluate(s => { window.__game.speed = s; window.__thumb.on = true; }, speed);
  let shot = false; const t0 = Date.now();
  while (true) {
    const st = await page.evaluate(() => ({ screen: window.__game.screen, t: window.__game.battle ? window.__game.battle.t : 0 }));
    if (st.screen !== 'run') break;
    if (shotAt !== null && !shot && st.t >= shotAt) {
      await page.evaluate(() => { window.__game.speed = 0; });
      await sleep(300); await page.screenshot({ path: shotPath }); shot = true;
      await page.evaluate(s => { window.__game.speed = s; }, speed);
    }
    if (Date.now() - t0 > 150000) throw new Error('battle did not finish');
    await sleep(60);
  }
  await page.evaluate(() => { window.__thumb.on = false; });
  await sleep(1000);
  return page.evaluate(() => window.__game.battle.result);
}

(async () => {
  const browser = await chromium.launch();
  let failed = false;
  for (const [w, h] of [[390, 844], [440, 956]]) {
    const big = SHOTS && w === 440;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: big ? 3 : 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${BASE}surge/web/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__game);
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => !!window.__game);
    await page.screenshot({ path: `${TMP}/${w}-home-first.png` });
    for (let n = 1; n <= 3; n++) {
      if (n === 1) await page.click('#play'); else await page.evaluate(k => window.__game.startLevel(k), n);
      if (n === 1) { await sleep(900); await page.screenshot({ path: `${TMP}/${w}-tutorial.png` }); }
      const r = await playBattle(page, { shotAt: n === 3 ? 9 : null, shotPath: `${TMP}/${w}-battle-${n}.png` });
      console.log(`${w}x${h} level ${n}: ${r.won ? 'WON' : 'lost'} in ${r.time.toFixed(0)}s, wall ${r.wallLeft}/${r.wallMax}, stars ${r.stars}, sent ${r.made}, peak ${r.peak}`);
      if (!r.won) failed = true;
      await page.screenshot({ path: big && n === 3 ? path.join(OUT, 'raw-3-result.png') : `${TMP}/${w}-result-${n}.png` });
    }
    // buy an upgrade through the real button on home
    await page.evaluate(() => window.__game.go('home')); await sleep(400);
    const before = await page.evaluate(() => ({ ...window.__game.state.up }));
    await page.click('.up[data-id="rate"]'); await sleep(200);
    const after = await page.evaluate(() => ({ ...window.__game.state.up }));
    console.log(`${w}x${h} fire rate upgrade: ${before.rate} -> ${after.rate}`);
    if (after.rate !== before.rate + 1) failed = true;
    // daily
    await page.click('#daily');
    const rd = await playBattle(page);
    console.log(`${w}x${h} daily: ${rd.won ? 'WON' : 'lost'} in ${rd.time.toFixed(0)}s, sent ${rd.made}`);
    // reload keeps progress
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForFunction(() => !!window.__game);
    const st = await page.evaluate(() => window.__game.state);
    console.log(`${w}x${h} after reload: unlocked ${st.unlocked}, coins ${st.coins}, rate ${st.up.rate}`);
    if (st.unlocked < 4 || st.up.rate < 2 || !Object.keys(st.daily).length) { console.log('progress lost'); failed = true; }
    // two later levels, played the same way, for the store's battle shots
    for (const [lv, at, file] of [[8, 13, 'raw-1-battle.png'], [5, 11, 'raw-2-battle.png']]) {
      await page.evaluate(k => window.__game.startLevel(k), lv);
      const rl = await playBattle(page, { shotAt: at, shotPath: big ? path.join(OUT, file) : `${TMP}/${w}-battle-L${lv}.png` });
      console.log(`${w}x${h} level ${lv}: ${rl.won ? 'WON' : 'lost'} in ${rl.time.toFixed(0)}s, sent ${rl.made}, peak ${rl.peak}`);
    }
    for (const s of ['home', 'levels', 'shop', 'stats', 'settings']) { await page.evaluate(x => window.__game.go(x), s); await sleep(450); await page.screenshot({ path: `${TMP}/${w}-${s}.png` }); }
    await page.evaluate(() => window.__game.go('shop')); await sleep(300);
    const bought = await page.evaluate(() => { const b = [...document.querySelectorAll('.skin:not(.cant):not(.owned)')][0]; if (!b) return null; b.click(); return b.dataset.id; });
    console.log(`${w}x${h} bought squad: ${bought || 'none affordable'}`);
    await sleep(400);
    if (big) {
      await page.screenshot({ path: path.join(OUT, 'raw-4-squads.png') });
      await page.evaluate(() => window.__game.go('home')); await sleep(900);
      await page.screenshot({ path: path.join(OUT, 'raw-5-home.png') });
    }
    if (errors.length) { console.log('CONSOLE ERRORS:', errors); failed = true; } else console.log(`${w}x${h}: no console errors`);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? 'SMOKE FAILED' : 'SMOKE OK');
  process.exit(failed ? 1 : 0);
})();
