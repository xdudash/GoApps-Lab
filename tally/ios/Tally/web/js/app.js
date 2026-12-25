// Tally — app shell: screens, modes, results, shop, stats.
import { level as levelTrack, dailyTrack, starsFor, START_LEN } from './track.js';
import { createRun } from './run.js';
import { SKINS, skinById, skinColor } from './skins.js';
import { Store } from './store.js';
import { dailySeed, dayKey, hash } from './rng.js';
import { ADS_ENABLED } from './ads.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const BUZZ = p => { if (Store.settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } };
const SILENT = new Proxy({}, { get: () => () => {} });

Store.welcome(50);
Snd.setEnabled(Store.settings.sound !== false);

let screen = 'home', run = null, cur = null, raf = null, lastTs = 0, started = false, runT0 = 0;
let demo = null, demoSeed = 7;

/* --------------------------------------------------------------- routing */
function go(name) {
  screen = name;
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  $('tabbar').classList.toggle('hidden', name === 'run' || name === 'settings');
  qsa('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  if (name === 'home') renderHome();
  if (name === 'levels') renderLevels();
  if (name === 'shop') renderShop();
  if (name === 'stats') renderStats();
  if (name !== 'run') { run = null; }
  ensureLoop();
}
function coins() { for (const id of ['homeCoins', 'shopCoins']) $(id).querySelector('span').textContent = Store.coins; }

/* ------------------------------------------------------------------ home */
function renderHome() {
  coins();
  const n = Store.unlocked;
  $('playLevelN').textContent = `Level ${n}`;
  $('playLevelS').textContent = Store.clearedCount() ? `${Store.totalStars()} stars so far` : 'Reach the finish line';
  $('playEndlessBest').textContent = `Best ${Store.s.best.score}`;
  $('playEndlessS').textContent = Store.s.best.dist ? `Farthest ${Store.s.best.dist} m` : 'How far can you count?';
  const d = dailySeed(), r = Store.dailyResult(d.key);
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  $('dailyTitle').textContent = r ? `Today: ${r.score} points${r.finished ? ' · finished' : ''}` : `Today's track · ${date}`;
  const ds = Store.dailyStreak();
  $('dailySub').textContent = r ? `Play again to beat it · streak ${ds}` : (ds ? `Keep your ${ds}-day streak` : 'The same track for every player today');
}

function demoTick(dt) {
  const cv = $('homeArt'), r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); if (demo) demo.layout(r.width, r.height); }
  if (!demo || demo.restartAt && performance.now() > demo.restartAt) {
    demo = createRun({ mode: 'endless', seed: hash('tally-demo-' + (demoSeed++)), skin: skinById(Store.skin),
      hooks: { snd: SILENT, buzz: () => {}, onEnd: g => { g.restartAt = performance.now() + 600; } } });
    demo.autopilot = true; demo.len = 14; demo.maxLen = 14;
    demo.layout(r.width, r.height);
  }
  demo.update(dt);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
  demo.draw(c);
}

/* ---------------------------------------------------------------- levels */
function renderLevels() {
  $('lvStars').querySelector('span').textContent = Store.totalStars();
  const top = Store.unlocked, upto = Math.max(20, Math.ceil((top + 8) / 4) * 4);
  let h = '';
  for (let n = 1; n <= upto; n++) {
    const info = Store.levelInfo(n), locked = n > top;
    h += `<button class="lvb${info ? ' done' : ''}${n === top ? ' cur' : ''}${locked ? ' locked' : ''}" data-n="${n}" ${locked ? 'disabled' : ''}>${n}
      ${locked ? '' : `<span class="st">${[0, 1, 2].map(k => `<i class="${info && k < info.stars ? 'on' : ''}"></i>`).join('')}</span>`}</button>`;
  }
  $('lvGrid').innerHTML = h;
  qsa('#lvGrid .lvb:not(.locked)').forEach(b => b.onclick = () => { Snd.tap(); startLevel(+b.dataset.n); });
  const c = $('lvGrid').querySelector('.cur');
  if (c) requestAnimationFrame(() => c.scrollIntoView({ block: 'center' }));
}

/* ------------------------------------------------------------------ shop */
function preview(cv, skin) {
  const r = cv.getBoundingClientRect(), w = r.width || 150, h = r.height || 100, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#0A0B1E'; c.fillRect(0, 0, w, h);
  const n = 11, rad = h * 0.085;
  for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1);
    const x = w * 0.5 + Math.sin(t * 4.2) * w * 0.22, y = h * 0.22 + t * h * 0.68;
    c.fillStyle = skinColor(skin, i, 0);
    if (i === 0) { c.save(); c.shadowColor = skin.head; c.shadowBlur = 14; }
    c.beginPath(); c.arc(x, y, i === 0 ? rad * 1.2 : rad, 0, 7); c.fill();
    if (i === 0) c.restore();
  }
}
function renderShop() {
  coins();
  $('shopGrid').innerHTML = SKINS.map(s => {
    const owned = Store.owns(s.id), worn = Store.skin === s.id;
    const p = worn ? '<div class="p worn">Playing</div>' : owned ? '<div class="p owned">Owned · tap to use</div>'
      : `<div class="p${Store.coins < s.price ? ' short' : ''}"><i class="coin"></i>${s.price}</div>`;
    return `<button class="skin${worn ? ' worn' : ''}" data-id="${s.id}"><canvas></canvas><div class="n">${s.name}</div><div class="d">${s.note}</div>${p}</button>`;
  }).join('');
  qsa('#shopGrid .skin').forEach(el => {
    const s = skinById(el.dataset.id);
    preview(el.querySelector('canvas'), s);
    el.onclick = () => {
      if (Store.owns(s.id)) { Store.wear(s.id); Snd.tap(); demo = null; renderShop(); return; }
      if (Store.coins < s.price) { Snd.nope(); BUZZ(20); toast(`${s.price - Store.coins} more coins needed`); return; }
      sheet(`${s.name}`, `Spend ${s.price} coins on the ${s.name} snake?`, 'Buy', () => {
        if (Store.buy(s.id, s.price)) { Snd.buy(); BUZZ([10, 30, 10]); demo = null; renderShop(); }
      });
    };
  });
}

/* ----------------------------------------------------------------- stats */
function renderStats() {
  const s = Store.s, t = s.totals;
  $('stBest').textContent = s.best.score;
  $('stDist').textContent = s.best.dist;
  const rows = [
    ['Runs', t.runs], ['Blocks broken', t.broken.toLocaleString('en-US')], ['Balls spent on blocks', t.spent.toLocaleString('en-US')],
    ['Longest snake', t.longest], ['Distance travelled', `${t.dist.toLocaleString('en-US')} m`],
    ['Levels finished', Store.clearedCount()], ['Stars', Store.totalStars()],
    ['Daily tracks played', Store.dailyCount()], ['Daily streak', Store.dailyStreak()], ['Days played in a row', Store.dayStreak()],
    ['Time played', t.ms > 3600000 ? `${(t.ms / 3600000).toFixed(1)} h` : `${Math.round(t.ms / 60000)} min`],
    ['Snakes owned', `${s.owned.length} / ${SKINS.length}`]
  ];
  $('stRows').innerHTML = rows.map(([k, v]) => `<div class="srow"><span>${k}</span><span>${v}</span></div>`).join('');
  const cv = $('stChart'), w = cv.clientWidth || 300, h = 120, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const hist = s.endless.slice(-20);
  if (!hist.length) { c.fillStyle = '#8E95C9'; c.font = '700 13px system-ui'; c.textAlign = 'center'; c.fillText('Play Endless to start your record', w / 2, h / 2); return; }
  const max = Math.max(10, ...hist.map(x => x.score)), bw = w / 20;
  hist.forEach((x, i) => {
    const bh = 4 + (x.score / max) * (h - 12);
    const g = c.createLinearGradient(0, h - bh, 0, h);
    g.addColorStop(0, x.score === s.best.score ? '#FF5FD2' : '#3EF0FF'); g.addColorStop(1, 'rgba(62,240,255,.15)');
    c.fillStyle = g;
    c.beginPath(); c.roundRect ? c.roundRect(i * bw + bw * 0.16, h - bh, bw * 0.68, bh, 4) : c.rect(i * bw + bw * 0.16, h - bh, bw * 0.68, bh); c.fill();
  });
}

/* ------------------------------------------------------------------- run */
function startLevel(n) { cur = { mode: 'level', n }; begin(levelTrack(n), null); }
function startEndless() { cur = { mode: 'endless' }; begin(null, (Math.random() * 2 ** 32) >>> 0); }
function startDaily() { const d = dailySeed(); cur = { mode: 'daily', key: d.key }; begin(dailyTrack(d.seed), null); }

function begin(track, seed) {
  Snd.unlock();
  $('result').hidden = true;
  run = createRun({ mode: cur.mode, track, seed, skin: skinById(Store.skin), hooks: { snd: Snd, buzz: BUZZ, onEnd: ended } });
  started = false; runT0 = 0;
  $('hudK').textContent = cur.mode === 'level' ? `LEVEL ${cur.n}` : cur.mode === 'daily' ? `DAILY · ${dayKey()}` : 'ENDLESS';
  $('hudBarWrap').hidden = cur.mode === 'endless';
  $('hudDist').hidden = cur.mode !== 'endless';
  const teach = !Store.tutorialDone('steer') || (cur.mode === 'level' && cur.n <= 2);
  $('ready').hidden = false;
  $('ready').querySelector('.hand').hidden = !teach;
  $('readyT').textContent = teach ? 'Drag to steer' : 'Touch to go';
  go('run');
  size();
  hud();
}

function hud() {
  if (!run) return;
  $('hudScore').textContent = run.score;
  $('hudBar').style.width = (run.progress() * 100).toFixed(1) + '%';
  $('hudDist').textContent = `${run.distance()} m`;
}

function size() {
  const cv = $('cv'), r = cv.getBoundingClientRect();
  if (!r.width || !run) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  run.layout(r.width, r.height);
}
new ResizeObserver(size).observe($('stage'));

function ended(g) {
  if (g !== run) return;
  const ms = Math.round(performance.now() - runT0);
  Store.played(g, ms);
  let main = 'Retry', title = '', k = '', A = g.score, Ak = 'points', B = g.len, Bk = 'balls left', coinsWon = 0, note = '', stars = 0;
  if (cur.mode === 'level') {
    k = `LEVEL ${cur.n}`;
    if (g.finished) {
      stars = starsFor(g.len, g.plannedLen);
      const r = Store.clearLevel(cur.n, stars, g.len);
      coinsWon = r.first ? 10 + stars * 5 + Math.floor(g.score / 10) : Math.max(2, (stars - r.prevStars) * 5);
      title = stars === 3 ? 'Flawless count' : 'Finished!';
      note = stars === 3 ? `Finished with ${g.len} — the full route` : `Finish with ${Math.max(3, g.plannedLen)} or more for three stars`;
      main = 'Next level';
    } else {
      title = 'Out of balls';
      coinsWon = Math.floor(g.score / 12);
      note = `${Math.round(g.progress() * 100)}% of the way. Cheaper blocks are worth a detour.`;
    }
  } else if (cur.mode === 'endless') {
    k = 'ENDLESS';
    const r = Store.endlessRun(g.score, g.distance());
    coinsWon = Math.floor(g.score / 8) + Math.floor(g.distance() / 25);
    title = r.bestScore ? 'New best!' : 'Run over';
    A = g.score; B = g.distance(); Bk = 'metres';
    note = r.bestScore && r.prev.score ? `Beat your best by ${g.score - r.prev.score}` : `Best ${Store.s.best.score} · farthest ${Store.s.best.dist} m`;
  } else {
    k = `DAILY · ${cur.key}`;
    const first = Store.setDaily(cur.key, g.score, g.finished);
    coinsWon = first ? 20 + Math.floor(g.score / 10) : Math.floor(g.score / 25);
    title = g.finished ? 'Daily finished!' : 'Daily over';
    B = g.finished ? g.len : `${Math.round(g.progress() * 100)}%`; Bk = g.finished ? 'balls left' : 'of the track';
    note = `Today's best ${Store.dailyResult(cur.key).score} · streak ${Store.dailyStreak()}`;
  }
  if (coinsWon) Store.addCoins(coinsWon);
  $('resK').textContent = k; $('resT').textContent = title;
  $('resA').textContent = A; $('resAk').textContent = Ak;
  $('resB').textContent = B; $('resBk').textContent = Bk;
  $('resC').textContent = '+0'; $('resNote').textContent = note;
  $('resMain').textContent = main === 'Retry' ? 'Play again' : main;
  $('resRetry').hidden = main === 'Retry';
  $('resShare').hidden = cur.mode !== 'daily';
  $('resStars').hidden = cur.mode !== 'level' || !g.finished;
  const se = qsa('#resStars i'); se.forEach(e => e.classList.remove('on'));
  $('result').hidden = false;
  se.forEach((e, i) => { if (i < stars) setTimeout(() => { e.classList.add('on'); Snd.star(i); BUZZ(10); }, 350 + i * 250); });
  const t0 = performance.now() + 450;
  const step = ts => {
    const u = Math.min(1, Math.max(0, (ts - t0) / 600));
    $('resC').textContent = '+' + Math.round(coinsWon * u);
    if (u > 0 && u < 1 && Math.random() < 0.3) Snd.coin(Math.round(u * 8));
    if (u < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ------------------------------------------------------------------ loop */
function ensureLoop() { if (!raf) { lastTs = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(ts) {
  const dt = Math.min(50, ts - lastTs); lastTs = ts;
  if (screen === 'home') demoTick(dt);
  else if (screen === 'run' && run) {
    if (started) run.update(dt);
    const cv = $('cv'), c = cv.getContext('2d');
    const dpr = cv.width / (cv.getBoundingClientRect().width || 1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, run.lay.W, run.lay.H);
    run.draw(c);
    hud();
  } else { raf = null; return; }
  raf = requestAnimationFrame(frame);
}

/* ----------------------------------------------------------------- input */
const cv = $('cv');
let pid = null;
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!run) return;
  Snd.unlock();
  pid = e.pointerId;
  if (!started && !run.over && !run.finished) {
    started = true; if (!runT0) runT0 = performance.now();
    $('ready').hidden = true;
    if (!Store.tutorialDone('steer')) Store.markTutorial('steer');
  }
  run.dragStart(e.clientX);
}, { passive: false });
cv.addEventListener('pointermove', e => { if (run && e.pointerId === pid) run.dragMove(e.clientX); }, { passive: false });
const up = e => { if (run && e.pointerId === pid) { run.dragEnd(); pid = null; } };
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);

/* ---------------------------------------------------------------- wiring */
qsa('#tabbar button, [data-go]').forEach(b => b.onclick = () => { Snd.tap(); go(b.dataset.go); });
$('gear').onclick = () => { Snd.tap(); go('settings'); };
$('playLevel').onclick = () => { Snd.tap(); startLevel(Store.unlocked); };
$('playEndless').onclick = () => { Snd.tap(); startEndless(); };
$('dailyBtn').onclick = () => { Snd.tap(); startDaily(); };
$('runBack').onclick = () => { Snd.tap(); go(cur && cur.mode === 'level' ? 'levels' : 'home'); };
$('resMain').onclick = () => {
  Snd.tap();
  if (cur.mode === 'level' && run && run.finished) startLevel(cur.n + 1);
  else retry();
};
const retry = () => cur.mode === 'level' ? startLevel(cur.n) : cur.mode === 'daily' ? startDaily() : startEndless();
$('resRetry').onclick = () => { Snd.tap(); retry(); };
$('resHome').onclick = () => { Snd.tap(); go('home'); };
$('resShare').onclick = () => {
  const r = Store.dailyResult(cur.key); if (!r) return;
  const t = `Tally daily ${cur.key}: ${r.score} points${r.finished ? ', finished' : ''}`;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Copied'), () => {});
};
$('setSound').checked = Store.settings.sound !== false;
$('setHaptics').checked = Store.settings.haptics !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => Store.setSetting('haptics', e.target.checked);
$('resetBtn').onclick = () => sheet('Delete all data?', 'Every level, star, coin, snake and statistic on this device is erased. This cannot be undone.', 'Delete everything', () => {
  Store.reset(); Store.welcome(50);
  $('setSound').checked = true; $('setHaptics').checked = true; Snd.setEnabled(true);
  demo = null; go('home');
});

function toast(text) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = text; el.classList.add('show');
  clearTimeout(el.t); el.t = setTimeout(() => el.classList.remove('show'), 1600);
}
function sheet(title, body, yes, onYes) {
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="sheet-box"><h3>${title}</h3><p>${body}</p><button class="btn primary" data-y>${yes}</button><button class="btn ghost" data-n>Cancel</button></div>`;
  document.body.appendChild(el);
  el.querySelector('[data-y]').onclick = () => { el.remove(); onYes(); };
  el.querySelector('[data-n]').onclick = () => el.remove();
  el.onclick = e => { if (e.target === el) el.remove(); };
}

// a run in the background is a run you cannot see: leave it, recorded as it stood
document.addEventListener('visibilitychange', () => {
  if (document.hidden && run && started && run.alive && !run.finished) { started = false; $('ready').hidden = false; $('readyT').textContent = 'Touch to go'; $('ready').querySelector('.hand').hidden = true; }
});

go('home');
window.__game = {
  get state() { return Store.s; }, Store, go, startLevel, startEndless, startDaily, levelTrack,
  get run() { return run; }, get started() { return started; }, get screen() { return screen; }, get cur() { return cur; },
  START_LEN, ADS_ENABLED
};
