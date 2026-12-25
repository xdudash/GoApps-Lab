/* Claim — the test bot, shared by smoke.js and storeshots.js.
   It reads the island through window.__game and steers with pointer swipes
   on the canvas, through the game's own swipe handler. */
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** One step of the bot, run inside the page. It decides where to go from the
 *  tile the block has just entered and, when that means a turn, swipes the
 *  canvas with pointer events: the same down/move/up a finger produces, going
 *  through the game's own swipe handler. Doing both in one call keeps the
 *  swipe well inside the time the block takes to cross a tile. */
function step() {
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const g = window.__game, m = g.match;
  if (!m || m.over) return 'over';
  const p = m.player, cv = document.getElementById('cv');
  const swipe = d => {
    const r = cv.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.6;
    const ev = (type, px, py) => cv.dispatchEvent(new PointerEvent(type, { clientX: px, clientY: py, pointerId: 7, pointerType: 'touch', bubbles: true, isPrimary: true }));
    ev('pointerdown', x, y); ev('pointermove', x + DX[d] * 24, y + DY[d] * 24); ev('pointerup', x + DX[d] * 24, y + DY[d] * 24);
  };
  let B = window.__bb;
  // a fresh, slightly different temperament each round, so a retry is not a replay
  if (!B || B.m !== m) B = window.__bb = { m, brain: { plan: null, mode: 'home', step: 0, idle: 0 }, key: '', prevTr: 0, ai: 0.45 + Math.random() * 0.2 };
  if (!m.started) { swipe(0); return 'start'; }
  const key = `${p.x},${p.y}`;
  if (B.key === key) return 'same';
  B.key = key;
  if (B.prevTr > 0 && p.tr.length === 0) { B.brain.plan = null; B.brain.mode = 'home'; }
  B.prevTr = p.tr.length;
  const fake = Object.assign({}, p, { brain: B.brain, ai: B.ai, player: false, queue: [] });
  m.think(fake);
  if (fake.dir !== p.dir && !p.queue.includes(fake.dir)) { swipe(fake.dir); return 'turn'; }
  return 'straight';
}

async function playRound(page, maxMs = 260000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const r = await page.evaluate(step);
    if (r === 'over') {
      const vis = await page.evaluate(() => !document.getElementById('resultSheet').hidden);
      if (vis) break;
    }
    await sleep(8);
  }
  await sleep(700);
  return page.evaluate(() => { const r = window.__game.match && window.__game.match.result; return r && { won: r.won, why: r.why, pct: +r.pct.toFixed(1), kos: r.kos, stars: r.stars }; });
}

module.exports = { step, playRound, sleep };
