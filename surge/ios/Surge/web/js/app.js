// Surge — the app: screens, the battle loop, input and feedback.
import { Store } from './store.js';
import * as Sfx from './audio.js';
import { createFx } from './fx.js';
import { SKINS, UPGRADES, skinById } from './skins.js';
import { levelSpec, levelInfo, dailySpec, fortName } from './levels.js';
import { createBattle, step, launchChampion, autopilot, LANE_W, LANE_H, FORT_Y, CANNON_Y, stats as upStats } from './sim.js';
import { drawBattle, layout, unitSprite, PAL } from './render.js';
import { dailySeed } from './rng.js';
import { ADS_ENABLED } from './ads.js';

const $ = id => document.getElementById(id);
const screens = [...document.querySelectorAll('.screen')];
let current = 'home';
const vibrate = ms => { try { if (Store.settings.haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
const fmt = n => n.toLocaleString('en-US');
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
const setCoins = () => { for (const id of ['coinsHome', 'coinsLevels', 'coinsShop']) $(id).querySelector('b').textContent = fmt(Store.data.coins); };
const starsHtml = n => [0, 1, 2].map(i => `<i class="star ${i < n ? 'on' : ''}"></i>`).join('');
const dpr = () => Math.min(3, window.devicePixelRatio || 1);
function sizeCanvas(cv) { const d = dpr(), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } return [w, h, d]; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// ----- home ------------------------------------------------------------------
function renderHome() {
  setCoins();
  const n = Store.data.unlocked, info = levelInfo(n);
  const tag = $('homeLevelNo');
  tag.textContent = info.boss ? `BOSS · LEVEL ${n}` : `LEVEL ${n}`;
  tag.classList.toggle('boss', !!info.boss);
  $('homeFort').textContent = fortName(n);
  $('homeStars').innerHTML = starsHtml(Store.starsFor(n));
  renderUps(); warmNext();
  const d = dailySeed(), res = Store.dailyFor(d.key), streak = Store.dailyStreak();
  $('dailyBadge').textContent = res && res.won ? 'DONE' : 'DAILY';
  $('dailyBadge').classList.toggle('done', !!(res && res.won));
  $('dailySub').textContent = res ? `${res.won ? 'Taken today' : 'Not taken yet'} · best ${res.best} units${streak > 1 ? ` · ${streak} day streak` : ''}` : 'Same fort for everyone today';
}
function renderUps() {
  const el = $('ups');
  el.innerHTML = UPGRADES.map(u => {
    const l = Store.data.up[u.id], max = l >= u.max, cost = max ? 0 : u.cost(l);
    const cant = !max && Store.data.coins < cost;
    const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
    return `<button class="up ${max ? 'max' : ''} ${cant ? 'cant' : ''}" data-id="${u.id}"><canvas data-icon="${u.id}"></canvas>
      <div class="un">${u.name}</div><div class="ul">${u.label(l)}</div><div class="lv">${pips}</div>
      <div class="uc">${max ? 'MAX' : `<i class="gem"></i>${fmt(cost)}`}</div></button>`;
  }).join('');
  for (const cv of el.querySelectorAll('canvas')) drawUpIcon(cv, cv.dataset.icon);
  for (const b of el.querySelectorAll('.up')) b.addEventListener('click', () => {
    const u = UPGRADES.find(x => x.id === b.dataset.id);
    if (Store.upgrade(u)) { Sfx.buy(); vibrate(25); renderUps(); setCoins(); }
    else { Sfx.nope(); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 200 }); }
  });
}
function drawUpIcon(cv, id) {
  const [w, h, d] = sizeCanvas(cv); const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const skin = skinById(Store.data.skin);
  if (id === 'rate') {
    for (let i = 0; i < 3; i++) { const s = unitSprite(skin, 9); g.globalAlpha = 0.4 + i * 0.3; g.drawImage(s.c, w / 2 - s.S * 1.3 / 2, h - 14 - i * 12 - s.S * 0.6, s.S * 1.3, s.S * 1.3); }
    g.globalAlpha = 1;
  } else if (id === 'armor') {
    const s = unitSprite(skin, 20); g.drawImage(s.c, w / 2 - s.S * 0.85, h / 2 - s.S * 0.85, s.S * 1.7, s.S * 1.7);
    const l = Store.data.up.armor;
    g.fillStyle = '#2EE6D6'; for (let i = 0; i < l; i++) { g.beginPath(); g.arc(w / 2 - (l - 1) * 5 + i * 10, h - 4, 3.2, 0, 7); g.fill(); }
  } else {
    g.fillStyle = PAL.gold; g.strokeStyle = '#B57F00'; g.lineWidth = 1.5;
    const x = w / 2, y = h / 2 + 4;
    g.beginPath(); g.moveTo(x - 15, y + 8); g.lineTo(x - 18, y - 9); g.lineTo(x - 8, y - 1); g.lineTo(x, y - 14); g.lineTo(x + 8, y - 1); g.lineTo(x + 18, y - 9); g.lineTo(x + 15, y + 8); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = PAL.pink; g.beginPath(); g.arc(x, y + 2, 3, 0, 7); g.fill();
  }
}
$('play').addEventListener('click', () => { Sfx.tap(); startLevel(Store.data.unlocked); });
$('daily').addEventListener('click', () => { Sfx.tap(); startDaily(); });

// the home motif: a stream doubling through a gate into a fort
const hero = { t: 0 };
function drawHero(dt) {
  const cv = $('heroArt'); if (!cv.clientWidth) return;
  const [w, h, d] = sizeCanvas(cv); const g = cv.getContext('2d');
  hero.t += dt;
  g.setTransform(d, 0, 0, d, 0, 0);
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#2A2470'); grd.addColorStop(1, '#30297D');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 26) for (let x = (y / 26) % 2 ? 0 : 26; x < w; x += 52) { g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(x, y, 26, 26); }
  // fort
  const fw = 190, fx0 = w / 2 - fw / 2, k = 0.5 + 0.5 * Math.sin(hero.t * 0.6);
  g.fillStyle = PAL.fortD; g.fillRect(fx0, 14, fw, 34);
  g.fillStyle = PAL.fort; g.fillRect(fx0, 10, fw, 9);
  for (let x = fx0; x < fx0 + fw - 6; x += 16) g.fillRect(x, 4, 9, 8);
  g.fillStyle = '#1A1240'; g.beginPath(); g.moveTo(w / 2 - 14, 48); g.lineTo(w / 2 - 14, 38); g.arc(w / 2, 38, 14, Math.PI, 0); g.lineTo(w / 2 + 14, 48); g.fill();
  g.strokeStyle = PAL.pink; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(fx0, 54, fw, 5);
  g.fillStyle = PAL.pink; g.fillRect(fx0, 54, fw * (0.3 + 0.65 * k), 5);
  // gate
  const gy = h * 0.56, gw = 130;
  g.globalAlpha = 0.35; g.fillStyle = PAL.good; rr(g, w / 2 - gw / 2, gy - 12, gw, 24, 6); g.fill(); g.globalAlpha = 1;
  g.strokeStyle = PAL.good; g.lineWidth = 2; rr(g, w / 2 - gw / 2, gy - 12, gw, 24, 6); g.stroke();
  const skin = skinById(Store.data.skin), s = unitSprite(skin, 11);
  const sp = 1.15;
  for (let i = 0; i < 16; i++) {
    const p = ((hero.t * 0.5 + i / 16) % 1);
    const y = h - 30 - p * (h - 96);
    const x = w / 2 + Math.sin(i * 1.7) * 5;
    if (y > gy) g.drawImage(s.c, x - s.S * sp / 2, y - s.S * sp / 2, s.S * sp, s.S * sp);
    else { const sp2 = Math.min(1, (gy - y) / 30) * 16; g.drawImage(s.c, x - sp2 - s.S * sp / 2, y - s.S * sp / 2, s.S * sp, s.S * sp); g.drawImage(s.c, x + sp2 - s.S * sp / 2, y - 3 - s.S * sp / 2, s.S * sp, s.S * sp); }
  }
  g.font = 'italic 900 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = 'rgba(20,15,51,.8)'; g.strokeText('×2', w / 2 + 40, gy + 1); g.fillStyle = '#fff'; g.fillText('×2', w / 2 + 40, gy + 1);
  // cannon
  g.fillStyle = skin.dark; rr(g, w / 2 - 7, h - 34, 14, 22, 4); g.fill();
  g.fillStyle = '#3A3290'; rr(g, w / 2 - 20, h - 16, 40, 16, 8); g.fill();
  g.fillStyle = skin.color; g.beginPath(); g.arc(w / 2, h - 12, 12, Math.PI, 0); g.fill();
}

// ----- levels ----------------------------------------------------------------
function renderLevels() {
  setCoins();
  const top = Math.max(Store.data.unlocked + 8, 24);
  const html = [];
  for (let n = 1; n <= top; n++) {
    const locked = n > Store.data.unlocked, info = levelInfo(n);
    const cls = ['lt', locked ? 'locked' : '', n === Store.data.unlocked ? 'cur' : '', info.boss ? 'boss' : ''].join(' ');
    html.push(`<button class="${cls}" data-n="${n}">${locked ? '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>' : n}${locked ? '' : `<span class="stars">${starsHtml(Store.starsFor(n))}</span>`}</button>`);
  }
  $('levelGrid').innerHTML = html.join('');
  for (const b of $('levelGrid').querySelectorAll('.lt')) b.addEventListener('click', () => {
    const n = +b.dataset.n; if (n > Store.data.unlocked) { Sfx.nope(); return; }
    Sfx.tap(); startLevel(n);
  });
  const cur = $('levelGrid').querySelector('.cur');
  if (cur) requestAnimationFrame(() => { $('levelScroll').scrollTop = Math.max(0, cur.offsetTop - 200); });
}

// ----- squads ----------------------------------------------------------------
function renderShop() {
  setCoins();
  const grid = $('skinGrid');
  grid.innerHTML = SKINS.map(s => {
    const owned = Store.data.owned.includes(s.id), wearing = Store.data.skin === s.id, cant = !owned && Store.data.coins < s.price;
    const label = wearing ? 'IN USE' : owned ? 'USE' : `<i class="gem"></i>${fmt(s.price)}`;
    return `<button class="skin ${owned ? 'owned' : ''} ${wearing ? 'wearing' : ''} ${cant ? 'cant' : ''}" data-id="${s.id}"><canvas data-prev="${s.id}"></canvas><div class="sn">${s.name}</div><div class="sp">${label}</div></button>`;
  }).join('');
  for (const cv of grid.querySelectorAll('canvas')) drawSkinPreview(cv, skinById(cv.dataset.prev));
  for (const b of grid.querySelectorAll('.skin')) b.addEventListener('click', () => {
    const s = skinById(b.dataset.id);
    if (Store.data.owned.includes(s.id)) { Store.wear(s.id); Sfx.tap(); }
    else if (Store.buySkin(s)) { Sfx.buy(); vibrate(30); }
    else { Sfx.nope(); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 220 }); return; }
    renderShop();
  });
}
function drawSkinPreview(cv, s) {
  const [w, h, d] = sizeCanvas(cv); const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  g.fillStyle = '#2A2470'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 20) for (let x = (y / 20) % 2 ? 0 : 20; x < w; x += 40) { g.fillStyle = '#30297D'; g.fillRect(x, y, 20, 20); }
  const big = unitSprite(s, 26), sm = unitSprite(s, 11);
  const pts = [[-40, 26], [-22, 34], [22, 34], [40, 26], [-48, 6], [48, 6], [-30, 14], [30, 14]];
  for (const [dx, dy] of pts) g.drawImage(sm.c, w / 2 + dx - sm.S * 0.8, h / 2 + dy - sm.S * 0.8, sm.S * 1.6, sm.S * 1.6);
  g.drawImage(big.c, w / 2 - big.S * 0.75, h / 2 - big.S * 0.85, big.S * 1.5, big.S * 1.5);
}

// ----- stats -----------------------------------------------------------------
function renderStats() {
  const st = Store.data.stats;
  const items = [['LEVELS WON', Object.keys(Store.data.stars).length], ['STARS', Store.totalStars()], ['BATTLES', st.battles], ['WINS', st.wins],
    ['UNITS SENT', fmt(st.made)], ['ENEMIES DOWN', fmt(st.killed)], ['BIGGEST SURGE', st.peak], ['CHAMPIONS', st.champs],
    ['TIME IN BATTLE', `${Math.floor(st.time / 60)}m`], ['DAILY STREAK', Store.dailyStreak()]];
  $('statGrid').innerHTML = items.map(([k, v]) => `<div class="st"><div class="k">${k}</div><b>${v}</b></div>`).join('');
  const cv = $('histChart'); const [w, h, d] = sizeCanvas(cv); const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const hist = Store.data.history.slice(-20);
  if (!hist.length) { g.fillStyle = '#7D74C4'; g.font = '700 14px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Fight a battle to see it here', w / 2, h / 2); return; }
  const max = Math.max(20, ...hist.map(r => r.made)), bw = w / 20;
  hist.forEach((r, i) => { const bh = Math.max(3, (h - 20) * r.made / max); g.fillStyle = r.won ? PAL.gold : '#4A3F98'; rr(g, i * bw + 2, h - 14 - bh, bw - 4, bh, Math.min(5, (bw - 4) / 2)); g.fill(); });
  g.fillStyle = '#7D74C4'; g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('older', 0, h - 2); g.textAlign = 'right'; g.fillText('latest · gold = won', w, h - 2);
}

// ----- settings --------------------------------------------------------------
function renderSettings() { $('setSound').checked = Store.settings.sound; $('setHaptics').checked = Store.settings.haptics; }
$('setSound').addEventListener('change', e => { Store.setSetting('sound', e.target.checked); Sfx.setEnabled(e.target.checked); Sfx.tap(); });
$('setHaptics').addEventListener('change', e => { Store.setSetting('haptics', e.target.checked); vibrate(20); });
$('resetData').addEventListener('click', () => { $('confirmModal').hidden = false; });
$('confirmNo').addEventListener('click', () => { $('confirmModal').hidden = true; });
$('confirmYes').addEventListener('click', () => { Store.reset(); $('confirmModal').hidden = true; Sfx.setEnabled(true); go('home'); });

// ----- the battle ------------------------------------------------------------
const cv = $('cv'), g = cv.getContext('2d', { alpha: false });
const fx = createFx();
let B = null;
const run = { L: null, W: 0, H: 0, dpr: 1, paused: false, spec: null, skin: null, speed: 1, pid: null, fortDmg: 0, fortDmgT: 0, hint: false, held: 0, slid: 0, lastX: null };

function startLevel(n) { begin(levelSpec(n)); }
let dailyCache = null;
function startDaily() { const d = dailySeed(); if (!dailyCache || dailyCache.key !== d.key) dailyCache = dailySpec(d.seed, d.key); begin(dailyCache); }
// generated levels are checked by a headless play-through before they are
// handed out; do that for the next level while the player is in the menus
function warmNext() { setTimeout(() => { try { levelSpec(Store.data.unlocked); } catch (e) {} }, 400); }
function begin(spec) {
  B = createBattle(spec, Store.data.up);
  run.spec = spec; run.skin = skinById(Store.data.skin); run.paused = false; run.pid = null; run.held = 0; run.slid = 0; run.lastX = null;
  fx.clear();
  go('run'); resize();
  $('fortName').textContent = spec.daily ? `Daily Fort · ${spec.key}` : `${spec.boss ? 'Boss · ' : ''}${fortName(spec.n)} · Level ${spec.n}`;
  $('pauseModal').hidden = true;
  run.hint = !!spec.tutorial; $('hand').hidden = !run.hint;
  $('tip').hidden = true;
  const key = `tip${spec.n}`;
  if (spec.tip && (!Store.tipSeen(key) || spec.tutorial)) { showTip(spec.tip, 5200); Store.markTip(key); }
  banner(spec.daily ? 'DAILY FORT' : spec.boss ? 'BOSS FORT' : `LEVEL ${spec.n}`, true);
  updateHud(true);
}
function showTip(txt, ms) { const el = $('tip'); el.textContent = txt; el.hidden = false; clearTimeout(showTip.t); showTip.t = setTimeout(() => { el.hidden = true; }, ms); }
function banner(txt, small = false, bad = false) {
  const el = $('banner'); el.hidden = false; el.textContent = txt;
  el.className = `banner ${small ? 'small' : ''} ${bad ? 'bad' : ''}`;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(banner.t); banner.t = setTimeout(() => { el.hidden = true; }, small ? 1100 : 1800);
}
function resize() {
  const [w, h, d] = sizeCanvas(cv);
  run.W = w; run.H = h; run.dpr = d;
  // the lane sits under the HUD, as large as the screen allows
  const hud = document.querySelector('.hud .wall-row').getBoundingClientRect().bottom - cv.getBoundingClientRect().top;
  run.L = layout(w, h, Math.max(70, hud + 4), 4);
}
window.addEventListener('resize', () => { if (current === 'run') resize(); });
const toLane = clientX => { const r = cv.getBoundingClientRect(); return (clientX - r.left - run.L.ox) / run.L.scale; };

cv.addEventListener('pointerdown', e => {
  if (!B || B.over || run.paused) return;
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  run.pid = e.pointerId; B.firing = true; B.cannon.tx = toLane(e.clientX); run.lastX = e.clientX;
  e.preventDefault();
});
cv.addEventListener('pointermove', e => {
  if (!B || e.pointerId !== run.pid) return;
  B.cannon.tx = toLane(e.clientX);
  if (run.lastX !== null) run.slid += Math.abs(e.clientX - run.lastX);
  run.lastX = e.clientX;
});
const up = e => { if (B && e.pointerId === run.pid) { B.firing = false; run.pid = null; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
$('champBtn').addEventListener('pointerdown', e => { e.stopPropagation(); if (B && launchChampion(B)) { /* feedback comes from the event */ } else Sfx.nope(); });
$('pauseBtn').addEventListener('click', () => { if (!B || B.over) return; run.paused = true; B.firing = false; $('pauseModal').hidden = false; Sfx.tap(); });
$('resume').addEventListener('click', () => { run.paused = false; $('pauseModal').hidden = true; Sfx.tap(); });
$('restart').addEventListener('click', () => { Sfx.tap(); begin(run.spec); });
$('quit').addEventListener('click', () => { Sfx.tap(); B = null; go('home'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && current === 'run' && B && !B.over) { run.paused = true; B.firing = false; $('pauseModal').hidden = false; } });

let hudSig = '';
function updateHud(force) {
  const k = Math.max(0, B.fortHp / B.fortMax);
  $('fortFill').style.width = `${(k * 100).toFixed(1)}%`;
  $('fortNum').textContent = fmt(Math.ceil(B.fortHp));
  $('unitCount').textContent = B.units.length;
  const sig = B.wallHp + '/' + B.wallMax;
  if (force || sig !== hudSig) {
    hudSig = sig;
    $('pips').innerHTML = Array.from({ length: B.wallMax }, (_, i) => `<i class="${i < B.wallHp ? '' : 'off'}"></i>`).join('');
    $('pips').classList.toggle('low', B.wallHp / B.wallMax <= 0.3);
  }
  const ch = $('champBtn');
  ch.classList.toggle('ready', B.champReady);
  $('champRing').setAttribute('stroke-dashoffset', (106.8 * (1 - (B.champReady ? 1 : B.champ / B.st.champNeed))).toFixed(1));
}

function handleEvents() {
  for (const e of B.events) {
    switch (e.type) {
      case 'fire': Sfx.fire(); break;
      case 'mul': Sfx.mul(e.v); fx.spark(e.x, e.y, PAL.good); if (e.champ) { fx.ring(e.x, e.y, PAL.gold, 40); fx.text(e.x, e.y - 18, `×${e.v}!`, PAL.gold, 18); } break;
      case 'add': Sfx.add(); fx.ring(e.x, e.y, PAL.good, 50); fx.text(e.x, e.y - 22, `+${e.v}`, PAL.good, 18); vibrate(10); break;
      case 'sub': Sfx.sub(); fx.burst(e.x, e.y, PAL.bad, 3, 50, 0.3); break;
      case 'gateBreak': Sfx.gateBreak(); fx.burst(e.x, e.y, PAL.bad, 16, 110); fx.shake(4, 160); fx.text(e.x, e.y - 20, 'BROKEN', '#fff', 13); break;
      case 'kill':
        if (e.kind === 'brute') { Sfx.bruteDown(); fx.burst(e.x, e.y, PAL.enemy, 22, 130, 0.6); fx.shake(6, 220); vibrate(25); }
        else { Sfx.kill(); fx.burst(e.x, e.y, PAL.enemy, 4, 60, 0.35); }
        break;
      case 'clash': if (Math.random() < 0.3) fx.spark(e.x, e.y, '#fff'); break;
      case 'fortHit':
        Sfx.fortHit(); run.fortDmg += e.dmg; fx.spark(e.x, FORT_Y, '#FFD7EA');
        if (e.champ) { fx.shake(9, 300); fx.burst(e.x, FORT_Y, PAL.gold, 24, 150); vibrate(40); }
        break;
      case 'wallHit': Sfx.wallHit(); fx.shake(8, 260); fx.burst(e.x, 566, PAL.bad, 12, 90); vibrate(60); break;
      case 'champReady': Sfx.champReady(); vibrate(15); break;
      case 'champ': Sfx.champ(); fx.shake(5, 200); fx.ring(e.x, CANNON_Y - 20, PAL.gold, 50); break;
      case 'wave': if (e.kind === 'brute') banner(e.n > 1 ? `${e.n} BIG ONES!` : 'BIG ONE!', true, true); else Sfx.wave(); break;
      case 'win': onOver(); break;
      case 'lose': onOver(); break;
    }
  }
  B.events.length = 0;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (current === 'home') drawHero(dt);
  if (current === 'run' && B) tick(dt);
  requestAnimationFrame(frame);
}
function tick(dt) {
  if (!run.paused) {
    const n = run.speed ?? 1;
    for (let i = 0; i < n && !B.over; i++) { step(B, dt); handleEvents(); }
    if (B.firing) run.held += dt;
    // gather fort damage into one floating number every short while
    run.fortDmgT -= dt;
    if (run.fortDmgT <= 0 && run.fortDmg > 0) { fx.text(LANE_W / 2 + (Math.random() - 0.5) * 120, FORT_Y + 16, `-${run.fortDmg}`, '#FFD7EA', 12 + Math.min(10, run.fortDmg / 4)); run.fortDmg = 0; run.fortDmgT = 0.25; }
    fx.update(dt * Math.max(0.0001, n));
    updateHud();
  }
  if (run.hint && run.held > 1.2 && run.slid > 80) { run.hint = false; $('hand').hidden = true; }
  drawBattle(g, B, { W: run.W, H: run.H, dpr: run.dpr, L: run.L, t: performance.now() / 1000, skin: run.skin, fx, shake: fx.offset() });
}
requestAnimationFrame(frame);

// ----- result ----------------------------------------------------------------
function onOver() {
  const r = B.result, spec = B.spec;
  B.firing = false;
  const { firstClear } = Store.record(spec, r);
  let coins;
  if (spec.daily) {
    const d = Store.dailyFor(spec.key);
    coins = r.won ? 30 : Math.floor(10 * (1 - r.fortLeft / r.fortMax));
    if (r.won && !d.rewarded) { coins += 100; Store.markDailyReward(spec.key); }
  } else if (r.won) coins = 20 + spec.n * 3 + r.stars * 8 + (firstClear ? 30 : 0);
  else coins = Math.floor((1 - r.fortLeft / r.fortMax) * (8 + spec.n));
  Store.addCoins(coins); r.coins = coins;
  if (r.won) { banner('FORT DOWN!'); Sfx.win(); vibrate([30, 50, 30, 50, 60]); for (let i = 0; i < 6; i++) setTimeout(() => fx.burst(80 + Math.random() * 200, 30 + Math.random() * 40, [PAL.gold, PAL.pink, PAL.good][i % 3], 26, 180, 0.9), i * 120); fx.shake(12, 500); }
  else { banner('WALL BROKEN', false, true); Sfx.lose(); vibrate(200); fx.shake(10, 400); }
  setTimeout(() => showResult(r, spec), 1700);
}
function showResult(r, spec) {
  if (current !== 'run') return;
  go('result');
  $('rKicker').textContent = spec.daily ? `DAILY FORT · ${spec.key}` : `LEVEL ${spec.n} · ${fortName(spec.n).toUpperCase()}`;
  const t = $('rTitle'); t.textContent = r.won ? 'VICTORY' : 'DEFEAT'; t.classList.toggle('bad', !r.won);
  $('rStars').innerHTML = r.won ? [0, 1, 2].map(i => `<i class="star ${i < r.stars ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.18}s"></i>`).join('') : '';
  $('rLine').textContent = r.won ? (r.stars === 3 ? 'Flawless: your wall barely got touched' : `Wall left: ${r.wallLeft} of ${r.wallMax}`) : `The fort had ${fmt(Math.ceil(r.fortLeft))} of ${fmt(r.fortMax)} left`;
  $('rMade').textContent = fmt(r.made); $('rPeak').textContent = r.peak; $('rKilled').textContent = r.killed; $('rTime').textContent = `${Math.round(r.time)}s`;
  const el = $('rCoins'); let shown = 0; el.textContent = '+0';
  const iv = setInterval(() => { shown = Math.min(r.coins, shown + Math.max(1, Math.ceil(r.coins / 18))); el.textContent = `+${shown}`; Sfx.coin(shown % 5); if (shown >= r.coins) clearInterval(iv); }, 45);
  // a useful pointer after a loss: the cheapest upgrade you can afford now
  let hint = '';
  if (!r.won) {
    const can = UPGRADES.filter(u => Store.data.up[u.id] < u.max).map(u => ({ u, c: u.cost(Store.data.up[u.id]) })).filter(x => x.c <= Store.data.coins).sort((a, b) => a.c - b.c)[0];
    hint = can ? `Tip: you can afford ${can.u.name} on the Battle screen.` : 'Tip: aim the stream through the biggest blue gate.';
  }
  $('rHint').textContent = hint;
  warmNext();
  const next = $('rNext');
  if (spec.daily) { next.textContent = r.won ? 'HOME' : 'TRY AGAIN'; next.onclick = () => { Sfx.tap(); r.won ? go('home') : startDaily(); }; }
  else if (r.won) { next.textContent = 'NEXT LEVEL'; next.onclick = () => { Sfx.tap(); startLevel(spec.n + 1); }; }
  else { next.textContent = 'TRY AGAIN'; next.onclick = () => { Sfx.tap(); startLevel(spec.n); }; }
  const showRetry = r.won && !spec.daily;
  $('rRetry').style.display = showRetry ? '' : 'none';
  $('rShare').parentElement.style.gridTemplateColumns = showRetry ? '' : '1fr';
  $('rRetry').onclick = () => { Sfx.tap(); startLevel(spec.n); };
  $('rShare').onclick = () => share(r, spec);
  setCoins();
}
$('rHome').addEventListener('click', () => { Sfx.tap(); B = null; go('home'); });
async function share(r, spec) {
  const what = spec.daily ? `Daily Fort ${spec.key}` : `Level ${spec.n}`;
  const text = `Surge · ${what}: ${r.won ? `fort down in ${Math.round(r.time)}s` : 'the fort held'} · ${fmt(r.made)} units sent, biggest surge ${r.peak}.`;
  try { if (navigator.share) { await navigator.share({ text }); return; } await navigator.clipboard.writeText(text); showTip('Copied', 1200); } catch (e) {}
}

// ----- boot and test hooks ---------------------------------------------------
go('home');
window.__game = {
  go, startLevel, startDaily,
  get state() { return Store.data; },
  get battle() { return B; },
  get screen() { return current; },
  set speed(v) { run.speed = v; },
  /** What the autopilot would do now: lane x, fire, champion. */
  aiMove() { return B && !B.over ? autopilot(B) : null; },
  /** Lane coordinates to screen coordinates. */
  toScreen(x, y) { const r = cv.getBoundingClientRect(); return [r.left + run.L.ox + x * run.L.scale, r.top + run.L.oy + y * run.L.scale]; },
  ads: ADS_ENABLED
};
