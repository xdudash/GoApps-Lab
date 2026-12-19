/* Generates App Store screenshots by playing the real game.
   Usage: node forecourt/store/screenshots/capture.js   (server on :8788)
   Output: raw-*.png at 1320x2868, the 6.9" iPhone size Apple asks for.

   Nothing here is mocked up. The script buys cars at the auction, inspects
   them, repairs what pays for itself, prices them and takes an enquiry — so
   every figure in every shot is one the game worked out for itself. */
// The project is ES modules (see ../../package.json), so this is too. Playwright
// is loaded through createRequire rather than a bare import, because that honours
// NODE_PATH and a plain `npm i playwright` alike — the script should run wherever
// Playwright happens to be installed, not only where this was written.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || 'http://127.0.0.1:8788/forecourt/web/';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 440, height: 956 }, deviceScaleFactor: 3,
    hasTouch: true, isMobile: true
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  if (await page.locator('#intro:not([hidden])').count()) await page.click('#introSkip');
  await page.waitForTimeout(300);
  // A toast left over from the last action would sit across the shot, so each
  // one is dismissed before the shutter.
  const shot = async n => {
    await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; });
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(OUT, `raw-${n}.png`) });
  };

  // --- play a fortnight so the lot, the books and the news have something in them
  await page.evaluate(async () => {
    const { G, S } = window.__game;
    const rng = Math.random;
    S.setFinance(G, true);
    for (let day = 0; day < 15; day++) {
      // buy while there is room, under trade money
      for (let i = 0; i < G.auction.length && S.spareSlots(G) > 0 && G.cash > 2500; i++) {
        const A = S.openLot(G, i);
        if (!A) continue;
        const cap = S.estimate(G, A.lot.car, 'trade').mid * 0.74;
        let guard = 0;
        while (!A.closed && guard++ < 60) {
          if (A.lastBidder !== 'you' && A.price + A.step <= cap) S.auctionBid(A);
          else if (A.lastBidder !== 'you') break;
          S.auctionTick(A, rng);
        }
        const res = S.auctionSettle(G, A);
        if (res.won) G.stock[G.stock.length - 1].reconSpent = 0;
      }
      // get them ready and price them
      for (const car of G.stock) {
        if (car.repairing) continue;
        if (!car.inspected && G.cash > 600) {
          const r = S.inspectCar(G, car.id);
          if (r && r.ok) car.reconSpent = (car.reconSpent || 0) + S.INSPECTION_FEE;
        }
        const worth = S.retail(G, car);
        const pays = car.knownFaults.filter(id => {
          const { FAULT_BY_ID } = window.__fcData;
          return worth * FAULT_BY_ID[id].hit > window.__fcVal.repairCost(car, id) * 1.15;
        });
        if (pays.length && G.stock.filter(c => c.repairing).length < G.bays) {
          const r = S.startRepair(G, car.id, pays);
          if (r.ok) { car.reconSpent = (car.reconSpent || 0) + r.bill; car.repairing.total = r.days; }
        }
        if (!car.valeted && G.cash > 800) {
          const r = S.valetCar(G, car.id);
          if (r.ok) car.reconSpent = (car.reconSpent || 0) + r.fee;
        }
        if (!car.repairing) { S.discloseAll(G, car.id); S.listCar(G, car.id, worth * 1.03); }
      }
      // sell to whoever rings
      for (const lead of S.endDay(G)) {
        const car = G.stock.find(c => c.id === lead.carId);
        if (!car) continue;
        // take their car in at nine tenths of what you think it is worth
        if (lead.px) S.offerPx(G, lead, Math.round(S.estimate(G, lead.px.car, 'trade').mid * 0.90));
        let price = car.ask;
        for (let r = 0; r < 5 && !lead.done; r++) {
          const out = S.counter(G, lead, price);
          if (out.outcome === 'sold' || out.outcome === 'walked') break;
          if (out.outcome === 'found') { price = Math.min(price, out.ceiling); continue; }
          const cost = car.bought.price + (car.reconSpent || 0);
          const offer = out.offer || out.price;
          if (offer && offer >= cost * 1.1) { S.counter(G, lead, offer); break; }
          price = Math.max(offer || price * 0.97, price * 0.97);
        }
      }
      S.startDay(G);
      S.checkMilestone(G);
      S.checkBadges(G);
    }
    window.__game.go('lot');
  });
  await page.waitForTimeout(900);
  await shot('1-lot');

  await page.evaluate(() => window.__game.go('buy'));
  await page.waitForTimeout(800);
  await shot('2-buy');

  await page.evaluate(() => window.__game.go('market'));
  await page.waitForTimeout(500);
  await shot('6-market');

  await page.evaluate(() => window.__game.go('office'));
  await page.waitForTimeout(600);
  await shot('7-office');

  // --- what you are good at, and what you have done
  await page.evaluate(() => {
    const el = document.getElementById('skillCard');
    if (el) el.scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(500);
  await shot('8-skills');

  await page.evaluate(() => {
    const el = document.getElementById('badgeCard');
    if (el) el.scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(500);
  await shot('9-badges');

  // --- a live auction, caught mid-bid
  await page.evaluate(() => window.__game.go('buy'));
  await page.waitForTimeout(400);
  if (await page.locator('[data-lot]').count()) {
    await page.locator('[data-lot]').first().click();
    await page.waitForTimeout(1800);
    await page.click('#auBid').catch(() => {});
    await page.waitForTimeout(500);
    await shot('3-auction');
    await page.evaluate(() => { const v = window.__game.view; if (v.auction) v.auction.lastBidder = 'out'; });
    await page.click('#auOut').catch(() => {});
    await page.waitForTimeout(700);
  }

  // --- a car with something wrong with it
  await page.evaluate(() => {
    const { G } = window.__game;
    const car = G.stock.find(c => c.knownFaults.length) || G.stock[0];
    window.__game.view.carId = car.id;
    window.__game.go('car');
  });
  await page.waitForTimeout(800);
  await shot('4-car');

  // --- an enquiry, with the buyer in the middle of haggling
  // Prefer somebody trading their own car in: that shot shows both halves of a
  // deal at once. Fall back to a plain haggle if none turns up.
  await page.evaluate(() => {
    const { G, S } = window.__game;
    let lead = null, guard = 0;
    while (!lead && guard++ < 200) {
      // keep buying, or the pitch empties and nobody rings at all
      for (let i = 0; i < G.auction.length && S.spareSlots(G) > 1 && G.cash > 4000; i++) {
        const A = S.openLot(G, i);
        if (!A) continue;
        const cap = S.estimate(G, A.lot.car, 'trade').mid * 0.76;
        let g2 = 0;
        while (!A.closed && g2++ < 60) {
          if (A.lastBidder !== 'you' && A.price + A.step <= cap) S.auctionBid(A);
          else if (A.lastBidder !== 'you') break;
          S.auctionTick(A, Math.random);
        }
        S.auctionSettle(G, A);
      }
      G.stock.forEach(c => {
        if (c.repairing) return;
        if (!c.inspected && G.cash > 600) S.inspectCar(G, c.id);
        S.discloseAll(G, c.id);
        S.listCar(G, c.id, S.retail(G, c) * 1.03);
      });
      const leads = S.endDay(G);
      lead = leads.find(l => l.px) || (guard > 150 ? leads[0] : null);
      if (!lead) { S.startDay(G); S.checkBadges(G); }
    }
    if (lead) {
      window.__game.view.leadId = lead.id;
      window.__game.view.talk = [];
      window.__game.go('deal');
    }
  });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const r = document.getElementById('dealRange');
    if (r) { r.value = Math.round(+r.value * 0.985); r.dispatchEvent(new Event('input')); }
  });
  const hasPx = await page.locator('#pxOffer').count();
  if (hasPx) { await page.click('#pxOffer').catch(() => {}); await page.waitForTimeout(600); }
  else { await page.click('#dealSay').catch(() => {}); await page.waitForTimeout(700); }
  await shot('5-deal');

  console.log(errors.length ? 'ERRORS: ' + [...new Set(errors)].join(' | ') : 'no console errors');
  console.log('raw screenshots written to', OUT);
  await browser.close();
})();
