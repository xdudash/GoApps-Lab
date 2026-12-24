/* Headless smoke test: boots the app, plays each mode, captures screenshots.
   Usage:  node tools/smoke.js            (expects a server on :8777) */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = process.env.OUT || path.join(__dirname, '..', '..', 'mockups', 'shots');
const BASE = process.env.BASE || 'http://127.0.0.1:8777/';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: +(process.env.DPR || 2),
    hasTouch: true, isMobile: true
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__flickshot);

  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });

  async function play(modeId, seconds) {
    await page.evaluate(id => {
      const F = window.__flickshot;
      const m = F.byId(id);
      m.__dur = m.duration; m.__cnt = m.count;
      if (m.duration) m.duration = 6000;
      if (m.count) m.count = 8;
      F.prerun(id, false);
      F.beginRun();
    }, modeId);

    await page.waitForFunction(() => window.__flickshot.engine && window.__flickshot.engine.running,
      null, { timeout: 8000 });

    const t0 = Date.now();
    if (modeId === 'track') {
      const first = await page.evaluate(() => {
        const e = window.__flickshot.engine, r = e.cv.getBoundingClientRect(), t = e.targets[0];
        return { x: r.left + t.x, y: r.top + t.y };
      });
      await page.mouse.move(first.x, first.y);
      await page.mouse.down();
    }
    while (Date.now() - t0 < seconds * 1000) {
      if (modeId === 'track') {
        const pos = await page.evaluate(() => {
          const e = window.__flickshot.engine;
          if (!e || !e.running || !e.targets[0]) return null;
          const r = e.cv.getBoundingClientRect(), t = e.targets[0];
          return { x: r.left + t.x, y: r.top + t.y };
        });
        if (!pos) break;
        await page.mouse.move(pos.x, pos.y);
        await page.waitForTimeout(16);
        continue;
      }
      const info = await page.evaluate(() => {
        const e = window.__flickshot.engine;
        if (!e || !e.running) return null;
        const r = e.cv.getBoundingClientRect();
        const t = e.targets.find(t => t.active && t.kind !== 'bad') || null;
        return t ? { x: r.left + t.x, y: r.top + t.y } : { idle: true };
      });
      if (!info) break;
      if (!info.idle) {
        // Human-ish: a little travel time and a little scatter, so the captured
        // numbers resemble a real run rather than a perfect machine.
        const jx = (Math.random() - 0.5) * 34, jy = (Math.random() - 0.5) * 34;
        await page.mouse.move(info.x + jx, info.y + jy);
        await page.mouse.down();
        await page.mouse.up();
      }
      await page.waitForTimeout(150 + Math.random() * 120);
    }
    if (modeId === 'track') await page.mouse.up();
    await page.waitForFunction(() => !window.__flickshot.engine.running, null, { timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    const res = await page.evaluate(() => {
      const r = window.__flickshot.store.lastRun();
      return r ? { mode: r.mode, score: r.score, acc: +(r.accuracy * 100).toFixed(1),
                   metric: +r.metric.toFixed(2) } : null;
    });
    await page.evaluate(id => {
      const m = window.__flickshot.byId(id);
      if (m.__dur) m.duration = m.__dur;
      if (m.__cnt) m.count = m.__cnt;
    }, modeId);
    return res;
  }

  const results = [];
  for (const [id, secs] of [['gridshot', 7], ['flick', 7], ['track', 7], ['switch', 7], ['filter', 7]]) {
    const r = await play(id, secs);
    results.push(r);
    console.log('run:', JSON.stringify(r));
    if (id === 'gridshot') await shot('result');
  }

  await page.evaluate(() => window.__flickshot.go('home'));
  await page.waitForTimeout(500); await shot('home');
  await page.evaluate(() => window.__flickshot.go('modes'));
  await page.waitForTimeout(300); await shot('modes');
  await page.evaluate(() => window.__flickshot.go('stats'));
  await page.waitForTimeout(500); await shot('stats');

  // a live frame mid-run
  await page.evaluate(() => { const F = window.__flickshot; F.prerun('gridshot', false); F.beginRun(); });
  await page.waitForTimeout(3400); await shot('run');
  await page.evaluate(() => window.__flickshot.engine.stop());

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
  if (results.some(r => !r)) process.exit(1);
})();
