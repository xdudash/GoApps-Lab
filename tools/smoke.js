/* Headless check for every game on the arcade kit: boots it, plays a run with a
   game-specific bot, asserts a scored run was recorded, reports console errors
   and writes a screenshot.
   Usage:  node shared/web/tools/smoke.js [game ...]      (server on :8788) */
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');

const BASE = process.env.BASE || 'http://127.0.0.1:8788/';
const OUT = path.join(__dirname, 'shots');
const ALL = ['trace', 'halve', 'pour', 'trap', 'spot', 'flags', 'weave'];
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const MODE = process.argv.includes('--mode2') ? 1 : 0;
const wanted = args.length ? args : ALL;

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Each bot plays until the game ends. They are deliberately mediocre: the
 *  point is that the mechanic runs and scores, not that it scores well. */
const BOTS = {
  async trace(page) {
    const poly = await page.evaluate(() => {
      const g = window.__game.g; const r = g.cv.getBoundingClientRect();
      return g.custom.poly.map(p => ({ x: r.left + p.x, y: r.top + p.y }));
    });
    await page.mouse.move(poly[0].x, poly[0].y);
    await page.mouse.down();
    for (let i = 0; i < poly.length; i += 3) {
      const j = (Math.random() - 0.5) * 7;
      await page.mouse.move(poly[i].x + j, poly[i].y + j);
      if (i % 30 === 0) await sleep(4);
    }
    const e = poly[poly.length - 1];
    await page.mouse.move(e.x, e.y);
    await page.mouse.up();
  },
  async halve(page) {
    for (let k = 0; k < 10; k++) {
      const box = await page.evaluate(() => {
        const g = window.__game.g; if (!g) return null;
        const r = g.cv.getBoundingClientRect();
        return { cx: r.left + g.w / 2, cy: r.top + g.h / 2, s: Math.min(g.w, g.h) * 0.4 };
      });
      if (!box) break;
      const a = Math.random() * Math.PI;
      const off = (Math.random() - 0.5) * box.s * 0.3;
      const dx = Math.cos(a) * box.s, dy = Math.sin(a) * box.s;
      await page.mouse.move(box.cx - dx + off, box.cy - dy + off);
      await page.mouse.down();
      await page.mouse.move(box.cx + dx + off, box.cy + dy + off, { steps: 6 });
      await page.mouse.up();
      await sleep(950);
    }
  },
  async pour(page) {
    // The hold has to be worked out from the flow curve, not from the target:
    // the rate now follows the target so that every pour takes a couple of
    // seconds, and a fixed millisecond-per-millilitre guess overflowed the big
    // glasses and left the run unfinished.
    for (let k = 0; k < 24; k++) {
      const done = await page.evaluate(() =>
        document.querySelector('[data-screen="result"]').classList.contains('active'));
      if (done) break;
      const hold = await page.evaluate(() => {
        const g = window.__game.g;
        if (!g || !g.started || g.custom.state !== 'ready') return null;
        const p = g.custom.pours[g.custom.pours.length - 1];
        const rate = (f, t) => f.base * (1 - Math.exp(-t / f.tau)) *
                     (1 + f.amp * Math.sin(2 * Math.PI * t / f.period + f.phase));
        let v = p.start || 0, t = 0;
        for (; t < 30000; t += 4) {
          const n = v + rate(p.flow, t) * 4 / 1000;
          if (n + rate(p.flow, t) * p.flow.tail / 2000 >= p.target) break;
          v = n;
        }
        return t;
      });
      if (hold == null) { await sleep(250); continue; }
      await page.mouse.move(200, 500);
      await page.mouse.down();
      await sleep(Math.max(120, hold + (Math.random() - 0.5) * 400));
      await page.mouse.up();
      await sleep(1400);
    }
  },
  async trap(page) {
    for (let k = 0; k < 30; k++) {
      // Singles needs the bird called; Rapid launches on its own.
      const btn = await page.$('#callBtn');
      if (btn) {
        try { await btn.click({ timeout: 1500 }); } catch (e) { /* hidden between birds */ }
      }
      await sleep(500 + Math.random() * 500);
      const aim = await page.evaluate(() => {
        const g = window.__game.g; if (!g || !g.custom.clay) return null;
        const r = g.cv.getBoundingClientRect(); const c = g.custom.clay;
        return { x: r.left + c.x + c.vx * 120, y: r.top + c.y + c.vy * 120 };
      });
      if (aim) { await page.mouse.move(aim.x, aim.y); await page.mouse.down(); await page.mouse.up(); }
      await sleep(900);
      const done = await page.evaluate(() => {
        const g = window.__game.g;
        return !g || !g.started || g.custom.i >= g.custom.total;
      });
      if (done) break;
    }
  },
  async spot(page) {
    for (let k = 0; k < 12; k++) {
      const st = await page.evaluate(() => {
        const g = window.__game.g; if (!g || !g.started) return null;
        const r = g.cv.getBoundingClientRect();
        return { phase: g.custom.phase, locked: g.custom.locked,
                 bx: r.left + g.w / 2, by: r.top + g.h - 70,
                 left: r.left, w: g.w, top: r.top, h: g.h };
      });
      if (!st) break;
      if (st.locked) { await sleep(700); continue; }
      if (st.phase === 'shoot') {
        await page.mouse.move(st.bx, st.by);
        await page.mouse.down();
        const dx = (Math.random() - 0.5) * st.w * 0.22;
        await page.mouse.move(st.bx + dx, st.by - st.h * 0.3, { steps: 5 });
        await page.mouse.up();
      } else {
        const x = st.left + st.w * (0.2 + Math.random() * 0.6);
        await page.mouse.move(x, st.top + st.h * 0.6);
        await page.mouse.down(); await page.mouse.up();
      }
      await sleep(1800);
    }
  },
  async flags(page) {
    // Each wrong answer costs an extra iteration to dismiss the reveal.
    for (let k = 0; k < 70; k++) {
      // A wrong answer shows the correct one; a tap dismisses it, as a player
      // in a hurry would.
      const rev = await page.$('.reveal');
      if (rev) { try { await rev.click({ timeout: 800 }); } catch (e) {} await sleep(120); continue; }
      const opt = await page.$$('[data-i]');
      if (!opt.length) break;
      try { await opt[Math.floor(Math.random() * opt.length)].click({ timeout: 1200 }); }
      catch (e) { break; }
      await sleep(300);
    }
  },
  async weave(page) {
    // Weave is endless by design, so the bot drives well for a while and then
    // steers deliberately into the nearest car. Waiting passively for a crash
    // made this test pass or fail at random: parked in a lane, the player can
    // go a long time untouched, and a test that only sometimes reaches the
    // result screen tells you nothing about the result screen.
    const aim = (towards) => page.evaluate(to => {
      const g = window.__game.g;
      if (!g || !g.started || g.custom.dead) return null;
      const r = g.cv.getBoundingClientRect();
      const carLane = g.custom.carX * 5 - 0.5;
      const ahead = g.custom.cars
        .filter(c => c.y - g.custom.dist > -2)
        .sort((a, b) => (a.y - g.custom.dist) - (b.y - g.custom.dist))[0];
      let target;
      if (to === 'crash') {
        target = ahead ? ahead.lane + ahead.off : carLane;
      } else {
        const free = [0, 1, 2, 3, 4].filter(l =>
          !g.custom.cars.some(c => Math.abs(c.lane + c.off - l) < 0.8 &&
                                   c.y - g.custom.dist > -4 && c.y - g.custom.dist < 34));
        free.sort((a, b) => Math.abs(a - carLane) - Math.abs(b - carLane));
        target = free.length ? free[0] : carLane;
      }
      return { x: r.left + (target + 0.5) / 5 * g.w, y: r.top + g.h - 110 };
    }, towards);

    for (let k = 0; k < 420; k++) {
      const st = await aim(k > 200 ? 'crash' : 'avoid');
      if (!st) break;
      await page.mouse.move(st.x, st.y);
      await sleep(26);
    }
    await page.waitForFunction(
      () => !window.__game.g || window.__game.g.custom.dead || !window.__game.g.started,
      null, { timeout: 20000 }).catch(() => {});
  }
};

if (require.main !== module) { module.exports = { BOTS }; } else (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const results = [];
  for (const game of wanted) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
      hasTouch: true, isMobile: true
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.goto(`${BASE}${game}/web/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 10000 });
    // Two shapes of entry: a chip row on the home screen, or a mode screen
    // behind the play button (Flags).
    const chips = await page.$$('[data-mode]');
    if (chips.length) {
      if (MODE > 0 && chips[MODE]) await chips[MODE].click();
      await page.click('#play');
    } else {
      await page.click('#play');
      const cards = await page.waitForSelector('[data-m]', { timeout: 4000 }).catch(() => null);
      if (cards) {
        const all = await page.$$('[data-m]');
        await all[Math.min(MODE, all.length - 1)].click();
        // Flags asks for a region before starting; Trace starts on the card.
        const start = await page.waitForSelector('#start', { timeout: 2500 }).catch(() => null);
        if (start) await start.click();
      }
    }
    // First run shows the onboarding card; dismiss it the way a player would.
    const got = await page.waitForSelector('.ad-layer button', { timeout: 3000 }).catch(() => null);
    if (got) await got.click();
    await page.waitForFunction(() => window.__game.g && window.__game.g.started,
      null, { timeout: 12000 });
    await page.screenshot({ path: path.join(OUT, game + '-run.png') });

    await BOTS[game](page);

    // A game that offers a rewarded continue blocks on that choice; the bot
    // declines it, which is also how the decline path gets exercised.
    // The offer appears a frame after the run ends, so wait for it rather than
    // sampling once.
    const endBtn = await page.waitForSelector('#endBtn', { timeout: 3000 }).catch(() => null);
    if (endBtn) { try { await endBtn.click({ timeout: 2000 }); } catch (e) {} }

    await page.waitForFunction(() => {
      const el = document.querySelector('[data-screen="result"]');
      return el && el.classList.contains('active');
    }, null, { timeout: 45000 }).catch(() => {});

    const run = await page.evaluate(() => {
      const r = window.__game.Store.last();
      return r ? { score: r.score, metric: +(+r.metric).toFixed(2) } : null;
    });
    await page.screenshot({ path: path.join(OUT, game + '-result.png') });
    results.push({ game, run, errors });
    console.log(`${(game + (MODE ? ':b' : ':a')).padEnd(10)} ${run ? `score ${String(run.score).padStart(4)}  metric ${run.metric}` : 'NO RUN RECORDED'}` +
                (errors.length ? `  ERRORS: ${errors.slice(0, 2).join(' | ')}` : ''));
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter(r => !r.run || r.errors.length);
  console.log(bad.length ? `\nFAILED: ${bad.map(b => b.game).join(', ')}` : '\nall seven produced a scored run, no console errors');
  process.exit(bad.length ? 1 : 0);
})();
