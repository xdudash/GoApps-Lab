// Glaze — app shell: screens, progression, shop, daily board, stats.
import { level, daily as dailyBoard, HAND_COUNT, WALL } from './levels.js';
import { createPlay } from './board.js';
import { SKINS, skinById, ROOMS, ROOM_SIZE, roomOf, roomIndex, tileColor, mosaicFor } from './skins.js';
import { Store } from './store.js';
import { dailySeed, dayKey } from './rng.js';
import { ADS_ENABLED } from './ads.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const HINT_COST = 20;
const START_COINS = 60;

/** Three stars at par (the solver's shortest route), two within a margin. */
export function starsFor(moves, par) {
  if (moves <= par) return 3;
  if (moves <= par + Math.max(2, Math.ceil(par * 0.3))) return 2;
  return 1;
}

let screen = 'home';
let play = null;            // the board in play
let current = null;         // { n, daily, key }
let raf = null, lastTs = 0;
let demo = null, demoNext = 0, demoStep = 0, demoBoardN = 3;
const BUZZ = p => { if (Store.settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } };

if (!Store.s.welcomed) { Store.s.welcomed = true; Store.addCoins(START_COINS); }
Snd.setEnabled(Store.settings.sound !== false);

/* --------------------------------------------------------------- routing */
function go(name) {
  screen = name;
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  $('tabbar').classList.toggle('hidden', name === 'play' || name === 'settings');
  qsa('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  if (name === 'home') renderHome();
  if (name === 'map') renderMap();
  if (name === 'shop') renderShop();
  if (name === 'stats') renderStats();
  if (name !== 'play' && play && !play.won && current) {
    Store.addTime(Math.round(performance.now() - play.startedAt));
    play = null;
  }
  ensureLoop();
}

function coinsEverywhere() {
  for (const id of ['homeCoins', 'shopCoins', 'playCoins']) $(id).querySelector('span').textContent = Store.coins;
}

/* ------------------------------------------------------------------ home */
function renderHome() {
  coinsEverywhere();
  const n = Store.unlocked;
  $('playLabel').textContent = `Level ${n}`;
  $('playRoom').textContent = roomOf(n).name;
  $('hsStars').textContent = Store.totalStars();
  $('hsPerfect').textContent = Store.perfectCount();
  $('hsStreak').textContent = Store.dayStreak();
  const d = dailySeed(), res = Store.dailyResult(d.key);
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  $('dailyTitle').textContent = res ? `Fired in ${res.moves} moves` : `Today's board · ${date}`;
  const ds = Store.dailyStreak();
  $('dailySub').textContent = res ? `${'★'.repeat(res.stars)}${'☆'.repeat(3 - res.stars)} · par ${res.par} · streak ${ds}`
                                  : (ds ? `Keep your ${ds}-day streak` : 'Same board for every player today');
  const m = mosaicFor(d.seed % 997);
  $('dailyTile').innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="background:${m.pal[(i * 2 + (i >> 1)) % m.pal.length]}"></i>`).join('');
}

/* demo board on the home screen: the real engine solving a real board */
function demoTick(ts, dt) {
  const cv = $('homeArt');
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) {
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    if (demo) demo.layout(r.width, r.height, dpr);
  }
  if (!demo || (demo.won && ts > demoNext)) {
    const b = level(demoBoardN);
    demoBoardN = demoBoardN >= 7 ? 3 : demoBoardN + 1;
    demo = createPlay(b, { skin: skinById(Store.skin), room: roomOf(1), haptics: false, quiet: true,
      onWin: () => { demoNext = performance.now() + 1700; } });
    demo.layout(r.width, r.height, Math.min(window.devicePixelRatio || 1, 2.5));
    demoStep = 0; demoNext = ts + 900;
  }
  if (!demo.won && !demo.sliding && ts > demoNext) {
    demo.swipe(demo.board.solution[demoStep++]);
    demoNext = ts + 520;
  }
  demo.update(dt, ts);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, r.width, r.height);
  demo.draw(c);
}

/* ------------------------------------------------------------------- map */
function renderMap() {
  $('mapStars').querySelector('span').textContent = Store.totalStars();
  const top = Store.unlocked;
  const rooms = Math.max(1, roomIndex(top) + 1 + (top % ROOM_SIZE > 14 ? 1 : 0));
  let html = '';
  for (let r = 0; r < rooms; r++) {
    const room = ROOMS[r % ROOMS.length];
    const first = r * ROOM_SIZE + 1;
    let stars = 0;
    for (let n = first; n < first + ROOM_SIZE; n++) stars += (Store.levelInfo(n) || { stars: 0 }).stars;
    html += `<div class="room"><div class="room-h"><b>${room.name}</b><span>${stars} / ${ROOM_SIZE * 3} ★</span></div><div class="nodes">`;
    for (let n = first; n < first + ROOM_SIZE; n++) {
      const info = Store.levelInfo(n);
      const locked = n > top;
      const st = info ? info.stars : 0;
      html += `<button class="node${locked ? ' locked' : ''}${n === top ? ' current' : ''}" data-n="${n}" style="background:${room.wall}" ${locked ? 'disabled' : ''}>
        ${n}${locked ? '' : `<span class="st">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}"></i>`).join('')}</span>`}</button>`;
    }
    html += '</div></div>';
  }
  html += `<div class="map-more">New rooms open as you fire boards. There is no last level.</div>`;
  $('mapList').innerHTML = html;
  qsa('#mapList .node:not(.locked)').forEach(b => b.onclick = () => { Snd.tap(); startLevel(+b.dataset.n); });
  const cur = $('mapList').querySelector('.node.current');
  if (cur) requestAnimationFrame(() => cur.scrollIntoView({ block: 'center' }));
}

/* ------------------------------------------------------------------ shop */
function swatch(cv, skin) {
  const r = cv.getBoundingClientRect();
  const w = r.width || 150, h = r.height || 115, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#E4D2BD'; c.fillRect(0, 0, w, h);
  const T = w / 5;
  for (let y = 0; y < Math.ceil(h / T); y++) for (let x = 0; x < 5; x++) {
    const col = tileColor(skin, x, y, 5, 4, x + y * 5);
    const px = x * T + T * 0.08, py = y * T + T * 0.08, s = T * 0.84;
    const glazed = (x + y) % 4 !== 3;
    c.fillStyle = glazed ? col.edge : '#D6C2AC'; c.beginPath(); c.roundRect ? c.roundRect(px, py, s, s, 6) : c.rect(px, py, s, s); c.fill();
    c.fillStyle = glazed ? col.top : '#EEDFCC'; c.beginPath(); c.roundRect ? c.roundRect(px, py, s, s - 3, 6) : c.rect(px, py, s, s - 3); c.fill();
    if (glazed) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(px + s * 0.15, py + s * 0.12, s * 0.4, s * 0.12); }
  }
  const R = T * 0.55, bx = w * 0.62, by = h * 0.55;
  c.fillStyle = 'rgba(40,15,40,.3)'; c.beginPath(); c.ellipse(bx, by + R * 0.8, R, R * 0.35, 0, 0, 7); c.fill();
  const g = c.createRadialGradient(bx - R * 0.35, by - R * 0.4, R * 0.1, bx, by, R);
  g.addColorStop(0, skin.bead); g.addColorStop(0.55, skin.base); g.addColorStop(1, skin.deep);
  c.fillStyle = g; c.beginPath(); c.arc(bx, by, R, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(bx - R * 0.34, by - R * 0.42, R * 0.26, R * 0.16, -0.6, 0, 7); c.fill();
}

function renderShop() {
  coinsEverywhere();
  $('shopGrid').innerHTML = SKINS.map(s => {
    const owned = Store.owns(s.id), worn = Store.skin === s.id;
    const p = worn ? '<div class="p worn">Wearing</div>' : owned ? '<div class="p owned">Owned · tap to wear</div>'
      : `<div class="p${Store.coins < s.price ? ' short' : ''}"><i class="coin"></i>${s.price}</div>`;
    return `<button class="glaze${worn ? ' worn' : ''}" data-id="${s.id}"><canvas></canvas><div class="n">${s.name}</div><div class="d">${s.note}</div>${p}</button>`;
  }).join('');
  qsa('#shopGrid .glaze').forEach(el => {
    swatch(el.querySelector('canvas'), skinById(el.dataset.id));
    el.onclick = () => {
      const s = skinById(el.dataset.id);
      if (Store.owns(s.id)) { Store.wear(s.id); Snd.tap(); demo = null; renderShop(); return; }
      if (Store.coins < s.price) { Snd.nope(); BUZZ(20); toastIn($('shopGrid'), `${s.price - Store.coins} more coins needed`); return; }
      confirmSheet(`${s.name} glaze`, `Spend ${s.price} coins on ${s.name}?`, 'Buy', () => {
        if (Store.buy(s.id, s.price)) { Snd.buy(); BUZZ([10, 30, 10]); demo = null; renderShop(); }
      });
    };
  });
}

/* ----------------------------------------------------------------- stats */
function renderStats() {
  const s = Store.s, t = s.totals;
  $('stBoards').textContent = t.boards;
  $('stTiles').textContent = t.tiles.toLocaleString('en-US');
  const rows = [
    ['Levels cleared', Store.clearedCount()],
    ['Stars', `${Store.totalStars()} / ${Store.clearedCount() * 3}`],
    ['Boards at par', Store.perfectCount()],
    ['Highest level open', Store.unlocked],
    ['Moves made', t.moves.toLocaleString('en-US')],
    ['Hints used', t.hints],
    ['Daily boards fired', Store.dailyCount()],
    ['Daily streak', Store.dailyStreak()],
    ['Days played in a row', Store.dayStreak()],
    ['Time in the studio', t.ms > 3600000 ? `${(t.ms / 3600000).toFixed(1)} h` : `${Math.max(0, Math.round(t.ms / 60000))} min`],
    ['Glazes owned', `${s.owned.length} / ${SKINS.length}`]
  ];
  $('stRows').innerHTML = rows.map(([k, v]) => `<div class="srow"><span>${k}</span><span>${v}</span></div>`).join('');
  chart($('stChart'), s.history.slice(-20));
}

function chart(cv, hist) {
  const w = cv.clientWidth || 300, h = 120, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  if (!hist.length) {
    c.fillStyle = '#BFA9C4'; c.font = '700 13px ui-rounded, system-ui'; c.textAlign = 'center';
    c.fillText('Fire a board to start your record', w / 2, h / 2);
    $('stChartNote').textContent = '';
    return;
  }
  // one bar per board: its height is the moves taken, the notch is par
  const max = Math.max(...hist.map(x => Math.max(x.moves, x.par)), 4);
  const bw = w / 20;
  hist.forEach((x, i) => {
    const bh = 6 + (x.moves / max) * (h - 18);
    const ph = 6 + (x.par / max) * (h - 18);
    const col = x.stars === 3 ? '#9FD3B9' : x.stars === 2 ? '#FFD27A' : '#FFB38A';
    const px = i * bw + bw * 0.16, bwid = bw * 0.68;
    c.fillStyle = col;
    c.beginPath(); c.roundRect ? c.roundRect(px, h - 2 - bh, bwid, bh, 4) : c.rect(px, h - 2 - bh, bwid, bh); c.fill();
    c.fillStyle = 'rgba(42,29,51,.75)';
    c.fillRect(px - 1, h - 2 - ph - 1.5, bwid + 2, 3);
  });
  const atPar = hist.filter(x => x.moves <= x.par).length;
  $('stChartNote').textContent = `${atPar} of the last ${hist.length} at par. Bars are moves, the notch is par.`;
}

/* ------------------------------------------------------------------ play */
function startLevel(n) {
  current = { n, daily: false };
  begin(level(n));
}
function startDaily() {
  const d = dailySeed();
  current = { n: 0, daily: true, key: d.key };
  begin(dailyBoard(d.seed));
}

function begin(board) {
  Snd.unlock();
  $('done').hidden = true;
  const room = current.daily ? ROOMS[2] : roomOf(current.n);
  play = createPlay(board, {
    skin: skinById(Store.skin), room, haptics: Store.settings.haptics !== false,
    onWin: won, onMove: hud
  });
  play.startedAt = performance.now();
  $('ptRoom').textContent = current.daily ? `Daily · ${dayKey()}` : room.name;
  $('ptLevel').textContent = current.daily ? 'Daily board' : `Level ${current.n}`;
  $('pmPar').textContent = `moves · par ${board.par}`;
  go('play');
  sizeStage();
  hud();
  // the first board teaches itself: the hand shows each move, no text needed
  tutorial = !current.daily && current.n <= 2 && !Store.levelInfo(current.n);
  lastNudge = performance.now();
}

let tutorial = false, lastNudge = 0;

function hud() {
  if (!play) return;
  $('pmMoves').textContent = play.moves;
  const st = starsFor(Math.max(play.moves, 0), play.board.par);
  // stars still reachable: compare the moves so far against the thresholds
  qsa('#pmStars i').forEach((el, i) => el.classList.toggle('off', i >= st));
  $('pmFill').style.width = (play.progress() * 100).toFixed(1) + '%';
  $('undoBtn').disabled = !play.history.length || play.won;
  $('hintLabel').textContent = Store.coins >= HINT_COST ? `Hint · ${HINT_COST}` : `Hint · ${HINT_COST}`;
  $('hintBtn').disabled = play.won;
  coinsEverywhere();
}

function sizeStage() {
  const cv = $('cv');
  const r = cv.getBoundingClientRect();
  if (!r.width || !play) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  play.layout(r.width, r.height, dpr);
}
new ResizeObserver(sizeStage).observe($('stage'));

function won(p) {
  if (p !== play) return;
  const ms = Math.round(performance.now() - p.startedAt);
  const stars = starsFor(p.moves, p.board.par);
  let coins = 0, note = '';
  if (current.daily) {
    const first = Store.setDaily(current.key, p.moves, p.board.par, stars, p.floorTotal, ms);
    coins = first ? 30 + stars * 10 : 0;
    note = first ? `Daily streak ${Store.dailyStreak()}` : 'Already fired today — best kept';
  } else {
    const r = Store.clear(current.n, p.moves, p.board.par, stars, p.floorTotal, ms);
    if (r.first) coins = 10 + stars * 5;
    else if (stars > r.prevStars) coins = (stars - r.prevStars) * 5;
    else coins = 2;
    note = stars === 3 ? 'At par — the shortest route there is'
         : `Par is ${p.board.par}. ${p.moves - p.board.par} move${p.moves - p.board.par === 1 ? '' : 's'} over`;
  }
  if (coins) Store.addCoins(coins);
  Snd.fired(stars);
  $('doneK').textContent = current.daily ? `DAILY · ${current.key}` : `LEVEL ${current.n}`;
  $('doneT').textContent = stars === 3 ? 'Perfect firing' : stars === 2 ? 'Fired!' : 'Fired';
  $('doneM').textContent = `${p.mosaic.name} mosaic`;
  $('doneMoves').textContent = p.moves;
  $('donePar').textContent = p.board.par;
  $('doneCoins').textContent = '+0';
  $('doneNote').textContent = note;
  $('nextBtn').textContent = current.daily ? 'Back to studio' : 'Next board';
  $('shareBtn').hidden = !current.daily;
  const starEls = qsa('#doneStars i');
  starEls.forEach(el => el.classList.remove('on'));
  $('done').hidden = false;
  // lift the finished mosaic into the space above the card
  const sec = document.querySelector('[data-screen="play"]').getBoundingClientRect();
  const stg = $('stage').getBoundingClientRect();
  p.fit = { h: Math.max(140, sec.bottom - $('done').offsetHeight - stg.top - 4), t0: performance.now() };
  starEls.forEach((el, i) => { if (i < stars) setTimeout(() => { el.classList.add('on'); Snd.star(i); BUZZ(10); }, 380 + i * 260); });
  // count the coins up
  const t0 = performance.now() + 500;
  const step = ts => {
    const u = Math.min(1, Math.max(0, (ts - t0) / 600));
    $('doneCoins').textContent = '+' + Math.round(coins * u);
    if (u < 1) requestAnimationFrame(step);
    else { coinsEverywhere(); if (coins) $('playCoins').classList.add('pop'); setTimeout(() => $('playCoins').classList.remove('pop'), 400); }
  };
  requestAnimationFrame(step);
  hud();
  // build the next board while the card is on screen and nothing is moving
  if (!current.daily) setTimeout(() => level(current.n + 1), 1500);
}

function toast(text, ms = 1600) {
  const el = $('toast'); el.textContent = text; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), ms);
}
function toastIn(host, text) {
  let el = host.parentElement.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.style.position = 'fixed'; el.style.top = 'calc(70px + env(safe-area-inset-top))'; host.parentElement.appendChild(el); }
  el.textContent = text; el.classList.add('show');
  clearTimeout(el.t); el.t = setTimeout(() => el.classList.remove('show'), 1600);
}

function confirmSheet(title, body, yes, onYes, danger = false) {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="sheet-box"><h3>${title}</h3><p>${body}</p>
    <button class="btn primary" data-y>${yes}</button><button class="btn ghost" data-n>Cancel</button></div>`;
  document.body.appendChild(el);
  el.querySelector('[data-y]').onclick = () => { el.remove(); onYes(); };
  el.querySelector('[data-n]').onclick = () => el.remove();
  el.onclick = e => { if (e.target === el) el.remove(); };
}

/* ------------------------------------------------------------------ loop */
function ensureLoop() { if (!raf) { lastTs = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(ts) {
  const dt = Math.min(50, ts - lastTs); lastTs = ts;
  if (screen === 'home') demoTick(ts, dt);
  else if (screen === 'play' && play) {
    // tutorial hand on the first boards, and a nudge whenever a new player stalls
    if (!play.won && !play.sliding && !play.hint) {
      const idle = ts - Math.max(play.lastInput || 0, lastNudge);
      const early = !current.daily && current.n <= 5;
      if ((tutorial && idle > 450) || (early && idle > 9000)) {
        const d = play.nextMove();
        if (d != null) play.showHint(d);   // null or undefined: no nudge
        lastNudge = ts;
      }
    }
    play.update(dt, ts);
    const cv = $('cv'), c = cv.getContext('2d');
    const dpr = cv.width / (cv.getBoundingClientRect().width || 1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, play.w, play.h);
    play.draw(c);
    if (play.sliding || play.won) $('pmFill').style.width = (play.progress() * 100).toFixed(1) + '%';
  } else { raf = null; return; }
  raf = requestAnimationFrame(frame);
}

/* ----------------------------------------------------------------- input */
const cv = $('cv');
let swipe = null;
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  Snd.unlock();
  swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
}, { passive: false });
cv.addEventListener('pointermove', e => {
  if (!swipe || e.pointerId !== swipe.id || !play) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (Math.hypot(dx, dy) < 14) return;
  const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  // fire on the move, not on release; keep tracking so one drag can turn a corner
  doSwipe(d);
  swipe.x = e.clientX; swipe.y = e.clientY;
}, { passive: false });
const endSwipe = () => { swipe = null; };
window.addEventListener('pointerup', endSwipe);
window.addEventListener('pointercancel', endSwipe);
window.addEventListener('keydown', e => {
  const k = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 }[e.key];
  if (k != null && screen === 'play') { e.preventDefault(); doSwipe(k); }
  if ((e.key === 'z' || e.key === 'u') && screen === 'play' && play) { play.undo(); hud(); }
});
let lastSwipeAt = 0;
function doSwipe(d) {
  if (!play || play.won) return;
  const now = performance.now();
  if (now - lastSwipeAt < 70 && play.sliding) return;   // one flick is one move
  lastSwipeAt = now;
  play.swipe(d);
  hud();
}

/* ---------------------------------------------------------------- wiring */
qsa('#tabbar button, [data-go]').forEach(b => b.onclick = () => { Snd.tap(); go(b.dataset.go); });
$('gear').onclick = () => { Snd.tap(); go('settings'); };
$('playBtn').onclick = () => { Snd.unlock(); Snd.tap(); startLevel(Store.unlocked); };
$('dailyBtn').onclick = () => { Snd.unlock(); Snd.tap(); startDaily(); };
$('playBack').onclick = () => { Snd.tap(); go(current && current.daily ? 'home' : 'map'); };
$('undoBtn').onclick = () => { if (play && play.undo()) hud(); };
$('restartBtn').onclick = () => {
  if (!play || play.sliding) return;
  Snd.undo();
  begin(play.board);
};
$('hintBtn').onclick = () => {
  if (!play || play.won || play.sliding) return;
  const d = play.nextMove();
  if (d === undefined) { toast('Too many routes from here — undo a move first'); Snd.nope(); return; }
  if (d == null) {
    toast('No way out from here — undo or restart');
    $('undoBtn').classList.add('flash'); setTimeout(() => $('undoBtn').classList.remove('flash'), 1500);
    Snd.nope(); return;
  }
  if (!Store.spend(HINT_COST)) { toast(`Hints cost ${HINT_COST} coins`); Snd.nope(); return; }
  Store.usedHint();
  play.showHint(d);
  Snd.coin(); hud();
};
$('nextBtn').onclick = () => {
  Snd.tap();
  if (current.daily) { go('home'); return; }
  startLevel(current.n + 1);
};
$('replayBtn').onclick = () => { Snd.tap(); if (current.daily) startDaily(); else startLevel(current.n); };
$('doneMap').onclick = () => { Snd.tap(); go('map'); };
$('shareBtn').onclick = () => {
  const r = Store.dailyResult(current.key);
  if (!r) return;
  const t = `Glaze daily ${current.key}: fired in ${r.moves} moves (par ${r.par}) ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}`;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Copied'), () => {});
};

$('setSound').checked = Store.settings.sound !== false;
$('setHaptics').checked = Store.settings.haptics !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => Store.setSetting('haptics', e.target.checked);
$('resetBtn').onclick = () => confirmSheet('Delete all data?',
  'Every level, star, coin, glaze and statistic on this device is erased. This cannot be undone.', 'Delete everything', () => {
    Store.reset();
    Store.s.welcomed = true; Store.addCoins(START_COINS);
    $('setSound').checked = true; $('setHaptics').checked = true; Snd.setEnabled(true);
    demo = null; go('home');
  });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && play && !play.won && screen === 'play') Store.addTime(Math.round(performance.now() - play.startedAt)), play.startedAt = performance.now();
});

go('home');
// warm the player's current board so pressing Play is instant
setTimeout(() => level(Store.unlocked), 400);

window.__game = {
  get state() { return Store.s; }, Store, go, startLevel, startDaily, starsFor, level,
  get play() { return play; }, get current() { return current; }, get screen() { return screen; },
  swipe: d => doSwipe(d), ADS_ENABLED
};
