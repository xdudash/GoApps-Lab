// Keepfall — the app: screens, the turn loop, aiming, feedback and rewards.
// The rules of the field live in world.js, the opposing lord in ai.js and
// the drawing in render.js.
import { COLS, ROWS, GROUND, UNITS, unitById, BANNERS, bannerById, levelDef, dailyDef, MAX_ROUNDS } from './data.js';
import { createField, fire, tick, busy, endRound, launcher, keepCenter, settle } from './world.js';
import { decide, solve } from './ai.js';
import { drawField, drawShots, drawAim, unitIcon, buildSprites } from './render.js';
import { mulberry32, dailySeed, hash } from './rng.js';
import { Store } from './store.js';
import * as Snd from './audio.js';
import { ADS_ENABLED } from './ads.js';
import { verifiedDaily, windFor } from './daily.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TABBED = ['home', 'map', 'armory', 'stats', 'settings'];
const NO_REST = ['catapult', 'volley'];
const PREVIEW_T = 0.55;         // seconds of flight shown by the aiming dots

let screen = 'home', M = null, lastResult = null, draftFor = null;
const state = { get screen() { return screen; }, timeScale: 1 };

/* ================================================================ screens */
function go(name) {
  screen = name;
  qsa('.screen').forEach(s => {
    s.classList.toggle('active', s.dataset.screen === name);
    s.classList.toggle('tabbed', TABBED.includes(s.dataset.screen));
  });
  $('tabs').classList.toggle('hide', !TABBED.includes(name));
  qsa('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'home') { renderHome(); startDemo(); } else stopDemo();
  if (name === 'map') renderRealm();
  if (name === 'armory') renderArmory();
  if (name === 'stats') renderStats();
  qsa('.coinsTxt').forEach(e => e.textContent = Store.s.coins);
}
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1800);
}
function buzz(p) { if (Store.s.settings.haptics === false || !navigator.vibrate) return; try { navigator.vibrate(p); } catch (e) {} }
const windWord = w => Math.abs(w) < 0.25 ? 'calm' : `${Math.abs(w).toFixed(1)}`;

/* ------------------------------------------------------------------ home */
function renderHome() {
  const n = Store.s.level, def = levelDef(n);
  $('campK').textContent = `CAMPAIGN · BATTLE ${n}`;
  $('campV').textContent = def.lord;
  $('homeStars').textContent = Store.starCount();
  $('homeWins').textContent = Store.s.stats.won;
  const d = dailySeed(), done = Store.dailyResult(d.key);
  $('playDaily').classList.toggle('done', !!done);
  $('dailyT').textContent = done ? (done.won ? `Toppled in ${done.shots} shot${done.shots === 1 ? '' : 's'}` : 'The keep held today') : 'Topple today’s keep';
  $('dailyS').textContent = done ? 'A new castle tomorrow' : 'Same castle and wind for everyone · 8 shots';
  $('dailySeal').textContent = done ? (done.stars ? '★'.repeat(done.stars) : 'DONE') : 'GO';
}

/* A real siege between two lords plays on the home screen: the same engine,
   the same aiming, a cropped camera on the field. */
let demo = null, demoRaf = null;
function newDemo() {
  const n = 1 + Math.floor(Math.random() * 10);
  const def = { ...levelDef(n), seed: (Math.random() * 1e9) >>> 0 };
  const f = createField(def, { myBanner: Store.s.banner, myKeep: 10 });
  return { f, def, rng: mulberry32(def.seed), side: 0, wait: 1.2, parts: [], swing: [0, 0], end: 0 };
}
function startDemo() {
  stopDemo();
  demo = newDemo();
  const cv = $('homeArt'), c = cv.getContext('2d');
  let last = performance.now();
  const frame = ts => {
    const r = cv.getBoundingClientRect();
    if (r.width) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
      const D = demo, f = D.f;
      if (!busy(f)) {
        D.wait -= dt;
        if (D.end) { D.end -= dt; if (D.end <= 0) demo = newDemo(); }
        else if (!f.keeps[0].alive || !f.keeps[1].alive) D.end = 1.6;
        else if (D.wait <= 0) {
          f.wind = (D.rng() * 2 - 1) * 3;
          const pool = D.side === 0 ? ['catapult', 'bomb', 'cluster', 'volley'] : D.def.units.concat('catapult');
          const d = decide(f, D.side, pool, 2.2, D.rng, 1);
          fire(f, D.side, d.unitId, d.angle, d.power);
          D.swing[D.side] = 1; D.side = 1 - D.side; D.wait = 1.5;
        }
      }
      for (let k = 0; k < 2; k++) tick(f, dt / 2);
      for (const e of f.events) spawnFx(D.parts, e, null);
      f.events.length = 0;
      D.swing = D.swing.map(s => Math.max(0, s - dt * 3));
      const L = view(r.width, r.height, 0, ROWS - 19, COLS, 19);
      drawField(c, L, f, { t: ts / 1000, dpr, swing: D.swing });
      drawParts(c, L, D.parts, dt);
      drawShots(c, L, f, { t: ts / 1000 });
    }
    demoRaf = requestAnimationFrame(frame);
  };
  demoRaf = requestAnimationFrame(frame);
}
function stopDemo() { if (demoRaf) cancelAnimationFrame(demoRaf); demoRaf = null; }

/** Camera onto the field: show cols [c0, c0+cols) and rows [r0, r0+rows). */
function view(w, h, c0, r0, cols, rows) {
  const cs = Math.min(w / cols, h / rows);
  return { cs, ox: (w - cols * cs) / 2 - c0 * cs, oy: h - rows * cs - r0 * cs, w, h };
}

/* ----------------------------------------------------------------- realm */
function renderRealm() {
  const host = $('realm');
  const top = Math.max(Store.s.level + 4, 12);
  let html = '';
  for (let n = top; n >= 1; n--) {
    const def = levelDef(n), st = Store.s.stars[n] || 0;
    const cls = n === Store.s.level ? 'cur' : n > Store.s.level ? 'locked' : '';
    const right = n % 2 === 0;
    html += `<button class="fort ${cls}${right ? ' r' : ''}" data-level="${n}" style="${right ? 'margin-right:8%' : 'margin-left:8%'}">
      <div class="fi">${n}</div><div><div class="ft">${def.lord}</div>
      <div class="fs">Keep ${def.keep} · ${def.units.map(u => unitById(u).name).join(', ')}</div>
      <div class="st">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}"></i>`).join('')}</div></div></button>`;
  }
  host.innerHTML = html;
  host.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
    const n = +b.dataset.level;
    if (n > Store.s.level) { Snd.deny(); toast('Win the battle before it first'); return; }
    Snd.tap(); openDraft(n);
  });
  const cur = host.querySelector('.fort.cur');
  if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 0);
}

/* ---------------------------------------------------------------- armory */
let armSeg = 'units';
function renderArmory() {
  qsa('#armSeg button').forEach(b => b.classList.toggle('on', b.dataset.seg === armSeg));
  const host = $('armList');
  if (armSeg === 'units') {
    host.innerHTML = UNITS.map(u => {
      const own = Store.hasUnit(u.id), poor = !own && Store.s.coins < u.cost;
      return `<button class="item${own ? ' own' : ''}${poor ? ' poor' : ''}" data-unit="${u.id}"><canvas data-icon="${u.id}"></canvas>
        <div class="it"><div class="in">${u.name}</div><div class="id">${u.blurb}${u.cd ? ` Rests ${u.cd} turn${u.cd > 1 ? 's' : ''} after use.` : ''}</div></div>
        <div class="ip">${own ? 'IN ARMORY' : `<i class="coin"></i>${u.cost}`}</div></button>`;
    }).join('');
    host.querySelectorAll('canvas[data-icon]').forEach(cv => unitIcon(cv, cv.dataset.icon));
    host.querySelectorAll('[data-unit]').forEach(b => b.onclick = () => {
      const u = unitById(b.dataset.unit);
      if (Store.hasUnit(u.id)) { Snd.tap(); toast(`${u.name} is ready for the draft`); return; }
      if (!Store.spend(u.cost)) { Snd.deny(); toast(`${u.cost - Store.s.coins} more coins needed`); return; }
      Store.addUnit(u.id); Snd.buy(); buzz(20); toast(`${u.name} joins your armory`);
      renderArmory(); qsa('.coinsTxt').forEach(e => e.textContent = Store.s.coins);
    });
  } else {
    host.innerHTML = BANNERS.map(b => {
      const own = Store.hasBanner(b.id), on = Store.s.banner === b.id, poor = !own && Store.s.coins < b.price;
      return `<button class="item${own ? ' own' : ''}${on ? ' on' : ''}${poor ? ' poor' : ''}" data-banner="${b.id}">
        <div class="swatch" style="background:${b.main}"></div>
        <div class="it"><div class="in">${b.name}</div><div class="id">Roofs, keep banner, flag and shot trail.</div></div>
        <div class="ip">${on ? 'FLYING' : own ? 'RAISE' : `<i class="coin"></i>${b.price}`}</div></button>`;
    }).join('');
    host.querySelectorAll('[data-banner]').forEach(el => el.onclick = () => {
      const b = bannerById(el.dataset.banner);
      if (Store.hasBanner(b.id)) { Store.setBanner(b.id); Snd.select(); renderArmory(); return; }
      if (!Store.spend(b.price)) { Snd.deny(); toast(`${b.price - Store.s.coins} more coins needed`); return; }
      Store.addBanner(b.id); Store.setBanner(b.id); Snd.buy(); buzz(20); toast(`The ${b.name} banner flies`);
      renderArmory(); qsa('.coinsTxt').forEach(e => e.textContent = Store.s.coins);
    });
  }
}

/* ----------------------------------------------------------------- stats */
function renderStats() {
  const S = Store.s.stats;
  histChart($('histChart'), S.history.slice(-20));
  const rows = (t, list) => `<div class="kicker" style="margin-bottom:4px">${t}</div>` + list.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
  $('statA').innerHTML = rows('BATTLES', [['Fought', S.played], ['Won', S.won], ['Lost', S.lost],
    ['Best win streak', S.bestStreak], ['Quickest win', S.bestRounds ? `${S.bestRounds} round${S.bestRounds > 1 ? 's' : ''}` : '—']]);
  $('statB').innerHTML = rows('THE REALM', [['Next battle', Store.s.level], ['Stars', Store.starCount()], ['Shots fired', S.shots],
    ['Blocks broken', S.broken], ['Daily sieges', Store.dailyCount()], ['Day streak', Store.streakDays()]]);
}
function histChart(cv, list) {
  const w = cv.clientWidth || 320, h = 110, dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  if (!list.length) { c.fillStyle = '#7A6450'; c.font = '700 13px system-ui'; c.textAlign = 'center'; c.fillText('No battles yet', w / 2, h / 2); return; }
  const max = Math.max(8, ...list.map(x => x.broken));
  const bw = (w - 8) / 20;
  list.forEach((x, i) => {
    const bh = Math.max(6, (h - 18) * x.broken / max);
    c.fillStyle = x.won ? '#3E9D5E' : '#C9B08A';
    c.beginPath(); c.roundRect ? c.roundRect(4 + i * bw + 2, h - 14 - bh, bw - 4, bh, 4) : c.rect(4 + i * bw + 2, h - 14 - bh, bw - 4, bh); c.fill();
  });
  c.fillStyle = '#7A6450'; c.font = '700 10px system-ui'; c.textAlign = 'left';
  c.fillText('blocks broken · green = won', 4, h - 2);
}

/* ================================================================== draft */
function openDraft(n) {
  const def = levelDef(n);
  draftFor = n;
  $('draftTitle').textContent = `Battle ${n}`;
  $('foeName').textContent = def.lord;
  $('foeSub').textContent = `Keep ${def.keep} · Wind ${def.wind ? 'up to ' + def.wind : 'calm'}`;
  $('foeUnits').innerHTML = def.units.map(u => `<canvas data-icon="${u}" title="${unitById(u).name}"></canvas>`).join('');
  let pick = Store.s.squad.filter(id => Store.hasUnit(id)).slice(0, 3);
  for (const id of Store.s.units) if (pick.length < 3 && !pick.includes(id)) pick.push(id);
  const render = () => {
    $('draftList').innerHTML = UNITS.map(u => {
      const own = Store.hasUnit(u.id), on = pick.includes(u.id);
      return `<button class="dcard${on ? ' on' : ''}${own ? '' : ' locked'}" data-d="${u.id}"><canvas data-icon="${u.id}"></canvas>
        <div class="dn">${u.name}</div><div class="dd">${own ? (u.cd ? `rests ${u.cd}` : 'every turn') : `${u.cost} coins`}</div></button>`;
    }).join('');
    qsa('#draftList canvas[data-icon]').forEach(cv => unitIcon(cv, cv.dataset.icon));
    const ok = pick.length === 3 && pick.some(id => NO_REST.includes(id));
    $('draftGo').disabled = !ok;
    $('draftNote').textContent = pick.length < 3 ? `Pick ${3 - pick.length} more.` :
      ok ? pick.map(id => unitById(id).name).join(' · ') : 'Bring a Catapult or Archers: they never need to rest.';
    qsa('#draftList [data-d]').forEach(b => b.onclick = () => {
      const id = b.dataset.d;
      if (!Store.hasUnit(id)) { Snd.deny(); toast('Recruit it in the Armory first'); return; }
      Snd.select();
      if (pick.includes(id)) pick = pick.filter(x => x !== id);
      else if (pick.length < 3) pick.push(id);
      else { pick.shift(); pick.push(id); }
      render();
    });
  };
  draftPick = () => pick;
  go('draft');
  render();
  qsa('#foeUnits canvas').forEach(cv => unitIcon(cv, cv.dataset.icon));
  drawFoe(def);
}
let draftPick = () => [];
function drawFoe(def) {
  const cv = $('foeArt'); const r = cv.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const f = createField(def, { myBanner: Store.s.banner });
  const L = view(r.width, r.height, COLS - 10, GROUND - 10, 10, 13);
  drawField(c, L, f, { t: 0.5, dpr });
}

/* ================================================================= battle */
function startCampaign(n, squad) {
  const def = levelDef(n);
  Store.setSquad(squad);
  begin({ kind: 'campaign', n, def, squad });
}
function startDaily() {
  const d = dailySeed();
  if (Store.dailyResult(d.key)) { toast('Today’s siege is done — a new keep tomorrow'); return; }
  const def = verifiedDaily(d.seed);
  begin({ kind: 'daily', key: d.key, def, squad: def.units });
}

function begin(o) {
  Snd.unlock(); Snd.setEnabled(Store.s.settings.sound !== false);
  Store.markDay();
  const f = createField(o.def, { myBanner: Store.s.banner, myKeep: o.def.myKeep || 10 });
  const cv = $('cv');
  M = { ...o, f, cv, c: cv.getContext('2d'), L: null, phase: 'intro', timer: 0.9, sel: 0, cds: [{}, {}],
        rng: mulberry32(hash('ai' + o.def.seed)), windRng: windFor(o.def),
        parts: [], floats: [], shake: 0, swing: [0, 0], aim: null, shots: [0, 0], ai: null, over: false, t: 0, hitstop: 0,
        coach: !Store.s.onboarded && o.kind === 'campaign' && o.n === 1, paused: false };
  M.f.wind = o.kind === 'campaign' && o.n === 1 ? 0 : nextWind();
  go('battle');
  resize();
  $('hudMeName').textContent = 'You';
  $('hudFoeName').textContent = o.def.lord;
  $('coach').hidden = true;
  $('pauseLayer').hidden = true;
  renderTray();
  hud();
  banner(o.kind === 'daily' ? 'DAILY SIEGE' : o.def.lord, o.kind === 'daily' ? `Topple the keep in ${o.def.shots} shots or fewer` : `Battle ${o.n} · topple the keep`, true);
  M.last = performance.now();
  requestAnimationFrame(loop);
}
function nextWind() {
  const W = M.def.wind || 0;
  return Math.round((M.windRng() * 2 - 1) * W * 2) / 2;
}

function renderTray() {
  const tray = $('tray');
  tray.innerHTML = M.squad.map((id, i) => {
    const u = unitById(id), cd = M.cds[0][id] || 0;
    return `<button class="ucard${i === M.sel ? ' on' : ''}${cd > 0 ? ' rest' : ''}" data-i="${i}"><canvas data-icon="${id}"></canvas>
      <div class="un">${u.name}</div>${cd > 0 ? `<span class="cd">${cd}</span>` : ''}</button>`;
  }).join('');
  tray.querySelectorAll('canvas[data-icon]').forEach(cv => unitIcon(cv, cv.dataset.icon));
  tray.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, id = M.squad[i];
    if ((M.cds[0][id] || 0) > 0) { Snd.deny(); toast(`${unitById(id).name} rests ${M.cds[0][id]} more turn${M.cds[0][id] > 1 ? 's' : ''}`); return; }
    M.sel = i; Snd.select(); renderTray();
  });
  tray.classList.toggle('off', M.phase !== 'aim');
}
function ensureReady() {
  const id = M.squad[M.sel];
  if ((M.cds[0][id] || 0) > 0) {
    const i = M.squad.findIndex(x => !(M.cds[0][x] > 0));
    if (i >= 0) M.sel = i;
  }
}

function beginTurn(side) {
  if (side === 0) {
    M.phase = 'aim'; ensureReady();
    if (M.coach) $('coach').hidden = false;
    banner('YOUR SHOT', M.kind === 'daily' ? `Shot ${M.shots[0] + 1} of ${M.def.shots}` : '', true);
    Snd.turn(true);
  } else {
    M.phase = 'ai-think'; M.timer = 0.55;
    banner(M.def.lord.toUpperCase(), 'takes aim…', false);
    Snd.turn(false);
  }
  renderTray(); hud();
}

function loop(ts) {
  if (!M || screen !== 'battle') return;
  const raw = Math.min(0.05, (ts - M.last) / 1000); M.last = ts;
  if (!M.paused) update(raw * state.timeScale);
  draw(raw);
  requestAnimationFrame(loop);
}

function update(dt) {
  M.t += dt;
  if (M.hitstop > 0) { M.hitstop -= dt; dt *= 0.15; }
  const f = M.f;
  const steps = Math.ceil(dt / (1 / 60));
  for (let k = 0; k < steps; k++) tick(f, dt / steps);
  for (const e of f.events) onEvent(e);
  f.events.length = 0;
  M.swing = M.swing.map(s => Math.max(0, s - dt * 3));
  switch (M.phase) {
    case 'intro':
      M.timer -= dt; if (M.timer <= 0) beginTurn(0); break;
    case 'ai-think':
      M.timer -= dt;
      if (M.timer <= 0) {
        const ready = M.def.units.filter(id => !(M.cds[1][id] > 0));
        const d = decide(f, 1, ready.length ? ready : ['catapult'], M.def.err, M.rng, Math.min(1, 0.5 + M.n * 0.06));
        M.ai = d; M.phase = 'ai-aim'; M.timer = 0.75;
      }
      break;
    case 'ai-aim': {
      M.timer -= dt;
      const k = 1 - Math.max(0, M.timer) / 0.75, e = 1 - Math.pow(1 - k, 3);
      M.aim = { side: 1, unit: M.ai.unitId, angle: M.ai.angle, power: M.ai.power * e };
      if (M.timer <= 0) {
        M.aim = null;
        shoot(1, M.ai.unitId, M.ai.angle, M.ai.power);
      }
      break;
    }
    case 'resolve':
      if (!busy(f)) { M.timer -= dt; if (M.timer <= 0) afterShot(M.shooter); } else M.timer = 0.5;
      break;
    case 'roundend':
      if (!busy(f)) { M.timer -= dt; if (M.timer <= 0) { if (!checkEnd()) beginTurn(0); } } else M.timer = 0.35;
      break;
  }
}

function shoot(side, unitId, angle, power) {
  const u = unitById(unitId);
  M.cds[side][unitId] = u.cd ? u.cd + 1 : 0;
  M.shots[side]++;
  fire(M.f, side, unitId, angle, power);
  M.shooter = side; M.phase = 'resolve'; M.timer = 0.5;
  renderTray();
}

function afterShot(side) {
  if (checkEnd()) return;
  if (M.kind === 'daily') {
    if (M.shots[0] >= M.def.shots) { finish(false); return; }
    roundEnd(); return;
  }
  if (side === 0) beginTurn(1); else roundEnd();
}
function roundEnd() {
  const f = M.f;
  const drag = M.kind === 'campaign' && f.round >= MAX_ROUNDS;
  endRound(f, drag);
  if (drag && f.round === MAX_ROUNDS + 1) banner('THE SIEGE DRAGS ON', 'Both keeps now crumble every round', false);
  for (const s of [0, 1]) for (const k in M.cds[s]) M.cds[s][k] = Math.max(0, M.cds[s][k] - 1);
  f.wind = nextWind();
  M.phase = 'roundend'; M.timer = 0.3;
  renderTray(); hud();
}
function checkEnd() {
  const K = M.f.keeps;
  if (!K[1].alive) { finish(true); return true; }
  if (!K[0].alive) { finish(false); return true; }
  return false;
}

/* --------------------------------------------------------------- effects */
const MATCOL = { wood: ['#D99A5B', '#A86A33'], stone: ['#B9B4AA', '#8E887D'], iron: ['#7F90A8', '#56637A'], dirt: ['#A9724A', '#7D512F'], keep: ['#EFE4CF', '#F3C64B'] };
function spawnFx(parts, e, m) {
  const rnd = Math.random;
  if (e.type === 'break') {
    const cols = MATCOL[e.m] || MATCOL.stone;
    for (let i = 0; i < (e.m === 'dirt' ? 3 : 6); i++)
      parts.push({ x: e.x + (rnd() - 0.5) * 0.6, y: e.y + (rnd() - 0.5) * 0.6, vx: (rnd() - 0.5) * 9, vy: -rnd() * 10 - 2, life: 1 + rnd() * 0.6, age: 0,
                   col: cols[i % 2], size: 0.22 + rnd() * 0.25, rot: rnd() * 6, vr: (rnd() - 0.5) * 14, kind: 'chunk' });
  } else if (e.type === 'boom') {
    for (let i = 0; i < 14 + e.R * 6; i++) {
      const a = rnd() * 6.283, s = rnd() * 8 * e.R;
      parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, life: 0.5 + rnd() * 0.5, age: 0,
                   col: i % 3 ? 'rgba(240,230,210,.9)' : (e.kind === 'fire' ? '#FF7A2E' : '#FFD34D'), size: 0.35 + rnd() * 0.5, kind: 'dust' });
    }
    parts.push({ x: e.x, y: e.y, life: 0.22, age: 0, R: e.R, kind: 'flash' });
  } else if (e.type === 'land' && e.fall >= 1) {
    for (let i = 0; i < Math.min(16, 4 + e.n); i++)
      parts.push({ x: e.x + (rnd() - 0.5) * 3, y: e.y + 0.4, vx: (rnd() - 0.5) * 5, vy: -rnd() * 2, life: 0.6 + rnd() * 0.4, age: 0, col: 'rgba(235,220,195,.85)', size: 0.4 + rnd() * 0.4, kind: 'dust' });
  } else if (e.type === 'ignite' || e.type === 'build' || e.type === 'split') {
    for (let i = 0; i < 10; i++)
      parts.push({ x: e.x, y: e.y, vx: (rnd() - 0.5) * 7, vy: -rnd() * 7, life: 0.6, age: 0, col: e.type === 'ignite' ? '#FFB13D' : e.type === 'build' ? '#F3E2B8' : '#FFFFFF', size: 0.25, kind: 'dust' });
  }
}
function onEvent(e) {
  spawnFx(M.parts, e, M);
  switch (e.type) {
    case 'fire': M.swing[e.side] = 1; Snd.launch(e.unit); if (e.side === 0) buzz(12); break;
    case 'boom': M.shake = Math.max(M.shake, 3 + e.R * 2.6); Snd.boom(e.R / 2); buzz(e.R > 2 ? 40 : 20); break;
    case 'break': if (!M.knockAt || M.t - M.knockAt > 0.05) { Snd.knock(e.m); M.knockAt = M.t; } break;
    case 'keep': {
      M.floats.push({ x: e.x, y: e.y - 0.6, text: `−${e.dmg}`, life: 1.1, age: 0, foe: e.side === 1 });
      M.hitstop = 0.09; M.shake = Math.max(M.shake, 7);
      Snd.knock('keep'); buzz(e.side === 0 ? [40, 30, 40] : 30);
      const el = $(e.side === 0 ? 'hpMe' : 'hpFoe').parentElement;
      el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
      hud();
      break;
    }
    case 'topple': M.shake = 16; Snd.boom(2); buzz([60, 40, 120]); hud(); break;
    case 'land': if (e.fall >= 1 && e.n >= 2) { Snd.thud(e.n); M.shake = Math.max(M.shake, Math.min(9, 2 + e.n * 0.4)); } break;
    case 'bounce': Snd.bounce(); break;
    case 'split': Snd.split(); break;
    case 'build': Snd.build(); break;
    case 'ignite': Snd.fire(); break;
    case 'arrow': if (!M.knockAt || M.t - M.knockAt > 0.05) { Snd.knock(e.m === 'wood' ? 'wood' : 'stone'); M.knockAt = M.t; } break;
    case 'ram': Snd.knock(e.m === 'iron' ? 'iron' : 'stone'); M.shake = Math.max(M.shake, 4); break;
    case 'drag': hud(); break;
  }
}

/* ------------------------------------------------------------------ draw */
function draw(dt) {
  const L = M.L; if (!L) return;
  const c = M.c, t = performance.now() / 1000;
  c.save();
  if (M.shake > 0.3) { c.translate((Math.random() - 0.5) * M.shake, (Math.random() - 0.5) * M.shake); M.shake *= Math.pow(0.004, dt); }
  drawField(c, L, M.f, { t, dpr: M.dpr, swing: M.swing, aim: M.aim });
  if (M.aim) drawAim(c, L, M.f, M.aim, PREVIEW_T);
  drawParts(c, L, M.parts, dt);
  drawShots(c, L, M.f, { t });
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = M.floats.length - 1; i >= 0; i--) {
    const fl = M.floats[i]; fl.age += dt;
    if (fl.age > fl.life) { M.floats.splice(i, 1); continue; }
    const x = L.ox + fl.x * L.cs, y = L.oy + (fl.y - fl.age * 1.6) * L.cs;
    c.globalAlpha = 1 - Math.pow(fl.age / fl.life, 2);
    c.font = `900 ${Math.round(L.cs * 2)}px ui-rounded, system-ui, sans-serif`;
    c.lineWidth = 4; c.strokeStyle = '#3A2A1E'; c.strokeText(fl.text, x, y);
    c.fillStyle = fl.foe ? '#FFD34D' : '#FF6B5B'; c.fillText(fl.text, x, y);
  }
  c.globalAlpha = 1;
  c.restore();
}
function drawParts(c, L, parts, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.age += dt;
    if (p.age > p.life) { parts.splice(i, 1); continue; }
    const k = p.age / p.life;
    if (p.kind === 'flash') {
      c.globalAlpha = 1 - k; c.fillStyle = '#FFF6D0';
      c.beginPath(); c.arc(L.ox + p.x * L.cs, L.oy + p.y * L.cs, L.cs * p.R * (0.6 + k * 0.8), 0, 7); c.fill();
      continue;
    }
    p.vy += (p.kind === 'chunk' ? 30 : 3) * dt;
    if (p.kind === 'dust') { p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const x = L.ox + p.x * L.cs, y = L.oy + p.y * L.cs, s = p.size * L.cs;
    c.globalAlpha = p.kind === 'dust' ? (1 - k) * 0.85 : Math.min(1, (1 - k) * 2);
    c.fillStyle = p.col;
    if (p.kind === 'chunk') {
      p.rot += p.vr * dt;
      c.save(); c.translate(x, y); c.rotate(p.rot); c.fillRect(-s / 2, -s / 2, s, s); c.restore();
    } else { c.beginPath(); c.arc(x, y, s * (1 + k), 0, 7); c.fill(); }
  }
  c.globalAlpha = 1;
}

function hud() {
  if (!M) return;
  const K = M.f.keeps;
  $('hpMe').style.width = (K[0].hp / K[0].max * 100) + '%';
  $('hpFoe').style.width = (K[1].hp / K[1].max * 100) + '%';
  $('hpMeN').textContent = `Keep ${K[0].hp}/${K[0].max}`;
  $('hpFoeN').textContent = `Keep ${K[1].hp}/${K[1].max}`;
  const w = M.f.wind;
  $('windArrow').style.transform = `scaleX(${w < 0 ? -1 : 1})`;
  $('windArrow').style.opacity = Math.abs(w) < 0.25 ? 0.2 : 1;
  $('windTxt').textContent = windWord(w);
  $('rnd').textContent = M.kind === 'daily' ? `SHOT ${Math.min(M.shots[0] + 1, M.def.shots)}/${M.def.shots}` : `ROUND ${M.f.round}`;
}
function banner(big, small, mine) {
  const el = $('tbanner');
  el.className = 'tbanner' + (mine ? '' : ' foe');
  el.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`;
  void el.offsetWidth; el.classList.add('on');
}

/* ---------------------------------------------------------------- finish */
function finish(won) {
  if (M.over) return;
  M.over = true; M.phase = 'over';
  const f = M.f, myHp = f.keeps[0].hp / f.keeps[0].max;
  let stars = 0, coins = 0;
  if (M.kind === 'daily') {
    stars = won ? (M.shots[0] <= 3 ? 3 : M.shots[0] <= 5 ? 2 : 1) : 0;
    coins = won ? 30 + stars * 15 : 10;
    Store.setDaily(M.key, { won, shots: M.shots[0], stars });
  } else {
    stars = won ? (myHp >= 0.7 ? 3 : myHp >= 0.35 ? 2 : 1) : 0;
    const prev = Store.levelResult(M.n, stars);
    coins = won ? 25 + stars * 10 + Math.max(0, stars - prev) * 15 : 6 + Math.floor(f.stats[0].broken / 4);
  }
  Store.match({ won, rounds: f.round, shots: M.shots[0], broken: f.stats[0].broken });
  Store.addCoins(coins);
  lastResult = { kind: M.kind, n: M.n, won, stars, coins, rounds: f.round, shots: M.shots[0], broken: f.stats[0].broken,
                 dealt: f.stats[0].dealt, myHp: f.keeps[0].hp, myMax: f.keeps[0].max, lord: M.def.lord, key: M.key, par: M.def.reference };
  if (won) { Snd.win(); buzz([40, 40, 40, 40, 120]); banner('THE KEEP FALLS!', '', true); }
  else { Snd.lose(); buzz([120, 60, 200]); banner(M.kind === 'daily' ? 'THE KEEP HOLDS' : 'YOUR KEEP FELL', '', false); }
  setTimeout(() => { go('result'); showResult(lastResult); }, 1600);
}
function showResult(r) {
  $('resRibbon').textContent = r.won ? 'VICTORY' : (r.kind === 'daily' ? 'IT HOLDS' : 'DEFEAT');
  $('resRibbon').classList.toggle('lose', !r.won);
  $('resSub').textContent = r.kind === 'daily'
    ? (r.won ? `Today’s keep fell in ${r.shots} shot${r.shots === 1 ? '' : 's'}` : 'Eight shots and the keep still stands')
    : (r.won ? `${r.lord}’s keep has fallen` : `${r.lord} toppled your keep`);
  const kids = [...$('resStars').children];
  kids.forEach(k => k.classList.remove('on'));
  kids.forEach((k, i) => { if (i < r.stars) setTimeout(() => { k.classList.add('on'); Snd.star(i); }, 300 + i * 260); });
  const rows = r.kind === 'daily'
    ? [['Shots used', `${r.shots} / 8`], ['Par (perfect aim)', r.par || '—'], ['Blocks broken', r.broken], ['Stars', '3 at ≤3 shots · 2 at ≤5']]
    : [['Rounds', r.rounds], ['Your keep', `${r.myHp} / ${r.myMax}`], ['Blocks you broke', r.broken], ['Damage to their keep', r.dealt]];
  $('resRows').innerHTML = rows.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
  $('resCoins').textContent = '+' + r.coins;
  $('resNext').querySelector('.tb-v').textContent = r.kind === 'daily' ? 'CAMPAIGN' : r.won ? 'NEXT BATTLE' : 'TRY AGAIN';
  $('resRetry').style.display = r.kind === 'daily' ? 'none' : '';
  $('resRetry').parentElement.style.gridTemplateColumns = r.kind === 'daily' ? '1fr' : '';
}

/* ================================================================= input */
const cv = $('cv');
function resize() {
  if (!M) return;
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  M.c.setTransform(dpr, 0, 0, dpr, 0, 0);
  M.dpr = dpr;
  M.L = view(r.width, r.height, 0, 0, COLS, ROWS);
  buildSprites(M.L.cs, dpr);
}
new ResizeObserver(resize).observe(cv);
const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function aimFrom(sx, sy, x, y) {
  const vx = sx - x, vy = sy - y, len = Math.hypot(vx, vy);
  const full = M.L.cs * 9;
  return { len, power: clamp(len / full, 0.15, 1), angle: Math.atan2(-vy, vx) };
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!M || M.phase !== 'aim' || M.paused) return;
  const p = local(e);
  M.drag = { sx: p.x, sy: p.y };
  M.aim = { side: 0, unit: M.squad[M.sel], angle: 0.8, power: 0.15 };
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
}, { passive: false });
cv.addEventListener('pointermove', e => {
  if (!M || !M.drag || M.phase !== 'aim') return;
  const p = local(e), a = aimFrom(M.drag.sx, M.drag.sy, p.x, p.y);
  const before = M.aim ? Math.round(M.aim.power * 10) : 0;
  M.aim = { side: 0, unit: M.squad[M.sel], angle: a.angle, power: a.power, len: a.len };
  if (Math.round(a.power * 10) !== before) Snd.pull(a.power);
});
const release = e => {
  if (!M || !M.drag) return;
  const a = M.aim; M.drag = null; M.aim = null;
  if (M.phase !== 'aim' || !a || !a.len || a.len < 14) return;
  if (M.coach) { M.coach = false; $('coach').hidden = true; Store.setOnboarded(); }
  shoot(0, M.squad[M.sel], a.angle, a.power);
};
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
document.addEventListener('visibilitychange', () => { if (document.hidden && M && screen === 'battle' && !M.over) pause(true); });
function pause(on) { if (!M) return; M.paused = on; $('pauseLayer').hidden = !on; if (!on) M.last = performance.now(); }

/* ================================================================== bind */
const tap = fn => () => { Snd.unlock(); Snd.tap(); fn(); };
$('playCampaign').onclick = tap(() => openDraft(Store.s.level));
$('playDaily').onclick = tap(startDaily);
$('draftBack').onclick = tap(() => go('home'));
$('draftGo').onclick = tap(() => startCampaign(draftFor, draftPick()));
$('pauseBtn').onclick = tap(() => pause(true));
$('resumeBtn').onclick = tap(() => pause(false));
$('quitBtn').onclick = tap(() => { M = null; go('home'); });
qsa('#tabs button').forEach(b => b.onclick = tap(() => go(b.dataset.tab)));
qsa('#armSeg button').forEach(b => b.onclick = tap(() => { armSeg = b.dataset.seg; renderArmory(); }));
$('resNext').onclick = tap(() => {
  const r = lastResult;
  if (!r || r.kind === 'daily') return openDraft(Store.s.level);
  openDraft(r.won ? Math.min(Store.s.level, r.n + 1) : r.n);
});
$('resRetry').onclick = tap(() => openDraft(lastResult.n));
$('resHome').onclick = tap(() => go('home'));
$('resShare').onclick = () => {
  const r = lastResult; if (!r) return;
  const t = r.kind === 'daily' ? `Keepfall · Daily siege ${dailySeed().key}: ${r.won ? `toppled in ${r.shots} shots ${'★'.repeat(r.stars)}` : 'the keep held'}`
          : `Keepfall · Battle ${r.n} vs ${r.lord}: ${r.won ? `won in ${r.rounds} rounds ${'★'.repeat(r.stars)}` : 'lost'}`;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Copied')).catch(() => {});
};
$('setSound').checked = Store.s.settings.sound !== false;
$('setHaptics').checked = Store.s.settings.haptics !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => { Store.setSetting('haptics', e.target.checked); if (e.target.checked) buzz(20); };
$('resetData').onclick = () => {
  if (confirm('Delete all progress, coins, recruits, banners and records on this device? This cannot be undone.')) {
    Store.reset(); toast('All data deleted'); $('setSound').checked = true; $('setHaptics').checked = true; Snd.setEnabled(true); go('home');
  }
};
$('howTo').onclick = tap(() => {
  const el = document.createElement('div');
  el.className = 'howto';
  el.innerHTML = `<div class="sheet"><div class="sheet-t">How to play</div>
    <div class="step"><span class="num">1</span>Pick three of your squad before each battle.</div>
    <div class="step"><span class="num">2</span>Choose a unit, then pull back anywhere on the field and let go. The dots show the start of the flight; the wind does the rest.</div>
    <div class="step"><span class="num">3</span>Blocks that lose their footing fall and break. Topple the enemy keep before yours falls.</div>
    <button class="toy-btn red"><span class="tb-v">TO ARMS</span></button></div>`;
  document.body.appendChild(el);
  el.querySelector('button').onclick = () => { Snd.tap(); el.remove(); };
});

/* ======================================================== test interface */
window.__game = {
  state, Store, go, openDraft, startLevel: n => startCampaign(n, Store.s.squad), startCampaign, startDaily, ADS_ENABLED,
  get match() { return M; }, get result() { return lastResult; },
  set timeScale(v) { state.timeScale = v; }, get timeScale() { return state.timeScale; },
  /** The ideal pull for the selected unit, in page coordinates, so a bot can
   *  play by real pointer drags. */
  aimFor() {
    const id = M.squad[M.sel], target = keepCenter(M.f, 1);
    const best = solve(M.f, 0, id, target);
    const r = cv.getBoundingClientRect(), full = M.L.cs * 9;
    const len = best.p * full;
    const sx = r.left + r.width * 0.5, sy = r.top + r.height * 0.45;
    return { sx, sy, ex: sx - Math.cos(best.a) * len, ey: sy + Math.sin(best.a) * len, unit: id };
  }
};
go('home');
