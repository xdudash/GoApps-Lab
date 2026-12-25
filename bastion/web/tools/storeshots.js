/* Keepfall — App Store screenshots from the real build at 440x956 @3
   (1320x2868, the 6.9" size). The smoke-test gunner plays real battles first
   (real pointer drags, the lords' own solver for the pull), so the realm,
   the armory and the chronicle show earned progress.
   Usage: NODE_PATH=/opt/npm-tools/node_modules node bastion/web/tools/storeshots.js
   Output: bastion/store/screenshots/raw-*.png */
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8788/bastion/web/';
const OUT = path.join(__dirname, '..', '..', 'store', 'screenshots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function shootOnce(page, prefer, holdShot) {
  await page.evaluate(order => {
    const M = window.__game.match;
    for (const id of order) { const i = M.squad.indexOf(id); if (i >= 0 && !(M.cds[0][id] > 0)) { document.querySelector(`.ucard[data-i="${i}"]`).click(); return; } }
  }, prefer);
  const a = await page.evaluate(() => window.__game.aimFor());
  await page.mouse.move(a.sx, a.sy); await page.mouse.down();
  await page.mouse.move(a.ex, a.ey, { steps: 12 });
  if (holdShot) { await sleep(250); await page.screenshot({ path: path.join(OUT, holdShot) }); }
  await page.mouse.up();
}
async function battle(page, prefer, shots = {}) {
  await page.waitForFunction(() => window.__game.state.screen === 'battle');
  let k = 0;
  for (;;) {
    const st = await page.evaluate(() => { const M = window.__game.match; return M ? { phase: M.phase, over: M.over } : null; });
    if (!st || st.over) break;
    if (st.phase !== 'aim') { await sleep(100); continue; }
    k++;
    await shootOnce(page, prefer, shots.aim && k === shots.aim ? shots.aimFile : null);
    if (shots.impact && k === shots.impact) {
      // the frame right after the shot lands, with blocks in the air
      await page.waitForFunction(() => { const M = window.__game.match; return M && (M.f.bodies.length > 0 || M.parts.length > 30); }, null, { timeout: 8000 }).catch(() => {});
      await sleep(120);
      await page.screenshot({ path: path.join(OUT, shots.impactFile) });
    }
    await sleep(150);
  }
  await page.waitForFunction(() => window.__game.state.screen === 'result', null, { timeout: 15000 });
  await sleep(1400);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => { window.__game.timeScale = 2; });
  const order = ['bomb', 'cluster', 'catapult', 'ram', 'volley'];
  for (let n = 1; n <= 3; n++) {
    if (n === 1) await page.click('#playCampaign'); else await page.click('#resNext');
    await page.waitForFunction(() => window.__game.state.screen === 'draft'); await sleep(200);
    await page.click('#draftGo');
    await battle(page, order);
  }
  // recruit the Bomber with the winnings and take it to battle 4
  await page.click('#resHome'); await sleep(200);
  await page.click('[data-tab="armory"]'); await sleep(200);
  await page.click('[data-unit="bomb"]'); await sleep(300);
  await page.click('[data-tab="home"]'); await sleep(200);
  await page.click('#playCampaign'); await page.waitForFunction(() => window.__game.state.screen === 'draft'); await sleep(200);
  await page.click('[data-d="mason"]'); await sleep(100);   // drop the mason
  await page.click('[data-d="bomb"]'); await sleep(200);
  await page.screenshot({ path: path.join(OUT, 'raw-6-draft.png') });
  await page.evaluate(() => { window.__game.timeScale = 1; });
  await page.click('#draftGo');
  await battle(page, ['catapult', 'bomb', 'volley'], { aim: 1, aimFile: 'raw-1-aim.png', impact: 2, impactFile: 'raw-2-impact.png' });
  await page.screenshot({ path: path.join(OUT, 'raw-3-result.png') });
  await page.evaluate(() => { window.__game.timeScale = 2; });
  // one more win so a banner can be raised, then armory, realm, chronicle
  await page.click('#resNext'); await page.waitForFunction(() => window.__game.state.screen === 'draft'); await sleep(200);
  await page.click('#draftGo'); await battle(page, order);
  await page.click('#resHome'); await sleep(200);
  await page.click('[data-tab="armory"]'); await sleep(200);
  await page.click('[data-seg="banners"]'); await sleep(200);
  await page.click('[data-banner="crimson"]'); await sleep(200);
  await page.click('[data-seg="units"]'); await sleep(400);
  await page.screenshot({ path: path.join(OUT, 'raw-4-armory.png') });
  await page.click('[data-tab="map"]'); await sleep(600);
  await page.screenshot({ path: path.join(OUT, 'raw-5-realm.png') });
  await page.click('[data-tab="stats"]'); await sleep(500);
  await page.screenshot({ path: path.join(OUT, 'raw-7-chronicle.png') });
  await page.click('[data-tab="home"]'); await sleep(2500);
  await page.screenshot({ path: path.join(OUT, 'raw-0-home.png') });
  console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'ok');
  await browser.close();
})();
