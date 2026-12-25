// Claim — screens, input and the frame loop.
import { Store } from './store.js';
import { Match } from './game.js';
import { levelDef, dailyDef, HAND_COUNT } from './levels.js';
import { SKINS, skinById, RIVAL_LOOKS } from './skins.js';
import { dailySeed } from './rng.js';
import { Ads } from './ads.js';
import * as A from './audio.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const DPR = () => Math.min(3, window.devicePixelRatio || 1);

let screen = 'home', match = null, demo = null, paused = false, current = null; // current: { kind, level?, key? }

A.setEnabled(Store.settings.sound);
function haptic(p) { if (Store.settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }

// ---------- screens ----------
function go(name) {
  screen = name;
  $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  const tabbed = ['home', 'levels', 'skins', 'stats'].includes(name);
  $('#tabbar').classList.toggle('hide', !tabbed);
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'home') renderHome();
  if (name === 'levels') renderMap();
  if (name === 'skins') renderSkins();
  if (name === 'stats') renderStats();
  if (name === 'settings') { $('#setSound').checked = Store.settings.sound; $('#setHaptics').checked = Store.settings.haptics; }
  if (name !== 'run' && match) { match = null; }
  if (name === 'home') ensureDemo();
  fit();
}
document.addEventListener('pointerdown', () => A.unlock(), { capture: true });
$$('#tabbar button').forEach(b => b.addEventListener('click', () => { A.tap(); go(b.dataset.tab); }));
$$('[data-go]').forEach(b => b.addEventListener('click', () => { A.tap(); go(b.dataset.go); }));

function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), 1600); }
function coinsUI() { $$('[data-coins]').forEach(e => e.textContent = Store.coins.toLocaleString('en-US')); }

function goalText(g, short = false) {
  if (g.type === 'claim') return short ? `OWN ${g.pct}%` : `Own ${g.pct}% of the island`;
  if (g.type === 'ko') return short ? `CUT DOWN ${g.n}` : `Cut down ${g.n} rival${g.n > 1 ? 's' : ''}`;
  if (g.type === 'top') return short ? 'LEAD AT THE BELL' : 'Hold the biggest share when time runs out';
  return short ? 'GRAB ALL YOU CAN' : 'Grab all you can in two minutes';
}
const starsHtml = n => [0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('');

// ---------- home ----------
function renderHome() {
  coinsUI();
  const n = Store.s.unlocked, def = levelDef(n);
  $('#hLevelNo').textContent = `LEVEL ${n}`;
  $('#hLevelName').textContent = def.name;
  $('#hLevelGoal').textContent = goalText(def.goal);
  $('#hLevelStars').innerHTML = '';
  $('#hBest').textContent = `${Store.s.stats.bestPct.toFixed(1)}%`;
  $('#hStars').textContent = Store.totalStars();
  $('#hStreak').textContent = Store.streak();
  const { key } = dailySeed(), d = Store.daily(key);
  $('#dailyStatus').textContent = d ? `Today's best: ${d.best.toFixed(1)}% · play again to beat it` : 'Two minutes. Grab all you can.';
}
function ensureDemo() {
  if (demo) return;
  demo = new Match({ n: 0, name: 'demo', size: 30, bots: 6, ai: 0.45, goal: { type: 'score' }, time: 1e9, gems: 5,
    shape: 'round', feats: [{ k: 1, t: 'disc', x: 0.5, y: 0.5, r: 1.6 }], seed: 7 }, { demo: true, seed: 11 });
  for (let i = 0; i < 400; i++) demo.update(1 / 30);    // arrive mid-game, not on an empty island
}
$('#play').addEventListener('click', () => { A.tap(); startLevel(Store.s.unlocked); });
$('#dailyBtn').addEventListener('click', () => { A.tap(); startDaily(); });

// ---------- level map ----------
function renderMap() {
  coinsUI();
  const u = Store.s.unlocked, last = Math.max(24, Math.ceil((u + 8) / 4) * 4);
  $('#mapSub').textContent = `${u - 1} island${u - 1 === 1 ? '' : 's'} cleared · ${Store.totalStars()} stars. Clear an island to sail to the next.`;
  const el = $('#map'); el.innerHTML = '';
  for (let n = 1; n <= last; n++) {
    const b = document.createElement('button');
    const st = Store.starsFor(n);
    b.className = 'lv ' + (n < u ? 'done' : n === u ? 'next' : 'locked');
    const g = levelDef(n).goal.type;
    const tag = g === 'ko' ? 'HUNT' : g === 'top' ? 'CLOCK' : '';
    b.innerHTML = n <= u ? `${tag ? `<span class="tag">${tag}</span>` : ''}<div class="n">${n}</div><div class="st">${starsHtml(st)}</div>`
                         : `<div class="n">${n}</div><svg width="14" height="14" viewBox="0 0 24 24" fill="#93A0BC"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Zm2 0h6V7a3 3 0 0 0-6 0Z"/></svg>`;
    if (n <= u) b.addEventListener('click', () => { A.tap(); startLevel(n); });
    el.appendChild(b);
  }
}

// ---------- skins ----------
function drawSkinPreview(cv, s) {
  const dpr = DPR(), w = cv.clientWidth || 150, h = cv.clientHeight || 120;
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  // a little patch of land with the trail and the block on it
  const m = new Match({ n: 0, size: 12, bots: 0, ai: 0, goal: { type: 'score' }, time: 9, gems: 0, shape: 'square', feats: [] }, { skin: s, seed: 3 });
  const p = m.player, N = 12;
  m.own.fill(0); m.counts.fill(0);
  for (let y = 4; y < 10; y++) for (let x = 2; x < 7; x++) m.setOwner(y * N + x, p.id);
  p.x = 8; p.y = 5; p.dir = 0; p.t = 0.5; p.exitX = 6; p.exitY = 8;
  p.tr = [8 * N + 7, 8 * N + 8, 7 * N + 8, 6 * N + 8, 5 * N + 8].map(i => i);
  m.cam.x = 6.5; m.cam.y = 6.4; m.cam.view = 9.5; m._camInit = true;
  m.started = false; m.time = 2;
  c.fillStyle = '#1F5C7A'; c.fillRect(0, 0, w, h);
  m.draw(c, w, h, dpr);
}
function renderSkins() {
  coinsUI();
  const el = $('#skinGrid'); el.innerHTML = '';
  for (const s of SKINS) {
    const owned = Store.owns(s.id), on = Store.skin === s.id;
    const d = document.createElement('button');
    d.className = 'skin' + (on ? ' on' : '') + (!owned && Store.coins < s.price ? ' poor' : '');
    d.innerHTML = `<canvas></canvas><div class="nm">${s.name}</div>
      <div class="pr">${on ? 'WEARING' : owned ? 'TAP TO WEAR' : `<span class="coin-ic"></span>${s.price.toLocaleString('en-US')}`}</div>`;
    d.addEventListener('click', () => {
      if (on) return;
      if (owned) { Store.wear(s.id); A.tap(); haptic(10); renderSkins(); return; }
      if (Store.buy(s.id, s.price)) { A.coin(); haptic([15, 30, 15]); toast(`${s.name} unlocked`); renderSkins(); }
      else { A.warn(); toast(`${(s.price - Store.coins).toLocaleString('en-US')} more coins needed`); }
    });
    el.appendChild(d);
    requestAnimationFrame(() => drawSkinPreview(d.querySelector('canvas'), s));
  }
}

// ---------- stats ----------
function renderStats() {
  coinsUI();
  const st = Store.s.stats;
  const mins = Math.round(st.secs / 60);
  const cells = [
    ['ISLANDS CLEARED', Store.s.unlocked - 1], ['STARS', `${Store.totalStars()}`],
    ['BEST LAND', `${st.bestPct.toFixed(1)}%`], ['RIVALS CUT DOWN', st.kos],
    ['TILES CLAIMED', st.cells.toLocaleString('en-US')], ['GEMS', st.gems],
    ['ROUNDS', st.rounds], ['WIN RATE', st.rounds ? `${Math.round(st.wins / st.rounds * 100)}%` : '—'],
    ['DAILY ISLANDS', Store.dailyCount()], ['DAY STREAK', Store.streak()],
    ['TIME ON ISLANDS', mins < 60 ? `${mins} min` : `${(mins / 60).toFixed(1)} h`], ['SKINS', `${Store.s.skins.owned.length}/${SKINS.length}`]
  ];
  $('#statGrid').innerHTML = cells.map(([k, v]) => `<div class="card"><div class="label">${k}</div><div class="big">${v}</div></div>`).join('');
  requestAnimationFrame(drawChart);
}
function drawChart() {
  const cv = $('#chart'), dpr = DPR(), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const hs = Store.s.history.slice(-20);
  c.strokeStyle = '#2C3B5E'; c.lineWidth = 1;
  for (let k = 0; k <= 3; k++) { const y = 8 + (h - 26) * k / 3; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  if (!hs.length) {
    c.fillStyle = '#93A0BC'; c.font = '700 13px ui-rounded, system-ui'; c.textAlign = 'center';
    c.fillText('Your rounds will show up here', w / 2, h / 2); return;
  }
  const max = Math.max(10, ...hs.map(r => r.pct || 0)) * 1.1;
  const bw = w / 20;
  hs.forEach((r, i) => {
    const bh = Math.max(3, (h - 26) * (r.pct || 0) / max);
    c.fillStyle = r.kind === 'daily' ? '#5FE0F0' : r.won ? '#FF6B4A' : '#4A5C86';
    const x = i * bw + bw * 0.18, y = h - 18 - bh;
    c.beginPath(); c.roundRect ? c.roundRect(x, y, bw * 0.64, bh, 4) : c.rect(x, y, bw * 0.64, bh); c.fill();
  });
  c.fillStyle = '#93A0BC'; c.font = '700 10px ui-rounded, system-ui'; c.textAlign = 'left';
  c.fillText(`${max.toFixed(0)}%`, 2, 18);
}

// ---------- settings ----------
$('#setSound').addEventListener('change', e => { Store.setSetting('sound', e.target.checked); A.setEnabled(e.target.checked); A.tap(); });
$('#setHaptics').addEventListener('change', e => { Store.setSetting('haptics', e.target.checked); haptic(15); });
$('#resetData').addEventListener('click', () => { $('#confirmSheet').hidden = false; });
$('#confirmNo').addEventListener('click', () => { $('#confirmSheet').hidden = true; });
$('#confirmYes').addEventListener('click', () => {
  Store.reset(); A.setEnabled(true); $('#confirmSheet').hidden = true; toast('All data deleted'); go('home');
});

// ---------- the round ----------
const cv = $('#cv'), ctx = cv.getContext('2d');
const mini = $('#mini'), mctx = mini.getContext('2d');

function startLevel(n) {
  current = { kind: 'level', level: n };
  begin(levelDef(n), { seed: n * 7919 + 1 });
}
function startDaily() {
  const { key, seed } = dailySeed();
  current = { kind: 'daily', key };
  begin(dailyDef(seed), { seed });
}
function begin(def, { seed }) {
  $('#resultSheet').hidden = true; $('#pauseSheet').hidden = true; paused = false;
  go('run');
  match = new Match(def, { skin: skinById(Store.skin), seed, onEnd: endRound, haptic });
  const k = current.kind === 'daily' ? `DAILY · ${current.key}` : `LEVEL ${def.n} · ${def.name.toUpperCase()}`;
  $('#gK').textContent = goalText(def.goal, true);
  $('#prompt').textContent = def.tutorial ? 'Swipe up to set off' : def.hint || 'Swipe to start';
  $('#prompt').classList.remove('hide');
  banner(k, 1400);
  lastHud = 0;
  fit();
}
let bannerT = null;
function banner(text, ms = 1200) {
  const b = $('#banner'); b.textContent = text; b.style.fontSize = text.length > 22 ? '19px' : '30px';
  b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), ms);
}

// swipes: a short drag in any direction steers; keep the finger down and keep steering
let anchor = null;
cv.addEventListener('pointerdown', e => {
  A.unlock(); anchor = { x: e.clientX, y: e.clientY };
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
});
cv.addEventListener('pointermove', e => {
  if (!anchor || !match) return;
  const dx = e.clientX - anchor.x, dy = e.clientY - anchor.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
  const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  steer(d);
  anchor = { x: e.clientX, y: e.clientY };
});
const endDrag = () => { anchor = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
window.addEventListener('keydown', e => {
  const k = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 }[e.key];
  if (k != null && screen === 'run') { e.preventDefault(); steer(k); }
});
function steer(d) {
  if (!match || paused) return;
  match.steer(d);
  if (match.started) $('#prompt').classList.add('hide');
}

$('#pauseBtn').addEventListener('click', () => { if (!match || match.over) return; A.tap(); paused = true; $('#pauseSheet').hidden = false; });
$('#resume').addEventListener('click', () => { A.tap(); paused = false; $('#pauseSheet').hidden = true; });
$('#restart').addEventListener('click', () => { A.tap(); replay(); });
$('#quit').addEventListener('click', () => { A.tap(); $('#pauseSheet').hidden = true; go('home'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && match && !match.over && screen === 'run') { paused = true; $('#pauseSheet').hidden = false; }
});
function replay() { if (current.kind === 'daily') startDaily(); else startLevel(current.level); }

let lastHud = 0;
function hud(now) {
  if (now - lastHud < 120) return; lastHud = now;
  const m = match, g = m.def.goal, p = m.player, pct = m.pctOf(p.id);
  let frac = 0, v = `${pct.toFixed(1)}%`;
  if (g.type === 'claim') frac = pct / g.pct;
  else if (g.type === 'ko') { frac = m.kos / g.n; v = `${m.kos} / ${g.n} cut down`; }
  else if (g.type === 'top') { const r = m.board().findIndex(b => b.player) + 1; frac = r === 1 ? 1 : 1 / r; v = `${pct.toFixed(1)}% · #${r}`; }
  else frac = Math.min(1, pct / 30);
  $('#gBar').style.width = `${Math.min(100, frac * 100)}%`;
  $('#gV').textContent = v;
  const t = Math.max(0, Math.ceil(m.timeLeft));
  const tt = $('#gT'); tt.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  tt.classList.toggle('low', t <= 15);
  if (m.started && t <= 10 && t !== hud.lastTick && !m.over) { hud.lastTick = t; A.tick(); }
  const b = m.board();
  const top = b.slice(0, 5);
  if (!top.some(x => x.player)) top[4] = b.find(x => x.player);
  $('#board').innerHTML = top.map(x => {
    const rank = b.indexOf(x) + 1;
    return `<li class="${x.player ? 'me' : ''}${x.alive ? '' : ' dead'}"><b style="background:${x.color}"></b><span>${rank}. ${x.name}</span><em>${x.pct.toFixed(1)}</em></li>`;
  }).join('');
  // minimap
  const N = m.N, mw = mini.width, mh = mini.height;
  mctx.imageSmoothingEnabled = false;
  mctx.clearRect(0, 0, mw, mh);
  mctx.drawImage(m.miniCv, 0, 0, mw, mh);
  if (p.alive) {
    mctx.fillStyle = '#fff';
    mctx.beginPath(); mctx.arc((p.x + 0.5) / N * mw, (p.y + 0.5) / N * mh, Math.max(3, mw / 26), 0, 7); mctx.fill();
  }
}

function endRound(r) {
  const def = match.def;
  const kind = current.kind;
  const rec = Store.record({ kind, level: def.n, key: current.key, won: r.won, stars: r.stars, peak: r.peak, kos: r.kos,
    gems: r.gems, cells: r.cells, secs: r.secs, died: !!(r.why && !['goal', 'time'].includes(r.why)) });
  // coins: an island pays for clearing it and for stars; gems and KOs always pay
  let coins = r.gems * 5 + r.kos * 5;
  if (kind === 'level' && r.won) coins += 20 + r.stars * 10 + Math.min(40, def.n * 2);
  if (kind === 'level' && !r.won) coins += Math.floor(r.peak / 2);
  if (kind === 'daily') {
    coins += Math.round(r.peak);
    const d = Store.daily(current.key);
    if (d && !d.rewarded) { coins += 40; Store.markDailyRewarded(current.key); }
  }
  Store.addCoins(coins);
  if (def.tutorial) Store.tutorialDone();
  Ads.afterRound();
  const why = {
    goal: kind === 'daily' ? '' : 'Goal reached',
    time: kind === 'daily' ? 'Two minutes are up' : 'The clock ran out',
    cut: `${r.by || 'A rival'} crossed your trail`, self: 'You ran into your own trail',
    shore: 'You ran off the edge of the island', rock: 'You ran into a rock',
    crash: `Head-on with ${r.by || 'a rival'}`, swallowed: `${r.by || 'A rival'} took all your land`
  }[r.why] || '';
  $('#rKicker').textContent = kind === 'daily' ? `DAILY ISLAND · ${current.key}` : `LEVEL ${def.n} · ${def.name.toUpperCase()}`;
  let title;
  if (kind === 'daily') title = r.why === 'time' ? `${r.peak.toFixed(1)}% held` : `${r.peak.toFixed(1)}% at best`;
  else title = r.won ? (def.goal.type === 'ko' ? 'Hunt complete!' : 'Island claimed!') : (r.why === 'time' ? 'Out of time' : 'Cut down');
  $('#rTitle').textContent = title;
  $('#rWhy').textContent = kind === 'daily' && rec.newBest ? `${why ? why + ' · ' : ''}new best for today` : why;
  const starsEl = $('#rStars');
  starsEl.style.display = kind === 'daily' ? 'none' : 'flex';
  [...starsEl.children].forEach(i => i.classList.remove('on'));
  if (r.won) [...starsEl.children].forEach((i, k) => { if (k < r.stars) setTimeout(() => { i.classList.add('on'); A.coin(); haptic(12); }, 280 + k * 260); });
  const rows = [
    ['Land held', `${r.pct.toFixed(1)}%`], ['Best during round', `${r.peak.toFixed(1)}%`],
    ['Place', `#${r.rank} of ${r.of}`], ['Rivals cut down', r.kos], ['Gems', r.gems]
  ];
  if (kind === 'daily') { const d = Store.daily(current.key); rows.push(["Today's best", `${d.best.toFixed(1)}%`]); }
  $('#rRows').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  $('#rCoins').textContent = `+${coins}`;
  const nextBtn = $('#rNext');
  if (kind === 'level' && r.won) { nextBtn.textContent = 'NEXT ISLAND'; nextBtn.dataset.act = 'next'; }
  else { nextBtn.textContent = kind === 'daily' ? 'PLAY AGAIN' : 'TRY AGAIN'; nextBtn.dataset.act = 'retry'; }
  $('#rRetry').style.display = kind === 'level' && r.won ? '' : 'none';
  $('#resultSheet').hidden = false;
  lastResult = { r, kind, def };
}
let lastResult = null;
$('#rNext').addEventListener('click', e => {
  A.tap();
  if (e.currentTarget.dataset.act === 'next') startLevel(current.level + 1); else replay();
});
$('#rRetry').addEventListener('click', () => { A.tap(); replay(); });
$('#rHome').addEventListener('click', () => { A.tap(); $('#resultSheet').hidden = true; go('home'); });
$('#rShare').addEventListener('click', async () => {
  if (!lastResult) return;
  const { r, kind, def } = lastResult;
  const text = kind === 'daily'
    ? `Claim · Daily Island ${current.key}: ${r.peak.toFixed(1)}% of the island, #${r.rank} of ${r.of}.`
    : `Claim · Level ${def.n} ${def.name}: ${r.won ? '★'.repeat(r.stars) : 'cut down'} · ${r.pct.toFixed(1)}% held.`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); toast('Result copied'); }
  } catch (e) { /* the player closed the share sheet */ }
});

// ---------- sizing & loop ----------
function sizeCanvas(c) {
  const dpr = DPR(), w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return null;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  return { w, h, dpr };
}
function fit() {
  const s = mini; const d = DPR();
  s.width = Math.round(74 * d); s.height = Math.round(74 * d);
}
window.addEventListener('resize', fit);

const homeCv = $('#homeArt'), hctx = homeCv.getContext('2d');
let lastT = performance.now(), speed = 1;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (screen === 'run' && match) {
    if (!paused) for (let k = 0; k < speed; k++) match.update(dt);
    const s = sizeCanvas(cv);
    if (s) { ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); ctx.clearRect(0, 0, s.w, s.h); match.draw(ctx, s.w, s.h, s.dpr); }
    if (match) hud(now);
  } else if (screen === 'home' && demo) {
    demo.update(dt);
    const s = sizeCanvas(homeCv);
    if (s) { hctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0); demo.draw(hctx, s.w, s.h, s.dpr); }
  }
  requestAnimationFrame(frame);
}

// headless hooks: the smoke test drives the game through these and real input
window.__game = {
  Store, go, startLevel, startDaily, levelDef,
  get match() { return match; },
  get screen() { return screen; },
  get paused() { return paused; },
  /** test-only: run the simulation this many steps per frame */
  set speed(v) { speed = Math.max(1, Math.min(4, v | 0)); }
};

go('home');
requestAnimationFrame(frame);
