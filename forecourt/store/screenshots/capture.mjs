/* Takes the App Store screenshots by playing the game.
 *
 * Nothing here is mocked up: the bot buys a car on CarBay, haggles for it,
 * has it delivered, takes it in, prepares it, prices it and sells it, and the
 * pictures are of whatever the game actually looked like at that moment. A
 * screenshot of a hand-built fake is a promise the game has to keep later.
 *
 *   node store/screenshots/capture.mjs
 */

import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const URL = process.env.FORECOURT_URL || 'http://127.0.0.1:8788/forecourt/build/index.html';

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 402, height: 874 }, deviceScaleFactor: 3,
  hasTouch: true, isMobile: true
});
await ctx.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', e => problems.push(e.message));

const shot = async name => {
  await page.waitForTimeout(260);
  await page.screenshot({ path: path.join(here, `raw-${name}.png`) });
  console.log('  ', name);
};
const tab = async t => { await page.evaluate(t => window.__game.go(t), t); await page.waitForTimeout(420); };

// Toasts are for the player, not for the App Store: a screenshot with a
// passing notification half over the content looks like a bug report.
await ctx.addInitScript(() => {
  const hide = () => {
    const t = document.getElementById('toast');
    if (t) { t.hidden = true; t.style.display = 'none'; }
  };
  setInterval(hide, 60);
});

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.click('#introSkip'); await page.waitForTimeout(500); if (await page.$('#letterOk')) await page.click('#letterOk');
await page.waitForTimeout(400);

console.log('playing…');

/* ---------------------------------------------------- 1. the marketplace */
await tab('browser');
await page.click('[data-site="carbay"]');
await page.waitForTimeout(500);
await shot('1-carbay');

/* --------------------------- 2. a wound-back clock, caught for fifty pounds */
const clocked = await page.evaluate(() => {
  const { G, S, view, go } = window.__game;
  G.cash = 200000;
  for (let i = 0; i < 500; i++) {
    S.refreshCarBay(G, 14);
    const l = G.carbay.find(x => x.car.clocked && x.car.year < 2020);
    if (l) { view.listingId = l.id; view.talk = []; go(null, 'listing'); return true; }
    G.carbay = [];
  }
  return false;
});
if (clocked) {
  await page.evaluate(() => {
    const c = [...document.querySelectorAll('#listingBody .card')]
      .find(x => x.textContent.toLowerCase().includes('paperwork'));
    if (c) c.scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(350);
  await shot('2-paperwork');
  await page.click('#doCheck').catch(() => {});
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const c = [...document.querySelectorAll('#listingBody .card')]
      .find(x => x.textContent.includes('Mileage'));
    if (c) c.scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(350);
  await shot('3-clocked');
  await page.click('#lBack').catch(() => {});
  await page.waitForTimeout(300);
}

/* ------------------------------------------- 4. the advert, in full */
const picked = await page.evaluate(() => {
  const { G } = window.__game;
  // something mid-priced with plenty of equipment, which is what the card is for
  const best = G.carbay
    .filter(l => l.ask < 18000)
    .sort((a, b) => (b.car.kit.length) - (a.car.kit.length))[0] || G.carbay[0];
  return G.carbay.indexOf(best);
});
// open it directly: the list on screen is filtered, so its order is not
// the order of G.carbay and an index would land on the wrong car
await page.evaluate(i => {
  const { G, view, go } = window.__game;
  const l = G.carbay[i]; view.listingId = l.id; view.talk = []; go(null, 'listing');
}, picked);
await page.waitForTimeout(500);
await page.click('#doResearch');
await page.waitForTimeout(400);
await page.click('#doCheck').catch(() => {});
await page.waitForTimeout(400);
await shot('4-listing');

/* ------------------------------------------------------ 3. the haggle */
await page.click('#doHaggle');
await page.waitForTimeout(400);
await page.locator('[data-q]').nth(1).click();       // 85% of the asking price
await page.waitForTimeout(250);
await shot('5-haggle');
await page.click('#padSay');
await page.waitForTimeout(500);

// keep going until they agree, then stop
for (let i = 0; i < 5; i++) {
  const state = await page.evaluate(() => {
    const { G, view } = window.__game;
    const l = G.carbay.find(x => x.id === view.listingId);
    return l ? (l.deal ? 'deal' : l.dead ? 'dead' : 'open') : 'gone';
  });
  if (state !== 'open') break;
  await page.click('#doHaggle');
  await page.waitForTimeout(300);
  await page.locator('[data-q]').nth(2 + (i % 2)).click();
  await page.waitForTimeout(150);
  await page.click('#padSay');
  await page.waitForTimeout(400);
}

/* --------------------------------------------- 4. six ways to get it home */
const agreed = await page.evaluate(() => {
  const { G, view } = window.__game;
  const l = G.carbay.find(x => x.id === view.listingId);
  return !!(l && l.deal);
});
if (agreed) {
  await page.click('#doPickup');
  await page.waitForTimeout(450);
  await shot('6-pickup');
  await page.locator('[data-pick]:not([disabled])').first().click();
  await page.waitForTimeout(600);
}

/* --------------------------------------------------- 5. the handover */
await page.evaluate(() => {
  const { G, S } = window.__game;
  G.cash = Math.max(G.cash, 26000);
  for (let i = 0; i < 60 && !G.incoming.some(x => x.here); i++) S.tick(G, 4);
});
await tab('vehicles');
const arriving = await page.$('[data-arrive]');
if (arriving) {
  await arriving.click();
  await page.waitForTimeout(600);
  await shot('7-handover');
  await page.click('#arrAccept');
  await page.waitForTimeout(700);
}

/* ------------------------------------------------- 6. getting it ready */
await page.evaluate(() => {
  const { G, S } = window.__game;
  // a pitch with a workshop, or the Service tab has nothing to show
  G.cash += 30000;
  S.movePitch(G, 1);
  // a second and third car, so the pitch is not a lonely place
  for (const l of G.carbay.filter(x => x.ask < 14000).slice(0, 2)) {
    S.offer(G, l, l.ask);
    const o = S.pickupOptions(G, l).filter(p => !p.blocked).sort((a, b) => a.hours - b.hours)[0];
    if (o) S.buy(G, l, o.id);
  }
  for (let i = 0; i < 60; i++) {
    S.tick(G, 4);
    for (const it of G.incoming.filter(x => x.here)) { S.inspectArrival(G, it); S.acceptArrival(G, it); }
    if (!G.incoming.length) break;
  }
  for (const c of G.stock) {
    if (c.repairing) continue;
    S.inspectCar(G, c.id);
    S.valet(G, c.id);
    S.discloseAll(G, c.id);
  }
});
await tab('vehicles');
await page.locator('[data-car]').first().click();
await page.waitForTimeout(500);
await page.click('[data-ct="service"]');
await page.waitForTimeout(450);
await shot('8-service');

/* ------------------------------------------------ 9. what came with the car */
await page.click('[data-ct="info"]');
await page.waitForTimeout(450);
await page.evaluate(() => {
  const c = [...document.querySelectorAll('#carBody .card')]
    .find(x => x.textContent.includes('Service book') || x.textContent.includes('Test history'));
  if (c) c.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(350);
await shot('9-documents');

/* ----------------------------------------------------- 8. pricing it up */
await page.click('[data-ct="sale"]');
await page.waitForTimeout(450);
await shot('10-pricing');
await page.click('#doList');
await page.waitForTimeout(500);

/* ------------------------------------------------- 9. somebody rings up */
const rang = await page.evaluate(() => {
  const { G, S } = window.__game;
  for (const c of G.stock) if (!c.ask && !c.repairing) S.listCar(G, c.id, S.retail(G, c));
  for (let i = 0; i < 400; i++) {
    S.tick(G, 2);
    const live = G.leads.find(l => !l.done);
    if (live) { window.__game.view.leadId = live.id; window.__game.view.talk = []; return true; }
  }
  return false;
});
if (rang) {
  await tab('phone');
  await page.locator('[data-lead]').first().click();
  await page.waitForTimeout(600);
  await shot('11-deal');
  // A price slider is a slider. A buyer asking how you know it has not been
  // round a tree is the game, so that is the shot worth having.
  if (!(await page.locator('[data-answer]').count())) {
    for (let i = 0; i < 4; i++) {
      await page.click('#dealSay').catch(() => {});
      await page.waitForTimeout(420);
      if (await page.locator('[data-answer]').count()) { await shot('11-deal'); break; }
    }
  }
}

/* -------------------------------------------- 10. skills, and the shelf */
await page.evaluate(() => {
  const { G, S } = window.__game;
  G.cash += 60000;
  for (const id of ['sense', 'sense', 'sense', 'haggle', 'haggle', 'diag', 'photo', 'logi', 'logi', 'talk'])
    S.train(G, id);
  S.checkBadges(G);
});
await tab('skills');
await shot('12-skills');

await tab('profile');
await page.evaluate(() => {
  const el = document.getElementById('profileBody');
  const cards = el.querySelectorAll('.card');
  const shelf = [...cards].find(c => c.textContent.includes('What you have done'));
  if (shelf) shelf.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(450);
await shot('13-badges');

/* ------------------------------------------------- 14. the story begins */
await page.evaluate(() => {
  const { G, render } = window.__game;
  document.getElementById('sheetWrap').hidden = true;
  G.empire.letter = 'crane'; render();
});
await page.waitForTimeout(500);
await page.evaluate(() => { const s = document.getElementById('sheet'); if (s) s.scrollTop = 0; });
await shot('14-letter');
await page.evaluate(() => { window.__game.G.empire.letter = null; document.getElementById('sheetWrap').hidden = true; });

/* ---------------------------------------------- 15. the group, years on */
await page.evaluate(() => {
  const { G, S, view, render } = window.__game;
  const E = G.empire, Em = S.empire;
  E.chapter = 5; E.letter = null;
  E.done = ['yard', 'crane', 'branch', 'three', 'badge'].map(id => ({ id, month: 0, late: 0 }));
  E.crane.started = true; E.crane.cities = ['dunfel', 'lindow']; E.crane.pressure = 0.11;
  G.rep = 84; G.cash = 2.6e7;
  const plan = [['oster', 'super', 'brecken'], ['stram', 'super', 'halvard'], ['verne', 'showroom', 'sunjo'],
    ['vossen', 'showroom', 'daiko'], ['carnow', 'showroom', null], ['marden', 'lot', null], ['holt', 'lot', null]];
  Object.assign(G.skills, { mgmt: Math.max(G.skills.mgmt || 0, 8), logi: Math.max(G.skills.logi || 0, 5), prop: Math.max(G.skills.prop || 0, 2) });
  let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [city, fmt, fr] of plan) {
    Em.refreshManagers(E, rng, 0.35);
    const best = [...E.pool].sort((a, b) => b.stars - a.stars)[0];
    const r = S.openBranch(G, city, fmt, best && best.id);
    if (r.ok && fr) S.signFranchise(G, r.branch.id, fr);
  }
  for (const id of ['buying', 'marketing', 'audit', 'academy']) S.buyHQ(G, id);
  for (const b of E.branches) b.last = S.forecast(G, b).net;
  E.history = [612000, 655000, 701000];
  E.letter = null;
  G.cash = 3.2e6;
  document.getElementById('sheetWrap').hidden = true;
  view.tab = 'business'; view.deep = 'biz'; view.bizTab = 'group'; render();
});
await page.waitForTimeout(500);
await shot('15-group');
await page.evaluate(() => { const { view, render } = window.__game; view.deep = null; render(); });
await page.waitForTimeout(400);
await shot('16-hub');

console.log(problems.length ? 'page errors: ' + problems.slice(0, 3).join(' | ') : 'no page errors');
await browser.close();
