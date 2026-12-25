/* Keepfall — headless smoke test. Plays the first three campaign battles and
   the daily siege with real pointer drags (a bot that asks the same aiming
   solver the lords use for the ideal pull, then drags it on the canvas), at
   390x844 and 440x956. Recruits a unit and raises a banner, reloads, and
   fails on any console error, any battle lost or any state not kept.
   Usage: (server on :8788 serving the repo root)
     NODE_PATH=/opt/npm-tools/node_modules node bastion/web/tools/smoke.js */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/bastion/web/';
const OUT = process.env.OUT || path.join(require('os').tmpdir(), 'bastion-smoke-shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function playBattle(page, label) {
  await page.waitForFunction(() => window.__game.state.screen === 'battle', null, { timeout: 8000 });
  let shots = 0, shot = false; const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const st = await page.evaluate(() => { const M = window.__game.match; return M ? { phase: M.phase, over: M.over } : null; });
    if (!st || st.over) break;
    if (st.phase !== 'aim') { await sleep(120); continue; }
    // prefer the hardest-hitting ready unit, as a player would
    await page.evaluate(() => {
      const M = window.__game.match, order = ['bomb', 'cluster', 'catapult', 'ram', 'volley'];
      for (const id of order) { const i = M.squad.indexOf(id); if (i >= 0 && !(M.cds[0][id] > 0)) { document.querySelector(`.ucard[data-i="${i}"]`).click(); return; } }
    });
    const a = await page.evaluate(() => window.__game.aimFor());
    await page.mouse.move(a.sx, a.sy); await page.mouse.down();
    await page.mouse.move(a.ex, a.ey, { steps: 10 });
    if (!shot) { await page.screenshot({ path: path.join(OUT, `${label}-aim.png`) }); }
    await page.mouse.up(); shots++;
    if (!shot) { await sleep(500); await page.screenshot({ path: path.join(OUT, `${label}-flight.png`) }); shot = true; }
    await sleep(200);
  }
  await page.waitForFunction(() => window.__game.state.screen === 'result', null, { timeout: 10000 });
  await sleep(1100);
  await page.screenshot({ path: path.join(OUT, `${label}-result.png`) });
  return page.evaluate(() => window.__game.result);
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
    await page.screenshot({ path: path.join(OUT, `${tag}-home.png`) });
    for (let n = 1; n <= 3; n++) {
      if (n === 1) await page.click('#playCampaign'); else await page.click('#resNext');
      await page.waitForFunction(() => window.__game.state.screen === 'draft');
      await sleep(300);
      if (n === 1) await page.screenshot({ path: path.join(OUT, `${tag}-draft.png`) });
      await page.click('#draftGo');
      const r = await playBattle(page, `${tag}-battle${n}`);
      console.log(tag, `battle ${n}:`, r.won ? 'won' : 'LOST', '★'.repeat(r.stars), `rounds ${r.rounds}`, `shots ${r.shots}`, `+${r.coins}`);
      if (!r.won) fail++;
    }
    await page.click('#resHome'); await sleep(300);
    await page.click('#playDaily');
    const d = await playBattle(page, `${tag}-daily`);
    console.log(tag, 'daily:', d.won ? `toppled in ${d.shots}` : 'held', '★'.repeat(d.stars), `+${d.coins}`);
    if (d.kind !== 'daily') fail++;
    await page.click('#resHome'); await sleep(300);
    // recruit a unit and raise a banner
    await page.click('[data-tab="armory"]'); await sleep(300);
    const c0 = await page.evaluate(() => window.__game.Store.s.coins);
    await page.click('[data-unit="bomb"]'); await sleep(200);
    await page.screenshot({ path: path.join(OUT, `${tag}-armory.png`) });
    await page.click('[data-seg="banners"]'); await sleep(200);
    await page.click('[data-banner="crimson"]'); await sleep(200);
    await page.screenshot({ path: path.join(OUT, `${tag}-banners.png`) });
    const after = await page.evaluate(() => ({ coins: window.__game.Store.s.coins, units: window.__game.Store.s.units, banner: window.__game.Store.s.banner }));
    console.log(tag, 'armory: coins', c0, '->', after.coins, 'units', after.units.join(','), 'banner', after.banner);
    if (!after.units.includes('bomb') || after.banner !== 'crimson') fail++;
    for (const t of ['map', 'stats', 'settings']) { await page.click(`[data-tab="${t}"]`); await sleep(400); await page.screenshot({ path: path.join(OUT, `${tag}-${t}.png`) }); }
    await page.reload({ waitUntil: 'networkidle' });
    const kept = await page.evaluate(() => ({ level: window.__game.Store.s.level, banner: window.__game.Store.s.banner, won: window.__game.Store.s.stats.won, daily: Object.keys(window.__game.Store.s.daily).length }));
    console.log(tag, 'after reload:', JSON.stringify(kept));
    if (kept.level < 4 || kept.banner !== 'crimson' || kept.daily !== 1) fail++;
    console.log(tag, errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'no console errors');
    fail += errors.length;
    await ctx.close();
  }
  await browser.close();
  console.log(fail ? `FAILED (${fail})` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
