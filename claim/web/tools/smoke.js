/* Claim — headless smoke test.
   Plays levels 1-3 to a win with real swipes, then the daily island, at
   390x844 and at 440x956, and fails on any console error.
   The bot reads the island through window.__game and steers with pointer
   swipes on the canvas, through the game's own swipe handler.
   Usage: (server on :8788 serving the repo root)
     NODE_PATH=/opt/npm-tools/node_modules node claim/web/tools/smoke.js
   Env: SPEED=1..4 simulation steps per frame (default 1), SHOTS=dir */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/claim/web/';
const SPEED = +(process.env.SPEED || 1);
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots');
const { playRound, sleep } = require('./bot.js');

async function run(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(s => { window.__game.speed = s; }, SPEED);
  const tag = `${w}x${h}`;
  await page.screenshot({ path: path.join(SHOTS, `${tag}-home.png`) });
  await page.click('#play');
  let wins = 0, tries = 0;
  while (wins < 3 && tries < 10) {
    tries++;
    const lvl = await page.evaluate(() => window.__game.match.def.n);
    const r = await playRound(page);
    console.log(`  ${tag} level ${lvl}: ${r ? (r.won ? `won ${'*'.repeat(r.stars)}` : `lost (${r.why})`) + ` ${r.pct}% kos ${r.kos}` : 'NO RESULT'}`);
    if (!r) break;
    if (r.won) { wins++; await page.screenshot({ path: path.join(SHOTS, `${tag}-win${wins}.png`) }); }
    await page.click('#rNext');
    await sleep(400);
  }
  await page.click('#pauseBtn'); await sleep(200); await page.click('#quit'); await sleep(300);
  await page.click('#dailyBtn');
  await sleep(300);
  const d = await playRound(page);
  console.log(`  ${tag} daily: ${d ? `${d.why} ${d.pct}%` : 'NO RESULT'}`);
  await page.screenshot({ path: path.join(SHOTS, `${tag}-daily.png`) });
  await page.click('#rHome'); await sleep(300);
  for (const t of ['levels', 'skins', 'stats']) { await page.click(`[data-tab="${t}"]`); await sleep(350); await page.screenshot({ path: path.join(SHOTS, `${tag}-${t}.png`) }); }
  await page.click('[data-tab="home"]'); await sleep(200);
  await page.click('[data-go="settings"]'); await sleep(200);
  await page.screenshot({ path: path.join(SHOTS, `${tag}-settings.png`) });
  // state survives a reload
  const before = await page.evaluate(() => ({ u: window.__game.Store.s.unlocked, c: window.__game.Store.coins, d: window.__game.Store.dailyCount() }));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const after = await page.evaluate(() => ({ u: window.__game.Store.s.unlocked, c: window.__game.Store.coins, d: window.__game.Store.dailyCount() }));
  const kept = JSON.stringify(before) === JSON.stringify(after);
  console.log(`  ${tag} saved state ${JSON.stringify(after)} ${kept ? 'survives reload' : 'LOST ON RELOAD'}`);
  await ctx.close();
  return { tag, ok: wins >= 3 && d && kept && !errors.length && after.d >= 1, wins, errors };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const out = [];
  for (const [w, h] of [[390, 844], [440, 956]]) out.push(await run(browser, w, h));
  await browser.close();
  for (const o of out) console.log(`${o.tag}: ${o.ok ? 'PASS' : 'FAIL'} — ${o.wins} levels won, ${o.errors.length} console errors${o.errors.length ? ': ' + o.errors.slice(0, 3).join(' | ') : ''}`);
  process.exit(out.every(o => o.ok) ? 0 : 1);
})();
