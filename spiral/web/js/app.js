// Spiral — screens, input and the frame loop.
import { Store } from './store.js';
import { Tower } from './game.js';
import { levelDef, dailyDef } from './levels.js';
import { THEMES, themeFor } from './themes.js';
import { BALLS, ballById } from './skins.js';
import { dailySeed } from './rng.js';
import { Ads } from './ads.js';
import * as A from './audio.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const DPR = () => Math.min(3, window.devicePixelRatio || 1);
A.setEnabled(Store.settings.sound);
function haptic(p) { if (Store.settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }

let screen = 'home', tower = null, demo = null, paused = false, current = null, speed = 1;
const cv = $('#cv'), ctx = cv.getContext('2d');

function go(name) {
  screen = name;
  $$('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  if (name === 'home') renderHome();
  if (name === 'levels') renderMap();
  if (name === 'balls') renderBalls();
  if (name === 'stats') renderStats();
  if (name === 'settings') { $('#setSound').checked = Store.settings.sound; $('#setHaptics').checked = Store.settings.haptics; }
  if (name !== 'run') tower = null;
}
document.addEventListener('pointerdown', () => A.unlock(), { capture: true });
$$('[data-go]').forEach(b => b.addEventListener('click', () => { A.tap(); go(b.dataset.go); }));
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), 1600); }
function coinsUI() { $$('[data-coins]').forEach(e => e.textContent = Store.coins.toLocaleString('en-US')); }
const starsHtml = n => [0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('');

// ---------- home ----------
function renderHome() {
  coinsUI();
  const n = Store.s.unlocked;
  $('#hWorld').textContent = themeFor(n).name.toUpperCase();
  $('#hLvA').textContent = n; $('#hLvB').textContent = n + 1;
  $('#hTrack').style.width = `${((n - 1) % 10) / 10 * 100}%`;
  $('#hPlaySub').textContent = `Level ${n}`;
  const { key } = dailySeed(); $('#dailyBadge').hidden = !!Store.daily(key);
  makeDemo(n);
}
function makeDemo(n) {
  if (demo && demo.n === n) return;
  const def = levelDef(Math.max(4, n));
  demo = new Tower(def, { demo: true, ball: ballById(Store.ball), theme: themeFor(n) });
  demo.n = n;
}
$('#play').addEventListener('click', () => { A.tap(); startLevel(Store.s.unlocked); });
$('#dailyBtn').addEventListener('click', () => { A.tap(); startDaily(); });

// ---------- tower map ----------
function renderMap() {
  coinsUI();
  const u = Store.s.unlocked, last = Math.max(30, Math.ceil((u + 10) / 10) * 10);
  const el = $('#map'); el.innerHTML = '';
  const W = $('#mapScroll').clientWidth - 40 || 350, GAP = 92;
  for (let w = 0; w < last / 10; w++) {
    const th = THEMES[w % THEMES.length];
    const h = document.createElement('div'); h.className = 'world-h';
    h.innerHTML = `${th.name.toUpperCase()}<small>Levels ${w * 10 + 1}–${w * 10 + 10}</small>`;
    h.style.color = th.goal[0];
    el.appendChild(h);
    const path = document.createElement('div'); path.className = 'path'; path.style.height = `${10 * GAP + 20}px`;
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const n = w * 10 + k + 1;
      const x = W / 2 + Math.sin(k * 0.9 + w) * (W * 0.3), y = 50 + k * GAP;
      pts.push([x, y]);
      const b = document.createElement('button');
      b.className = 'node ' + (n < u ? 'done' : n === u ? 'next' : 'locked');
      b.style.left = `${x}px`; b.style.top = `${y}px`;
      b.innerHTML = n <= u ? `${n}${n < u ? `<span class="st">${starsHtml(Store.starsFor(n))}</span>` : ''}` : `${n}`;
      if (n <= u) b.addEventListener('click', () => { A.tap(); startLevel(n); });
      path.appendChild(b);
    }
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    path.insertAdjacentHTML('afterbegin', `<svg height="${10 * GAP + 20}"><path d="${d}" fill="none" stroke="${th.goal[0]}" stroke-opacity=".35" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 14"/></svg>`);
    el.appendChild(path);
  }
  requestAnimationFrame(() => {
    const nx = el.querySelector('.node.next');
    if (nx) $('#mapScroll').scrollTop = Math.max(0, nx.offsetTop + nx.parentElement.offsetTop - 220);
  });
}

// ---------- balls ----------
function paintBall(c, w, h, B, t, withTrail) {
  const r = Math.min(w, h) * (withTrail ? 0.16 : 0.36), x = w / 2, y = withTrail ? h * 0.56 : h / 2;
  if (withTrail) {
    const lg = c.createLinearGradient(0, y - r * 4, 0, y);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, B.c1);
    if (B.trail === 'dots' || B.trail === 'rings' || B.trail === 'sparks') {
      for (let k = 1; k <= 6; k++) {
        c.globalAlpha = 0.6 * (1 - k / 7);
        const yy = y - k * r * 0.62, rr = r * (1 - k * 0.11);
        if (B.trail === 'rings') { c.strokeStyle = B.c1; c.lineWidth = 2; c.beginPath(); c.arc(x, yy, rr, 0, 7); c.stroke(); }
        else { c.fillStyle = B.trail === 'sparks' ? B.c0 : B.c1; c.beginPath(); c.arc(x + (B.trail === 'sparks' ? Math.sin(k * 2.3 + t * 5) * r * 0.6 : 0), yy, B.trail === 'sparks' ? 2.5 : rr * 0.6, 0, 7); c.fill(); }
      }
      c.globalAlpha = 1;
    } else {
      c.fillStyle = lg; c.beginPath(); c.moveTo(x - r * 0.2, y - r * 4.5); c.lineTo(x + r * 0.2, y - r * 4.5); c.lineTo(x + r, y); c.lineTo(x - r, y); c.fill();
    }
  }
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (B.rainbow) { const hh = (t * 120) % 360; g.addColorStop(0, '#fff'); g.addColorStop(0.45, `hsl(${hh},90%,65%)`); g.addColorStop(1, `hsl(${(hh + 120) % 360},80%,40%)`); }
  else { g.addColorStop(0, B.c0); g.addColorStop(0.5, B.c1); g.addColorStop(1, B.c2); }
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.18, -0.5, 0, 7); c.fill();
}
let previewBall = null;
function renderBalls() {
  coinsUI();
  previewBall = ballById(Store.ball);
  $('#pvName').textContent = previewBall.name;
  const el = $('#ballGrid'); el.innerHTML = '';
  for (const B of BALLS) {
    const owned = Store.owns(B.id), on = Store.ball === B.id;
    const d = document.createElement('button');
    d.className = 'ball' + (on ? ' on' : '') + (!owned && Store.coins < B.price ? ' poor' : '');
    d.innerHTML = `<canvas width="112" height="112"></canvas><div class="nm">${B.name}</div>
      <div class="pr">${on ? 'IN PLAY' : owned ? 'OWNED' : `<span class="coin"></span>${B.price.toLocaleString('en-US')}`}</div>`;
    const c = d.querySelector('canvas').getContext('2d'); paintBall(c, 112, 112, B, 0, false);
    d.addEventListener('click', () => {
      previewBall = B; $('#pvName').textContent = B.name;
      if (on) return;
      if (owned) { Store.wear(B.id); A.tap(); haptic(10); renderBalls(); return; }
      if (Store.buy(B.id, B.price)) { A.coin(); haptic([15, 30, 15]); toast(`${B.name} unlocked`); renderBalls(); demo = null; }
      else { A.warn(); toast(`${(B.price - Store.coins).toLocaleString('en-US')} more coins needed`); }
    });
    el.appendChild(d);
  }
  demo = null;
}
function drawPreview(t) {
  const pc = $('#ballPreview'), dpr = DPR(), w = pc.clientWidth, h = pc.clientHeight;
  if (!w) return;
  if (pc.width !== Math.round(w * dpr)) { pc.width = Math.round(w * dpr); pc.height = Math.round(h * dpr); }
  const c = pc.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const bob = Math.abs(Math.sin(t * 2.6));
  c.save(); c.translate(0, -bob * 28 + 8); paintBall(c, w, h, previewBall || ballById(Store.ball), t, true); c.restore();
  c.fillStyle = `rgba(0,0,0,${0.25 - bob * 0.12})`; c.beginPath(); c.ellipse(w / 2, h * 0.56 + h * 0.16 + 10, 26 - bob * 8, 7 - bob * 2, 0, 0, 7); c.fill();
}

// ---------- stats ----------
function renderStats() {
  coinsUI();
  const st = Store.s.stats, mins = Math.round(st.secs / 60);
  const cells = [['LEVELS CLEARED', Store.s.unlocked - 1], ['STARS', Store.totalStars()], ['BEST SCORE', st.bestScore.toLocaleString('en-US')],
    ['RINGS PASSED', st.rings.toLocaleString('en-US')], ['RINGS SMASHED', st.smashes], ['LONGEST DROP', `${st.bestCombo} rings`],
    ['TOWERS PLAYED', st.towers], ['FALLS', st.falls], ['DAILY TOWERS', Store.dailyCount()], ['DAY STREAK', Store.streak()],
    ['TIME PLAYED', mins < 60 ? `${mins} min` : `${(mins / 60).toFixed(1)} h`], ['BALLS', `${Store.s.balls.owned.length}/${BALLS.length}`]];
  $('#statGrid').innerHTML = cells.map(([k, v]) => `<div class="glass"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
  requestAnimationFrame(drawChart);
}
function drawChart() {
  const c0 = $('#chart'), dpr = DPR(), w = c0.clientWidth, h = c0.clientHeight;
  c0.width = w * dpr; c0.height = h * dpr;
  const c = c0.getContext('2d'); c.scale(dpr, dpr);
  const hs = Store.s.history.slice(-20);
  if (!hs.length) { c.fillStyle = 'rgba(255,245,236,.6)'; c.font = '700 13px "Avenir Next", system-ui'; c.textAlign = 'center'; c.fillText('Your towers will show up here', w / 2, h / 2); return; }
  const max = Math.max(100, ...hs.map(x => x.score || 0));
  const pts = hs.map((x, i) => [hs.length === 1 ? w / 2 : 8 + i * (w - 16) / (hs.length - 1), h - 14 - (h - 30) * (x.score || 0) / max]);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,184,107,.45)'); g.addColorStop(1, 'rgba(255,184,107,0)');
  c.beginPath(); c.moveTo(pts[0][0], h - 14); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(pts[pts.length - 1][0], h - 14); c.closePath(); c.fillStyle = g; c.fill();
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = '#FFB86B'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
  hs.forEach((x, i) => { c.fillStyle = x.kind === 'daily' ? '#7FE7FF' : x.won ? '#FFD36B' : '#FF5C8A'; c.beginPath(); c.arc(pts[i][0], pts[i][1], 4, 0, 7); c.fill(); });
  c.fillStyle = 'rgba(255,245,236,.6)'; c.font = '700 10px "Avenir Next", system-ui'; c.textAlign = 'left'; c.fillText(String(max), 2, 12);
}

// ---------- settings ----------
$('#setSound').addEventListener('change', e => { Store.setSetting('sound', e.target.checked); A.setEnabled(e.target.checked); A.tap(); });
$('#setHaptics').addEventListener('change', e => { Store.setSetting('haptics', e.target.checked); haptic(15); });
$('#resetData').addEventListener('click', () => { $('#confirmModal').hidden = false; });
$('#confirmNo').addEventListener('click', () => { $('#confirmModal').hidden = true; });
$('#confirmYes').addEventListener('click', () => { Store.reset(); A.setEnabled(true); $('#confirmModal').hidden = true; demo = null; toast('All data deleted'); go('home'); });

// ---------- a tower ----------
function startLevel(n) { current = { kind: 'level', level: n }; begin(levelDef(n), themeFor(n)); }
function startDaily() { const { key, seed } = dailySeed(); current = { kind: 'daily', key }; begin(dailyDef(seed), THEMES[seed % THEMES.length]); }
function begin(def, theme) {
  $('#resultModal').hidden = true; $('#pauseModal').hidden = true; paused = false;
  go('run');
  tower = new Tower(def, { ball: ballById(Store.ball), theme, onEnd, haptic });
  const n = def.n;
  $('#rA').textContent = current.kind === 'daily' ? '★' : n; $('#rB').textContent = current.kind === 'daily' ? '★' : n + 1;
  $('#hint').textContent = def.tutorial ? 'Drag sideways to turn the tower' : n <= 1 || current.kind === 'daily' ? '' : '';
  if (n === 4 && !def.daily) $('#hint').textContent = 'Fall through three in a row';
  if (n === 5 && !def.daily) $('#hint').textContent = 'Some rings turn by themselves';
  lastScore = -1;
}
let drag = null;
const touch = $('#touch');
touch.addEventListener('pointerdown', e => { A.unlock(); drag = e.clientX; try { touch.setPointerCapture(e.pointerId); } catch (er) {} });
touch.addEventListener('pointermove', e => {
  if (drag == null || !tower || paused) return;
  tower.drag(e.clientX - drag); drag = e.clientX;
});
const endDrag = () => { drag = null; };
touch.addEventListener('pointerup', endDrag); touch.addEventListener('pointercancel', endDrag);
window.addEventListener('keydown', e => { if (screen === 'run' && tower) { if (e.key === 'ArrowLeft') tower.drag(-24); if (e.key === 'ArrowRight') tower.drag(24); } });

$('#pauseBtn').addEventListener('click', () => { if (!tower || tower.over) return; A.tap(); paused = true; $('#pauseModal').hidden = false; });
$('#resume').addEventListener('click', () => { A.tap(); paused = false; $('#pauseModal').hidden = true; });
$('#restart').addEventListener('click', () => { A.tap(); replay(); });
$('#quit').addEventListener('click', () => { A.tap(); $('#pauseModal').hidden = true; go('home'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && tower && !tower.over && screen === 'run') { paused = true; $('#pauseModal').hidden = false; } });
function replay() { if (current.kind === 'daily') startDaily(); else startLevel(current.level); }

let lastScore = -1;
function hud() {
  const t = tower;
  $('#rTrack').style.width = `${t.passed / t.count * 100}%`;
  if (t.score !== lastScore) {
    const el = $('#score'); el.textContent = t.score.toLocaleString('en-US');
    if (lastScore >= 0) { el.classList.add('pop'); clearTimeout(hud.h); hud.h = setTimeout(() => el.classList.remove('pop'), 110); }
    lastScore = t.score;
  }
  $('#combo').textContent = t.fire ? 'ON FIRE — NEXT RING BREAKS' : t.combo >= 2 ? `${t.combo} IN A ROW` : '';
  if (t.tut === 1 && $('#hint').textContent.startsWith('Drag')) $('#hint').textContent = 'Fall through the gaps';
  if ((t.tut === 2 || (t.passed >= 2 && !t.def.tutorial)) && $('#hint').textContent) $('#hint').textContent = '';
}

function onEnd(r) {
  const def = tower.def, kind = current.kind;
  const rec = Store.record({ kind, level: def.n, key: current.key, won: r.won, stars: r.stars, score: r.score, rings: r.rings,
    smashes: r.smashes, bestCombo: r.bestCombo, secs: r.secs, pct: r.pct });
  let coins = Math.floor(r.score / 40) + r.smashes * 3;
  if (kind === 'level' && r.won) coins += 15 + r.stars * 8 + Math.min(30, def.n);
  if (kind === 'daily') { const d = Store.daily(current.key); if (d && !d.rewarded && r.won) { coins += 50; Store.markDailyRewarded(current.key); } }
  Store.addCoins(coins);
  Ads.afterTower();
  $('#resKicker').textContent = kind === 'daily' ? `DAILY TOWER · ${current.key}` : `LEVEL ${def.n} · ${themeFor(def.n).name.toUpperCase()}`;
  $('#resTitle').textContent = r.won ? (kind === 'daily' ? 'Daily cleared!' : 'Level clear!') : 'Hit a dark ring';
  const best = kind === 'daily' ? (Store.daily(current.key) || {}).best || 0 : Store.s.best[def.n] || 0;
  $('#resScore').textContent = r.score.toLocaleString('en-US');
  $('#resBest').textContent = rec.newBest ? 'NEW BEST' : `BEST ${best.toLocaleString('en-US')}`;
  const stars = $('#resStars');
  stars.style.display = kind === 'daily' ? 'none' : 'flex';
  [...stars.children].forEach(i => i.classList.remove('on'));
  if (r.won) [...stars.children].forEach((i, k) => { if (k < r.stars) setTimeout(() => { i.classList.add('on'); A.coin(); haptic(12); }, 300 + k * 260); });
  const pb = $('#resProg b'); pb.style.width = '0%'; requestAnimationFrame(() => requestAnimationFrame(() => { pb.style.width = `${r.won ? 100 : r.pct}%`; }));
  $('#resRows').innerHTML = [[`${r.won ? 100 : r.pct}%`, 'TOWER'], [r.bestCombo, 'BEST DROP'], [r.smashes, 'SMASHED']]
    .map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
  $('#resCoins').textContent = `+${coins}`;
  const nx = $('#resNext');
  if (kind === 'level' && r.won) { nx.textContent = 'Next level'; nx.dataset.act = 'next'; }
  else { nx.textContent = kind === 'daily' && r.won ? 'Play again' : 'Try again'; nx.dataset.act = 'retry'; }
  $('#resRetry').style.display = kind === 'level' && r.won ? '' : 'none';
  $('#resultModal').hidden = false;
  lastResult = { r, kind, def };
}
let lastResult = null;
$('#resNext').addEventListener('click', e => { A.tap(); if (e.currentTarget.dataset.act === 'next') startLevel(current.level + 1); else replay(); });
$('#resRetry').addEventListener('click', () => { A.tap(); replay(); });
$('#resHome').addEventListener('click', () => { A.tap(); $('#resultModal').hidden = true; go('home'); });
$('#resShare').addEventListener('click', async () => {
  if (!lastResult) return;
  const { r, kind, def } = lastResult;
  const text = kind === 'daily' ? `Spiral · Daily Tower ${current.key}: ${r.score} points, ${r.won ? 'cleared' : r.pct + '% down'}.`
    : `Spiral · Level ${def.n}: ${r.won ? '★'.repeat(r.stars) + ' cleared' : r.pct + '% down'}, ${r.score} points.`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Result copied'); } } catch (e) {}
});

// ---------- loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  const dpr = DPR(), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (screen === 'run' && tower) {
    if (!paused) for (let k = 0; k < speed; k++) tower.update(dt);
    tower.draw(ctx, w, h);
    if (tower) hud();
  } else if (screen === 'home' && demo) {
    demo.update(dt); demo.draw(ctx, w, h);
  } else if (screen === 'balls') drawPreview(now / 1000);
  requestAnimationFrame(frame);
}

window.__game = {
  Store, go, startLevel, startDaily, levelDef,
  get tower() { return tower; },
  get screen() { return screen; },
  set speed(v) { speed = Math.max(1, Math.min(4, v | 0)); }
};
go('home');
requestAnimationFrame(frame);
