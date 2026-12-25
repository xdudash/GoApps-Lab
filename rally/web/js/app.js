// Rally — the app: screens, the round loop, input and feedback.
import { Store } from './store.js';
import * as Sfx from './audio.js';
import { createFx } from './fx.js';
import { SKINS, skinById } from './skins.js';
import { levelSpec, dailySpec, goalText, cityName } from './levels.js';
import { createRound, step, sizeOf, standings, radiusOf, botDir } from './sim.js';
import { drawWorld, drawFigure, drawBanner, PAL } from './render.js';
import { dailySeed } from './rng.js';
import { ADS_ENABLED } from './ads.js';

const $ = id => document.getElementById(id);
const screens = [...document.querySelectorAll('.screen')];
let current = 'home';
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const vibrate = ms => { try { if (Store.settings.haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
Sfx.setEnabled(Store.settings.sound);

function go(name) {
  current = name;
  for (const s of screens) s.classList.toggle('active', s.dataset.screen === name);
  const tabbed = ['home', 'levels', 'shop', 'stats'].includes(name);
  $('tabs').classList.toggle('show', tabbed);
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === name);
  if (name === 'home') renderHome();
  if (name === 'levels') renderLevels();
  if (name === 'shop') renderShop();
  if (name === 'stats') renderStats();
  if (name === 'settings') renderSettings();
}
document.addEventListener('pointerdown', () => Sfx.unlock(), { capture: true });
for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('pointerdown', () => { Sfx.tap(); go(b.dataset.tab); });
for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => { Sfx.tap(); go(b.dataset.go); });
$('gear').addEventListener('click', () => { Sfx.tap(); go('settings'); });

function setCoins() {
  for (const id of ['coinsHome', 'coinsLevels', 'coinsShop']) $(id).querySelector('b').textContent = Store.data.coins.toLocaleString('en-US');
}
function starsHtml(n, size = '') { let h = ''; for (let i = 0; i < 3; i++) h += `<i class="star ${i < n ? 'on' : ''}" ${size}></i>`; return h; }

// ----- home ------------------------------------------------------------------
function nextLevel() { return Store.data.unlocked; }
function renderHome() {
  setCoins();
  const n = nextLevel(), spec = levelSpec(n);
  $('homeLevelNo').textContent = spec.capital ? `CAPITAL · CITY ${n}` : `CITY ${n}`;
  $('homeCity').textContent = cityName(n);
  $('homeGoal').textContent = goalText(spec);
  $('homeMeta').textContent = spec.bots ? `${spec.bots} rival crowd${spec.bots > 1 ? 's' : ''} · 90 seconds` : 'Your first walk · no rivals';
  $('homeStars').innerHTML = starsHtml(Store.starsFor(n));
  $('homeBest').textContent = Store.data.stats.best;
  $('homeStarsTotal').textContent = Store.totalStars();
  const d = dailySeed(), res = Store.dailyFor(d.key);
  const streak = Store.dailyStreak();
  $('dailySub').textContent = res ? `Today: ${ordinal(res.place)} · peak ${res.best}${streak > 1 ? ` · ${streak} day streak` : ''}` : 'Same streets for everyone today';
}
$('play').addEventListener('click', () => { Sfx.tap(); startLevel(nextLevel()); });
$('daily').addEventListener('click', () => { Sfx.tap(); startDaily(); });

// the animated motif on home: a crowd marching around a tiny block
const hero = { cv: $('heroArt'), t: 0, people: [] };
for (let i = 0; i < 26; i++) hero.people.push({ off: i * 0.033 + Math.random() * 0.01, lane: (Math.random() - 0.5) * 16 });
function drawHero(dt) {
  const cv = hero.cv, dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  hero.t += dt;
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  // a rounded street loop with a block in the middle
  const cx = w / 2, cy = h / 2, rw = Math.min(w - 40, 330) / 2, rh = h / 2 - 22;
  g.fillStyle = PAL.street; rrect(g, cx - rw - 26, cy - rh - 26, (rw + 26) * 2, (rh + 26) * 2, 40); g.fill();
  g.fillStyle = PAL.curb; rrect(g, cx - rw + 22, cy - rh + 22, (rw - 22) * 2, (rh - 22) * 2, 22); g.fill();
  g.fillStyle = PAL.walk; rrect(g, cx - rw + 25, cy - rh + 25, (rw - 25) * 2, (rh - 25) * 2, 20); g.fill();
  const roofs = PAL.roofs;
  const bw = ((rw - 25) * 2 - 30) / 3;
  for (let i = 0; i < 3; i++) {
    const x = cx - rw + 35 + i * (bw + 5), y = cy - rh + 35, hh = (rh - 35) * 2;
    g.fillStyle = 'rgba(70,50,90,.14)'; rrect(g, x + 6, y + 6, bw, hh, 8); g.fill();
    g.fillStyle = roofs[(i + 1) % 5]; rrect(g, x, y, bw, hh, 8); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; rrect(g, x + 6, y + 6, bw - 12, hh - 12, 5); g.stroke();
  }
  g.strokeStyle = PAL.mark; g.lineWidth = 2; g.setLineDash([10, 10]);
  rrect(g, cx - rw, cy - rh, rw * 2, rh * 2, 30); g.stroke(); g.setLineDash([]);
  const skin = skinById(Store.data.skin);
  const perim = (u) => {
    // a point on the loop, u in 0..1
    u = ((u % 1) + 1) % 1;
    const L = 2 * (rw * 2 + rh * 2); let d = u * L;
    if (d < rw * 2) return [cx - rw + d, cy - rh];
    d -= rw * 2; if (d < rh * 2) return [cx + rw, cy - rh + d];
    d -= rh * 2; if (d < rw * 2) return [cx + rw - d, cy + rh];
    d -= rw * 2; return [cx - rw, cy + rh - d];
  };
  const head = hero.t * 0.07;
  for (let i = hero.people.length - 1; i >= 0; i--) {
    const p = hero.people[i];
    const [x, y] = perim(head - p.off);
    const fr = Math.floor(hero.t * 6 + i) % 2;
    drawFigure(g, i % 3 === 2 && i > 18 ? PAL.neutral : skin.color, x + p.lane * 0.6, y + p.lane * 0.4, 1.35, fr);
  }
  const [lx, ly] = perim(head + 0.03);
  drawFigure(g, skin.color, lx, ly, 2, Math.floor(hero.t * 6) % 2);
  drawBanner(g, skin.banner, skin.color, lx + 5, ly - 8, 1.3, hero.t);
}
function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function drawMark() {
  const cv = $('mark'), dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = 34 * dpr; cv.height = 34 * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  g.fillStyle = PAL.ink; rrect(g, 0, 0, 34, 34, 10); g.fill();
  const skin = skinById(Store.data.skin);
  drawFigure(g, PAL.neutral, 10, 21, 1.0, 0); drawFigure(g, PAL.neutral, 24, 22, 1.0, 1);
  drawFigure(g, skin.color, 17, 18, 1.45, 0);
}

// ----- levels ----------------------------------------------------------------
function renderLevels() {
  setCoins();
  const top = Math.max(Store.data.unlocked + 6, 15);
  const html = [];
  for (let n = 1; n <= top; n++) {
    const spec = levelSpec(n), st = Store.starsFor(n);
    const locked = n > Store.data.unlocked;
    const cls = ['node', locked ? 'locked' : '', n === Store.data.unlocked ? 'current' : '', spec.capital ? 'capital' : ''].join(' ');
    html.push(`<button class="${cls}" data-n="${n}" ${locked ? 'aria-disabled="true"' : ''}>
      <div class="no">${locked ? '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="#fff" stroke-width="2.4" fill="none"/></svg>' : n}</div>
      <div class="nt"><div class="nn">${spec.capital ? 'Capital: ' : ''}${cityName(n)}</div><div class="ng">${goalText(spec)}${spec.bots ? ` · ${spec.bots} rival${spec.bots > 1 ? 's' : ''}` : ''}</div></div>
      <span class="stars-row">${starsHtml(st)}</span></button>`);
  }
  $('levelPath').innerHTML = html.join('');
  for (const b of $('levelPath').querySelectorAll('.node')) b.addEventListener('click', () => {
    const n = +b.dataset.n; if (n > Store.data.unlocked) { Sfx.lost(); return; }
    Sfx.tap(); startLevel(n);
  });
  const cur = $('levelPath').querySelector('.current');
  if (cur) requestAnimationFrame(() => { $('levelScroll').scrollTop = Math.max(0, cur.offsetTop - 160); });
}

// ----- shop ------------------------------------------------------------------
function renderShop() {
  setCoins();
  const grid = $('skinGrid');
  grid.innerHTML = SKINS.map(s => {
    const owned = Store.data.owned.includes(s.id), wearing = Store.data.skin === s.id;
    const cant = !owned && Store.data.coins < s.price;
    const label = wearing ? 'WEARING' : owned ? 'WEAR' : `<i class="coin"></i>${s.price.toLocaleString('en-US')}`;
    return `<button class="skin ${wearing ? 'wearing' : ''} ${cant ? 'cant' : ''}" data-id="${s.id}">
      <canvas data-prev="${s.id}"></canvas><div class="sn">${s.name}</div><div class="sp">${label}</div></button>`;
  }).join('');
  for (const cv of grid.querySelectorAll('canvas')) drawSkinPreview(cv, skinById(cv.dataset.prev));
  for (const b of grid.querySelectorAll('.skin')) b.addEventListener('click', () => {
    const s = skinById(b.dataset.id);
    if (Store.data.owned.includes(s.id)) { Store.wear(s.id); Sfx.tap(); }
    else if (Store.buy(s)) { Sfx.win(); vibrate(30); }
    else { Sfx.lost(); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 220 }); return; }
    renderShop(); drawMark(); applyAccent();
  });
}
function drawSkinPreview(cv, s) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = cv.clientWidth || 150, h = cv.clientHeight || 110;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const cx = w / 2, cy = h / 2 + 14;
  const pts = [];
  for (let i = 1; i < 16; i++) { const r = 8 * Math.sqrt(i + 1), a = i * 2.39996; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8]); }
  pts.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pts) drawFigure(g, s.color, x, y, 1.35, (x | 0) % 2);
  drawFigure(g, s.color, cx, cy, 2.1, 0);
  drawBanner(g, s.banner, s.color, cx + 6, cy - 10, 1.45, 0.3);
}
function applyAccent() {
  const c = skinById(Store.data.skin).color;
  document.documentElement.style.setProperty('--accent', c);
  // a darker edge for the 3D buttons
  const n = parseInt(c.slice(1), 16);
  const d = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * 0.72));
  document.documentElement.style.setProperty('--accent-d', `rgb(${d.join(',')})`);
}

// ----- stats -----------------------------------------------------------------
function renderStats() {
  const st = Store.data.stats;
  const cleared = Object.keys(Store.data.stars).length;
  const items = [
    ['CITIES CLEARED', cleared], ['STARS', Store.totalStars()], ['1ST PLACES', st.wins], ['BEST CROWD', st.best],
    ['PEOPLE GATHERED', st.gathered.toLocaleString('en-US')], ['CROWDS TAKEN', st.absorbed], ['ROUNDS', st.rounds],
    ['TIME IN CITIES', `${Math.floor(st.time / 60)}m`], ['DAILY STREAK', Store.dailyStreak()], ['COINS EARNED', st.coinsEarned.toLocaleString('en-US')]
  ];
  $('statGrid').innerHTML = items.map(([k, v]) => `<div class="stat"><div class="k">${k}</div><b>${v}</b></div>`).join('');
  const cv = $('histChart'), dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const hist = Store.data.history.slice(-20);
  if (!hist.length) {
    g.fillStyle = '#A9A2B3'; g.font = '700 14px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Play a city to see your rounds here', w / 2, h / 2); return;
  }
  const max = Math.max(10, ...hist.map(r => r.peak || r.size));
  const bw = w / 20;
  const col = skinById(Store.data.skin).color;
  hist.forEach((r, i) => {
    const v = r.peak || r.size, bh = Math.max(3, (h - 20) * v / max);
    g.fillStyle = r.place === 1 ? col : '#DCCFBD';
    rrect(g, i * bw + 2, h - 14 - bh, bw - 4, bh, Math.min(5, (bw - 4) / 2)); g.fill();
  });
  g.fillStyle = '#A9A2B3'; g.font = '700 10px ui-rounded, system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText('older', 0, h - 2); g.textAlign = 'right'; g.fillText('latest · coloured = 1st place', w, h - 2);
}

// ----- settings --------------------------------------------------------------
function renderSettings() { $('setSound').checked = Store.settings.sound; $('setHaptics').checked = Store.settings.haptics; }
$('setSound').addEventListener('change', e => { Store.setSetting('sound', e.target.checked); Sfx.setEnabled(e.target.checked); Sfx.tap(); });
$('setHaptics').addEventListener('change', e => { Store.setSetting('haptics', e.target.checked); vibrate(20); });
$('resetData').addEventListener('click', () => { $('confirmModal').hidden = false; });
$('confirmNo').addEventListener('click', () => { $('confirmModal').hidden = true; });
$('confirmYes').addEventListener('click', () => {
  Store.reset(); $('confirmModal').hidden = true; Sfx.setEnabled(true); applyAccent(); drawMark(); go('home');
});

// ----- the round -------------------------------------------------------------
const cv = $('cv');
const g = cv.getContext('2d', { alpha: false });
const fx = createFx();
let R = null;            // the live round
const run = { cam: { x: 0, y: 0, z: 1 }, paused: false, countdown: 0, streak: 0, streakT: 0, comboN: 0, comboT: 0,
  lastTick: -1, endT: 0, hint: false, moved: 0, joy: null, speed: 1, bumpT: 0, spec: null, toastT: 0 };

function startLevel(n) { begin(levelSpec(n)); }
function startDaily() { const d = dailySeed(); begin(dailySpec(d.seed, d.key)); }

function begin(spec) {
  const skin = skinById(Store.data.skin);
  R = createRound(spec, skin.color);
  run.spec = spec; run.skin = skin;
  fx.clear();
  run.cam.x = R.crowds[0].x; run.cam.y = R.crowds[0].y; run.cam.z = 1.3; run.view = null;
  run.paused = false; run.endT = 0; run.lastTick = -1; run.streak = 0; run.comboN = 0; run.moved = 0; run.joy = null;
  R.input.active = false;
  go('run');
  resize();
  $('goalChip').textContent = spec.daily ? 'Daily · top 3' : goalText(spec);
  $('goalChip').classList.remove('ok');
  $('pauseModal').hidden = true;
  run.hint = !!spec.tutorial;
  $('hand').hidden = !run.hint;
  const tipKey = `tip${spec.n}`;
  $('tip').hidden = true;
  if (spec.tip && (!Store.tipSeen(tipKey) || spec.tutorial)) { showTip(spec.tip, spec.tutorial ? 6000 : 4200); Store.markTip(tipKey); }
  run.countdown = spec.tutorial ? 0 : 2.4;
  if (run.countdown) showCount(3);
  else $('count').hidden = true;
  updateBoard(true);
}
function showTip(txt, ms) {
  const el = $('tip'); el.textContent = txt; el.hidden = false;
  clearTimeout(showTip.t); showTip.t = setTimeout(() => { el.hidden = true; }, ms);
}
function toast(txt) {
  const el = $('toast'); el.textContent = txt; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1600);
}
let lastCount = 0;
function showCount(n) {
  const el = $('count');
  if (lastCount === n && !el.hidden) return;
  lastCount = n; el.hidden = false;
  el.classList.toggle('go', n === 0);
  el.innerHTML = `<span>${n === 0 ? 'GO!' : n}</span>`;
  if (n === 0) { Sfx.go(); setTimeout(() => { if (lastCount === 0) el.hidden = true; }, 600); } else Sfx.tick();
}

function resize() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  run.W = w; run.H = h; run.dpr = dpr;
}
window.addEventListener('resize', () => { if (current === 'run') resize(); });

// input: a floating stick wherever the thumb lands; pressing starts moving
cv.addEventListener('pointerdown', e => {
  if (!R || run.paused) return;
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  run.joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  // a press alone already moves: toward the press point from the leader
  const me = R.crowds[0];
  const v = run.view || run.cam;
  const px = (me.x - v.x) * v.z + run.W / 2, py = (me.y - v.y) * v.z + run.H / 2;
  const dx = e.clientX - px, dy = e.clientY - py, l = Math.hypot(dx, dy);
  if (l > 30) { R.input.dx = dx / l; R.input.dy = dy / l; R.input.active = true; }
  e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  const j = run.joy; if (!j || j.id !== e.pointerId || !R) return;
  j.x = e.clientX; j.y = e.clientY;
  let dx = j.x - j.x0, dy = j.y - j.y0;
  const l = Math.hypot(dx, dy), max = 46;
  if (l > max) { j.x0 = j.x - dx / l * max; j.y0 = j.y - dy / l * max; dx = j.x - j.x0; dy = j.y - j.y0; }
  if (l > 6) { R.input.dx = dx / max; R.input.dy = dy / max; const k = Math.hypot(R.input.dx, R.input.dy); if (k > 0.35) { R.input.dx /= k; R.input.dy /= k; } R.input.active = true; run.moved += l; }
  e.preventDefault();
});
const release = e => { if (run.joy && run.joy.id === e.pointerId) { run.joy = null; if (R) R.input.active = false; } };
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);

$('pauseBtn').addEventListener('click', () => { if (!R || R.over) return; run.paused = true; $('pauseModal').hidden = false; Sfx.tap(); });
$('resume').addEventListener('click', () => { run.paused = false; $('pauseModal').hidden = true; Sfx.tap(); });
$('restart').addEventListener('click', () => { Sfx.tap(); begin(run.spec); });
$('quit').addEventListener('click', () => { Sfx.tap(); R = null; go('home'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && current === 'run' && R && !R.over) { run.paused = true; $('pauseModal').hidden = false; }
});

function handleEvents() {
  const me = R.crowds[0];
  for (const e of R.events) {
    switch (e.type) {
      case 'join': {
        run.streak = run.streakT > 0 ? run.streak + 1 : 0; run.streakT = 0.45;
        run.comboN++; run.comboT = 0.6;
        Sfx.pop(Math.min(10, run.streak));
        fx.burst(e.x, e.y, me.color, 3, 50);
        if (e.n % 25 === 0) { vibrate(12); fx.ring(me.x, me.y, me.color, radiusOf(e.n) + 30); }
        break;
      }
      case 'steal':
        if (e.to === 0) { Sfx.steal(); fx.burst(e.x, e.y, e.color, 4, 70); run.comboN++; run.comboT = 0.6; }
        else if (e.from === 0) { Sfx.lost(); fx.burst(e.x, e.y, e.color, 3, 60); vibrate(8); fx.shake(3, 120); }
        break;
      case 'out':
        if (e.by === 0) {
          const who = R.crowds[e.id];
          Sfx.absorb(); vibrate([20, 30, 40]); fx.shake(9, 320);
          fx.burst(e.x, e.y, e.color, 26, 160); fx.ring(e.x, e.y, me.color, 120);
          toast(`You took ${who.name}!`);
        } else if (e.id === 0) {
          Sfx.caught(); vibrate(120); fx.shake(12, 420); fx.burst(e.x, e.y, me.color, 30, 170);
        } else {
          const who = R.crowds[e.id], by = R.crowds[e.by];
          toast(`${by.name} took ${who.name}`);
        }
        break;
      case 'power':
        if (e.player) { Sfx.power(); vibrate(18); fx.ring(e.x, e.y, '#FF9F1C', 90); toast(e.kind === 'mega' ? 'Megaphone! Wider reach' : 'Sneakers! Faster'); }
        else fx.ring(e.x, e.y, e.color, 50);
        break;
      case 'rush':
        Sfx.rush(); toast(`Rush hour! ${e.n} people at a stop`); vibrate(15);
        break;
      case 'even':
        if (run.bumpT <= 0) { Sfx.bump(); run.bumpT = 0.5; fx.text(e.x, e.y - 20, 'EVEN', PAL.ink, 14); vibrate(10); }
        break;
      case 'over': onOver(); break;
    }
  }
  R.events.length = 0;
}

let boardSig = '';
function updateBoard(force) {
  const table = standings(R);
  const rows = table.slice(0, 5);
  if (!rows.includes(R.crowds[0])) rows[4] = R.crowds[0];
  const sig = rows.map(c => c.id + ':' + sizeOf(c)).join(',');
  if (!force && sig === boardSig) return;
  boardSig = sig;
  $('board').innerHTML = rows.map(c => `<li class="${c.isPlayer ? 'me' : ''} ${c.alive ? '' : 'out'}"><i style="background:${c.color}"></i><span>${c.isPlayer ? 'You' : c.name}</span><b>${sizeOf(c)}</b></li>`).join('');
  const g0 = R.spec.goal, place = table.indexOf(R.crowds[0]) + 1;
  const ok = g0.type === 'count' ? sizeOf(R.crowds[0]) >= g0.value : place <= g0.value && R.crowds[0].alive;
  $('goalChip').classList.toggle('ok', ok && R.spec.bots > 0);
  if (g0.type === 'count') $('goalChip').textContent = `Gather ${g0.value} · ${Math.min(g0.value, sizeOf(R.crowds[0]))}/${g0.value}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (current === 'home') drawHero(dt);
  if (current === 'run' && R) tick(dt);
  requestAnimationFrame(frame);
}
function tick(dt) {
  if (!run.paused) {
    if (run.countdown > 0) {
      run.countdown -= dt;
      showCount(run.countdown > 1.6 ? 3 : run.countdown > 0.8 ? 2 : run.countdown > 0 ? 1 : 0);
    } else if (!R.over) {
      const n = run.speed ?? 1;
      for (let i = 0; i < n && !R.over; i++) { step(R, dt); handleEvents(); }
      const left = R.duration - R.time;
      if (left <= 10 && Math.ceil(left) !== run.lastTick && R.spec.goal.type !== 'count') { run.lastTick = Math.ceil(left); Sfx.tick(left <= 3); }
      $('timer').textContent = fmtTime(left);
      $('timer').classList.toggle('hot', left <= 10 && R.spec.goal.type !== 'count');
      updateBoard();
    } else {
      run.endT += dt;
      // the world keeps walking a moment after the whistle
      for (const c of R.crowds) c.moving = false;
    }
    run.streakT -= dt; run.comboT -= dt; run.bumpT -= dt;
    if (run.comboT <= 0 && run.comboN > 0) {
      const me = R.crowds[0];
      if (run.comboN >= 3 && me.alive) { const z = run.cam.z; fx.text(me.x + 58 / z, me.y - (50 * Math.min(1.2, Math.max(0.7, z)) + 8) / z, `+${run.comboN}`, me.color, (13 + Math.min(10, run.comboN / 2)) / Math.max(0.5, z)); }
      run.comboN = 0;
    }
    fx.update(dt * Math.max(0.0001, run.speed ?? 1));
  }
  if (run.hint && run.moved > 60) { run.hint = false; $('hand').hidden = true; }
  // camera follows you; it pulls back as your crowd grows
  const me = R.crowds[0];
  const follow = me.alive ? me : (R.crowds[me.takenBy] || me);
  const size = sizeOf(follow);
  const visW = 380 + 24 * Math.sqrt(size);
  const zt = Math.max(0.34, Math.min(1.1, run.W / visW));
  const k = Math.min(1, dt * 4);
  run.cam.z += (zt - run.cam.z) * Math.min(1, dt * 1.6);
  run.cam.x += (follow.x - run.cam.x) * k; run.cam.y += (follow.y - run.cam.y) * k;
  // keep the view inside the city: no empty ground past its edge
  const hw = run.W / 2 / run.cam.z, hh = run.H / 2 / run.cam.z, cw = R.city.W, ch = R.city.H, m = 30;
  const cx = cw + 2 * m > 2 * hw ? Math.max(hw - m, Math.min(cw + m - hw, run.cam.x)) : cw / 2;
  const cy = ch + 2 * m > 2 * hh ? Math.max(hh - m - 60 / run.cam.z, Math.min(ch + m - hh, run.cam.y)) : ch / 2;
  const view = run.view = { x: cx, y: cy, z: run.cam.z };
  const [sx, sy] = fx.offset();
  drawWorld(g, R, { W: run.W, H: run.H, dpr: run.dpr, cam: view, t: performance.now() / 1000, fx, skin: run.skin, shakeX: sx, shakeY: sy });
  // the stick
  if (run.joy) {
    const j = run.joy;
    g.setTransform(run.dpr, 0, 0, run.dpr, 0, 0);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3;
    g.beginPath(); g.arc(j.x0, j.y0, 46, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(j.x, j.y, 20, 0, 7); g.fill();
  }
}
requestAnimationFrame(frame);

// ----- result ----------------------------------------------------------------
function onOver() {
  const res = R.result, spec = R.spec;
  const { firstClear } = Store.record(spec, res);
  let coins;
  if (spec.daily) {
    const d = Store.dailyFor(spec.key);
    coins = Math.floor(res.peak / 6);
    if (res.place <= 3 && !d.rewarded) { coins += 60; Store.markDailyReward(spec.key); }
  } else if (res.passed) coins = 10 + Math.floor(res.peak / 4) + res.stars * 10 + (firstClear ? 25 : 0);
  else coins = Math.floor(res.peak / 8);
  Store.addCoins(coins);
  res.coins = coins;
  if (res.passed || (spec.daily && res.place <= 3)) { setTimeout(() => { Sfx.win(); vibrate([30, 40, 30]); }, 500); }
  else setTimeout(() => Sfx.lose(), 500);
  setTimeout(() => showResult(res, spec), res.why === 'absorbed' ? 1300 : 900);
}
function showResult(res, spec) {
  if (current !== 'run') return;
  go('result');
  const passed = spec.daily ? res.place <= 3 : res.passed;
  $('resKicker').textContent = spec.daily ? `DAILY CITY · ${spec.key}` : `CITY ${spec.n} · ${cityName(spec.n).toUpperCase()}`;
  const place = $('resPlace');
  place.textContent = spec.goal.type === 'count' && res.passed ? 'Done!' : ordinal(res.place);
  place.classList.toggle('fail', !passed);
  $('resStars').innerHTML = spec.daily ? '' : [0, 1, 2].map(i => `<i class="star ${i < res.stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.18}s"></i>`).join('');
  let line;
  if (res.why === 'absorbed') line = `Taken by ${R.crowds[res.takenBy].name}. Grow before you meet them.`;
  else if (spec.goal.type === 'count') line = res.passed ? `${res.size} people gathered in ${Math.round(res.time)} s` : 'Keep walking into people';
  else if (passed) line = res.why === 'last' ? 'Last crowd standing!' : res.place === 1 ? 'Biggest crowd in the city' : `${goalText(spec)}: done`;
  else line = `Needed: ${goalText(spec).toLowerCase()}`;
  $('resLine').textContent = line;
  $('resPeak').textContent = res.peak; $('resTaken').textContent = res.absorbed; $('resTime').textContent = `${Math.round(res.time)}s`;
  const coinEl = $('resCoins'); let shown = 0; const target = res.coins;
  coinEl.textContent = '+0';
  const iv = setInterval(() => {
    shown = Math.min(target, shown + Math.max(1, Math.ceil(target / 18)));
    coinEl.textContent = `+${shown}`; Sfx.coin(shown % 5);
    if (shown >= target) clearInterval(iv);
  }, 45);
  $('resTable').innerHTML = res.table.slice(0, 6).map((c, i) => `<li class="${c.isPlayer ? 'me' : ''} ${c.alive ? '' : 'out'}"><em>${i + 1}</em><i style="background:${c.color}"></i><span>${c.isPlayer ? 'You' : c.name}</span><b>${c.alive ? c.size : 'out'}</b></li>`).join('');
  const next = $('resNext');
  if (spec.daily) { next.textContent = 'PLAY AGAIN'; next.onclick = () => { Sfx.tap(); startDaily(); }; }
  else if (res.passed) { next.textContent = 'NEXT CITY'; next.onclick = () => { Sfx.tap(); startLevel(spec.n + 1); }; }
  else { next.textContent = 'TRY AGAIN'; next.onclick = () => { Sfx.tap(); startLevel(spec.n); }; }
  $('resRetry').style.display = res.passed && !spec.daily ? '' : 'none';
  $('resRetry').onclick = () => { Sfx.tap(); spec.daily ? startDaily() : startLevel(spec.n); };
  $('resShare').parentElement.style.gridTemplateColumns = $('resRetry').style.display === 'none' ? '1fr' : '';
  $('resShare').onclick = () => share(res, spec);
  setCoins();
}
$('resHome').addEventListener('click', () => { Sfx.tap(); R = null; go('home'); });

async function share(res, spec) {
  const what = spec.daily ? `Daily City ${spec.key}` : `City ${spec.n}`;
  const text = `Rally · ${what}: ${ordinal(res.place)} place with a crowd of ${res.peak}${res.absorbed ? `, took ${res.absorbed} crowd${res.absorbed > 1 ? 's' : ''}` : ''}.`;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text); toast('Copied');
  } catch (e) {}
}

// ----- boot and test hooks ---------------------------------------------------
applyAccent(); drawMark(); go('home');

window.__game = {
  go, startLevel, startDaily,
  get state() { return Store.data; },
  get round() { return R; },
  get screen() { return current; },
  set speed(v) { run.speed = v; },
  /** What the autopilot would steer right now, as a unit vector. */
  aiDir() {
    if (!R || R.over) return [0, 0];
    const dt = Math.max(0.001, R.time - (this._t ?? R.time)); this._t = R.time;
    return botDir(R, R.crowds[0], 1, dt);
  },
  /** Where the player's leader is on screen. */

  ads: ADS_ENABLED
};
