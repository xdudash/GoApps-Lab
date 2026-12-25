/* Sinkhole — headless smoke test. Plays the first three Clean Sweep towns, the
   daily town and one City Rush by steering the hole with real pointer drags
   (a thumb-stick bot that heads for the best thing it can eat), at 390x844 and
   440x956, and fails on any console error or on a town not passed.
   Usage: (server on :8788 serving the repo root)
     NODE_PATH=/opt/npm-tools/node_modules node sinkhole/web/tools/smoke.js */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/sinkhole/web/';
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'sinkhole-smoke-shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Where should the stick point? The best mass-per-distance that fits, away
 *  from bigger holes. Returned as a unit vector in screen space. */
async function aim(page) {
  return page.evaluate(() => {
    const g = window.__game, sim = g.sim, me = g.player;
    if (!sim || !me || !me.alive) return null;
    let best = 0, tx = null, ty = null;
    const look = o => {
      if (o.state !== 0 || o.s > me.r * 0.9) return;
      const d = Math.hypot(o.x - me.x, o.y - me.y);
      const v = o.m / (d + 30);
      if (v > best) { best = v; tx = o.x; ty = o.y; }
    };
    sim.near(me.x, me.y, 320, look);
    if (tx === null) for (const o of sim.objects) look(o);
    let fx = 0, fy = 0;
    for (const h of sim.holes) {
      if (h === me || !h.alive || h.r < me.r * 1.18) continue;
      const d = Math.hypot(h.x - me.x, h.y - me.y) || 1;
      if (d < h.r + 160) { fx += (me.x - h.x) / d * 2; fy += (me.y - h.y) / d * 2; }
    }
    if (tx === null) return { x: fx || 1, y: fy };
    let dx = tx - me.x, dy = ty - me.y; const l = Math.hypot(dx, dy) || 1;
    dx = dx / l + fx; dy = dy / l + fy;
    const m = Math.hypot(dx, dy) || 1;
    return { x: dx / m, y: dy / m * 0.8 };
  });
}

async function playRun(page, label) {
  await page.waitForFunction(() => window.__game.state.screen === 'run', null, { timeout: 8000 });
  const box = await page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.6 }; });
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  let shot = false; const t0 = Date.now();
  while (Date.now() - t0 < 400000) {
    const over = await page.evaluate(() => !window.__game.run || window.__game.run.ended);
    if (over) break;
    const a = await aim(page);
    if (a) await page.mouse.move(box.x + a.x * 55, box.y + a.y * 55, { steps: 2 });
    if (!shot && Date.now() - t0 > 2500) { await page.screenshot({ path: path.join(OUT, `${label}-play.png`) }); shot = true; }
    await sleep(90);
  }
  await page.mouse.up();
  await page.waitForFunction(() => window.__game.state.screen === 'result', null, { timeout: 8000 });
  await sleep(900);
  await page.screenshot({ path: path.join(OUT, `${label}-result.png`) });
  return page.evaluate(() => { const r = window.__game.result; return { kind: r.kind, pct: r.pct, stars: r.stars, place: r.place, score: r.score, coins: r.coins }; });
}

(async () => {
  const browser = await chromium.launch();
  let fail = 0;
  for (const [w, h] of [[390, 844], [440, 956]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__game);
    await page.evaluate(() => { window.__game.timeScale = 2; });
    const tag = `${w}x${h}`;
    for (let n = 1; n <= 3; n++) {
      if (n === 1) { await page.click('#playLevel'); }
      else { await page.click('#resNext'); }   // "Next town" on the result screen
      const r = await playRun(page, `${tag}-level${n}`);
      const ok = r.stars >= 1;
      if (!ok) fail++;
      console.log(tag, `level ${n}:`, Math.floor(r.pct) + '%', '★'.repeat(r.stars), '+' + r.coins, ok ? 'ok' : 'NOT PASSED');
    }
    await page.click('#resHome'); await sleep(300);
    await page.click('#playDaily');
    const d = await playRun(page, `${tag}-daily`);
    console.log(tag, 'daily:', Math.floor(d.pct) + '%', '★'.repeat(d.stars), '+' + d.coins);
    if (d.kind !== 'daily') fail++;
    await page.click('#resNext');               // City Rush from the daily result
    const rr = await playRun(page, `${tag}-rush`);
    console.log(tag, 'rush: place', rr.place, 'score', rr.score, '+' + rr.coins);
    if (rr.kind !== 'rush') fail++;
    // shop, map, stats, settings; then buy and equip a look
    const coins = await page.evaluate(() => window.__game.Store.s.coins);
    await page.click('#resHome'); await sleep(300);
    for (const t of ['map', 'shop', 'stats', 'settings']) {
      await page.click(`[data-tab="${t}"]`); await sleep(500);
      await page.screenshot({ path: path.join(OUT, `${tag}-${t}.png`) });
    }
    await page.click('[data-tab="shop"]'); await sleep(300);
    await page.click('[data-skin="lava"]'); await sleep(300);
    const after = await page.evaluate(() => ({ coins: window.__game.Store.s.coins, skin: window.__game.Store.s.skin }));
    console.log(tag, 'shop: coins', coins, '->', after.coins, 'skin', after.skin);
    // persistence across a reload
    await page.reload({ waitUntil: 'networkidle' });
    const kept = await page.evaluate(() => ({ level: window.__game.Store.s.level, skin: window.__game.Store.s.skin, daily: Object.keys(window.__game.Store.s.daily).length }));
    console.log(tag, 'after reload:', JSON.stringify(kept));
    if (kept.level < 4 || kept.daily !== 1) fail++;
    await page.click('[data-tab="home"]'); await sleep(800);
    await page.screenshot({ path: path.join(OUT, `${tag}-home.png`) });
    console.log(tag, errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'no console errors');
    fail += errors.length;
    await ctx.close();
  }
  await browser.close();
  console.log(fail ? `FAILED (${fail})` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
