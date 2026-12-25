/* Sinkhole — App Store screenshots from the real build at 440x956 @3
   (1320x2868, the 6.9" size). The thumb-stick bot from smoke.js plays real
   towns and a real City Rush first, so every number on screen is earned.
   Usage: NODE_PATH=/opt/npm-tools/node_modules node sinkhole/web/tools/storeshots.js
   Output: sinkhole/store/screenshots/raw-*.png */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/sinkhole/web/';
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function steer(page, box, untilFn, maxMs = 300000) {
  const t0 = Date.now();
  await page.mouse.move(box.x, box.y); await page.mouse.down();
  while (Date.now() - t0 < maxMs) {
    if (await page.evaluate(untilFn)) break;
    const a = await page.evaluate(() => {
      const g = window.__game, sim = g.sim, me = g.player;
      if (!sim || !me || !me.alive) return null;
      let best = 0, tx = null, ty = null;
      const look = o => { if (o.state !== 0 || o.s > me.r * 0.9) return; const d = Math.hypot(o.x - me.x, o.y - me.y); const v = o.m / (d + 30); if (v > best) { best = v; tx = o.x; ty = o.y; } };
      sim.near(me.x, me.y, 320, look); if (tx === null) for (const o of sim.objects) look(o);
      let fx = 0, fy = 0;
      for (const h of sim.holes) { if (h === me || !h.alive || h.r < me.r * 1.18) continue; const d = Math.hypot(h.x - me.x, h.y - me.y) || 1; if (d < h.r + 160) { fx += (me.x - h.x) / d * 2; fy += (me.y - h.y) / d * 2; } }
      if (tx === null) return { x: 1, y: 0 };
      let dx = tx - me.x, dy = ty - me.y; const l = Math.hypot(dx, dy) || 1; dx = dx / l + fx; dy = dy / l + fy;
      const m = Math.hypot(dx, dy) || 1; return { x: dx / m, y: dy / m * 0.8 };
    });
    if (a) await page.mouse.move(box.x + a.x * 55, box.y + a.y * 55, { steps: 2 });
    await sleep(90);
  }
  await page.mouse.up();
}
const center = page => page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.6 }; });
const toResult = page => page.waitForFunction(() => window.__game.state.screen === 'result', null, { timeout: 30000 });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => { window.__game.timeScale = 3; });
  // towns 1-5, played for real
  for (let n = 1; n <= 5; n++) {
    if (n === 1) await page.click('#playLevel'); else await page.click('#resNext');
    await page.waitForFunction(() => window.__game.state.screen === 'run');
    await steer(page, await center(page), () => !window.__game.run || window.__game.run.ended);
    await toResult(page); await sleep(500);
  }
  // town 6: the shot mid-swallow, then its result with the stars in
  await page.click('#resNext');
  await page.waitForFunction(() => window.__game.state.screen === 'run');
  await steer(page, await center(page), () => window.__game.sim.pct > 24);
  await page.evaluate(() => { window.__game.timeScale = 1; });
  await steer(page, await center(page), () => false, 1400);
  await page.screenshot({ path: path.join(OUT, 'raw-2-solo.png') });
  await page.evaluate(() => { window.__game.timeScale = 3; });
  await steer(page, await center(page), () => !window.__game.run || window.__game.run.ended);
  await toResult(page); await sleep(1600);
  await page.screenshot({ path: path.join(OUT, 'raw-3-result.png') });
  // a City Rush: the frame when the hole has grown and rivals are on screen
  await page.click('#resHome'); await sleep(300);
  await page.click('#playRush');
  await page.waitForFunction(() => window.__game.state.screen === 'run');
  await steer(page, await center(page), () => window.__game.sim.time < 104);
  await page.evaluate(() => { window.__game.timeScale = 1; });
  // wait for a frame with at least two other holes in view
  await steer(page, await center(page), () => {
    const g = window.__game, v = g.run.view, me = g.player;
    const vis = g.sim.holes.filter(h => h !== me && h.alive && Math.abs(h.x - v.cx) * v.z < v.w / 2 - 30 && Math.abs(h.y - v.cy) * v.z * 0.8 < v.h / 2 - 80);
    return vis.length >= 2;
  }, 25000);
  await page.screenshot({ path: path.join(OUT, 'raw-1-rush.png') });
  await page.evaluate(() => { window.__game.timeScale = 3; });
  await steer(page, await center(page), () => !window.__game.run || window.__game.run.ended);
  await toResult(page); await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'raw-6-rushresult.png') });
  // spend coins on a look, then the shop and the town map
  await page.click('#resHome'); await sleep(300);
  await page.click('[data-tab="shop"]'); await sleep(300);
  await page.click('[data-skin="lava"]'); await sleep(300);
  await page.click('[data-skin="toxic"]').catch(() => {}); await sleep(300);
  await page.click('[data-skin="lava"]'); await sleep(2400);
  await page.screenshot({ path: path.join(OUT, 'raw-4-shop.png') });
  await page.click('[data-tab="map"]'); await sleep(700);
  await page.screenshot({ path: path.join(OUT, 'raw-5-map.png') });
  await page.click('[data-tab="home"]'); await sleep(1500);
  await page.screenshot({ path: path.join(OUT, 'raw-0-home.png') });
  console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'ok');
  await browser.close();
})();
