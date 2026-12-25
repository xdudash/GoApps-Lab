/* Spiral — the test bot, shared by smoke.js and storeshots.js. It reads the
   next ring through window.__game and turns the tower with pointer drags on
   the touch layer, through the game's own drag handler. */
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** One step, inside the page: aim the closest gap of the ring below, but never
 *  sweep the tower while the ball is about to touch that ring. */
function step() {
  const t = window.__game.tower;
  if (!t || t.over) return 'over';
  const r = t.nextRing();
  if (!r) return 'none';
  const i = t.rings.indexOf(r), dist = (i + 1) - t.y;
  const target = t.aimFor(r), TAU = Math.PI * 2;
  const d = ((target - t.theta + Math.PI) % TAU + TAU) % TAU - Math.PI;
  if (Math.abs(d) < 0.04) return 'aligned';
  if (t.vy > 0 && dist < 0.5) return "hold";
  const el = document.getElementById('touch'), b = el.getBoundingClientRect();
  const dx = Math.max(-28, Math.min(28, -d / t.sens));
  const ev = (type, x) => el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: b.top + b.height * 0.6, pointerId: 3, pointerType: 'touch', bubbles: true, isPrimary: true }));
  const x0 = b.left + b.width / 2;
  ev('pointerdown', x0); ev('pointermove', x0 + dx); ev('pointerup', x0 + dx);
  return 'turn';
}

async function playTower(page, maxMs = 120000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const s = await page.evaluate(step);
    if (s === 'over' && await page.evaluate(() => !document.getElementById('resultModal').hidden)) break;
    await sleep(6);
  }
  await sleep(600);
  return page.evaluate(() => { const t = window.__game.tower, r = t && t.result; return r && { won: r.won, score: r.score, pct: r.pct, stars: r.stars, smashes: r.smashes, combo: r.bestCombo }; });
}

module.exports = { step, playTower, sleep };
