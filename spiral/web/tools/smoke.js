/* Spiral — headless smoke test.
   Plays levels 1-3 to the bottom and the daily tower, at 390x844 and at
   440x956, and fails on any console error. The bot reads the next ring
   through window.__game and turns the tower with pointer drags on the touch
   layer, through the game's own drag handler — the same events a finger makes.
   Usage: (server on :8788 serving the repo root)
     NODE_PATH=/opt/npm-tools/node_modules node spiral/web/tools/smoke.js */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/spiral/web/';
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots');
const { playTower, sleep } = require('./bot.js');

async function run(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const tag = `${w}x${h}`;
  await sleep(600);
  await page.screenshot({ path: path.join(SHOTS, `${tag}-home.png`) });
  await page.click('#play');
  let wins = 0, tries = 0;
  while (wins < 3 && tries < 12) {
    tries++;
    const lvl = await page.evaluate(() => window.__game.tower.def.n);
    if (tries === 1) { await sleep(900); await page.screenshot({ path: path.join(SHOTS, `${tag}-tutorial.png`) }); }
    const r = await playTower(page);
    console.log(`  ${tag} level ${lvl}: ${r ? (r.won ? `cleared ${'*'.repeat(r.stars)}` : `fell at ${r.pct}%`) + ` score ${r.score} smashes ${r.smashes} best drop ${r.combo}` : 'NO RESULT'}`);
    if (!r) break;
    if (r.won) { wins++; await page.screenshot({ path: path.join(SHOTS, `${tag}-clear${wins}.png`) }); }
    await page.click('#resNext'); await sleep(300);
  }
  await page.click('#pauseBtn'); await sleep(200); await page.click('#quit'); await sleep(300);
  await page.click('#dailyBtn'); await sleep(300);
  const d = await playTower(page);
  console.log(`  ${tag} daily: ${d ? `${d.won ? 'cleared' : `fell at ${d.pct}%`} score ${d.score}` : 'NO RESULT'}`);
  await page.screenshot({ path: path.join(SHOTS, `${tag}-daily.png`) });
  await page.click('#resHome'); await sleep(300);
  for (const t of ['levels', 'balls', 'stats', 'settings']) {
    await page.click(`[data-screen="home"] [data-go="${t}"]`); await sleep(400);
    await page.screenshot({ path: path.join(SHOTS, `${tag}-${t}.png`) });
    await page.click(`[data-screen="${t}"] [data-go="home"]`); await sleep(250);
  }
  const before = await page.evaluate(() => ({ u: window.__game.Store.s.unlocked, c: window.__game.Store.coins, d: window.__game.Store.dailyCount() }));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__game);
  const after = await page.evaluate(() => ({ u: window.__game.Store.s.unlocked, c: window.__game.Store.coins, d: window.__game.Store.dailyCount() }));
  const kept = JSON.stringify(before) === JSON.stringify(after);
  console.log(`  ${tag} saved state ${JSON.stringify(after)} ${kept ? 'survives reload' : 'LOST ON RELOAD'}`);
  await ctx.close();
  return { tag, ok: wins >= 3 && !!d && kept && after.d >= 1 && !errors.length, wins, errors };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const out = [];
  for (const [w, h] of [[390, 844], [440, 956]]) out.push(await run(browser, w, h));
  await browser.close();
  for (const o of out) console.log(`${o.tag}: ${o.ok ? 'PASS' : 'FAIL'} — ${o.wins} levels cleared, ${o.errors.length} console errors${o.errors.length ? ': ' + o.errors.slice(0, 3).join(' | ') : ''}`);
  process.exit(out.every(o => o.ok) ? 0 : 1);
})();
