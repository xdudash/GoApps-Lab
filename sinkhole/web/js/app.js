// Sinkhole — the app: screens, the run loop, input, camera, feedback and
// rewards. The town, the simulation and the drawing live in their own files.
import { Store } from './store.js';
import * as Snd from './audio.js';
import { ADS_ENABLED } from './ads.js';
import { dailySeed } from './rng.js';
import { buildTown, RUSH, THEMES, levelDef } from './world.js';
import { createSim, TIERS, R0, spawnOf } from './sim.js';
import { level as levelCal, daily as dailyCal, STAR_PCT, starsFor } from './levels.js';
import { makeView, drawScene, drawHole, drawLeftovers, SKINS, P, K, roundRect } from './render.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TABBED = ['home', 'map', 'shop', 'stats', 'settings'];
const BOT_NAMES = ['Gulpy', 'Mabel', 'Rumble', 'Ziggy', 'Big Mo', 'Pebble', 'Nova', 'Tofu', 'Quake', 'Burrow',
                   'Dot', 'Mr. Crater', 'Slurp', 'Wendy', 'Gravel', 'Juniper', 'Boomer', 'Ollie', 'Pip', 'Marlow'];
const skinIndex = id => Math.max(0, SKINS.findIndex(s => s.id === id));

let screen = 'home';
let run = null;           // the live run
let lastResult = null;
const state = { get screen() { return screen; }, get run() { return run; }, timeScale: 1 };

/* ================================================================ screens */
function go(name) {
  screen = name;
  qsa('.screen').forEach(s => {
    s.classList.toggle('active', s.dataset.screen === name);
    s.classList.toggle('tabbed', TABBED.includes(s.dataset.screen));
  });
  $('tabs').classList.toggle('hide', !TABBED.includes(name));
  qsa('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'home') { renderHome(); startArt(); } else stopArt();
  if (name === 'map') renderMap();
  if (name === 'shop') renderShop();
  if (name === 'stats') renderStats();
  qsa('.coinsTxt').forEach(e => e.textContent = Store.s.coins);
}

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 1700);
}
function buzz(p) {
  if (Store.s.settings.haptics === false || !navigator.vibrate) return;
  try { navigator.vibrate(p); } catch (e) {}
}

/* ------------------------------------------------------------------ home */
function renderHome() {
  $('homeCoins').querySelector('span').textContent = Store.s.coins;
  const n = Store.s.level;
  const def = levelDef(n);
  $('playLevelTxt').textContent = `LEVEL ${n} · ${THEMES[def.theme].name}`;
  $('homeStars').textContent = Store.starCount();
  $('homeStreak').textContent = Store.streak() + (Store.streak() === 1 ? ' day' : ' days');
  const d = dailySeed(), done = Store.dailyResult(d.key);
  const btn = $('playDaily');
  btn.classList.toggle('done', !!done);
  $('dailyTitle').textContent = done ? `Today: ${done.pct}% swallowed` : 'Same town for everyone';
  $('dailySub').textContent = done ? 'A new town tomorrow' : 'One attempt today · 90 seconds';
  $('dailyPill').textContent = done ? '★'.repeat(done.stars || 0) || 'DONE' : 'PLAY';
  const best = Store.s.rush.best;
  $('homeTier').textContent = best ? `Best rush score ${best}` : 'Eat small. Grow. Eat big.';
}

/* The home motif is a live town being eaten by a hole in your current look:
   the real simulation and the real renderer, at a fixed camera. */
let art = null, artRaf = null;
function newArt() {
  const seed = (Math.random() * 1e9) >>> 0;
  const world = buildTown({ nx: 1, ny: 1, theme: ['town', 'park', 'docks'][seed % 3], kinds: [['plaza', 'park', 'houses', 'lot'][seed % 4]], seed, cars: 2, people: 6 });
  const sim = createSim(world, { seed, time: 999, mode: 'solo', holes: [{ name: 'art', bot: true, skill: 0.95, skin: skinIndex(Store.s.skin) }],
                                 spawn: { x: world.W / 2, y: world.H / 2 } });
  return { world, sim, done: 0 };
}
function startArt() {
  stopArt();
  const cv = $('homeArt'), c = cv.getContext('2d');
  art = newArt();
  let last = performance.now();
  const frame = ts => {
    const r = cv.getBoundingClientRect();
    if (r.width) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
      art.sim.step(dt, null); art.sim.events.length = 0;
      const v = makeView(c, r.width, r.height);
      v.t = ts / 1000;
      v.z = Math.min(r.width / (art.world.W * 0.92), r.height / (art.world.H * K * 1.05));
      v.cx = art.world.W / 2; v.cy = art.world.H / 2 - 10;
      drawScene(v, art.sim, {});
      if (art.sim.pct > 96 || art.sim.over) { art.done += dt; if (art.done > 1.2) art = newArt(); }
    }
    artRaf = requestAnimationFrame(frame);
  };
  artRaf = requestAnimationFrame(frame);
}
function stopArt() { if (artRaf) cancelAnimationFrame(artRaf); artRaf = null; }

/* ------------------------------------------------------------------- map */
function renderMap() {
  const host = $('map');
  const top = Math.max(Store.s.level + 5, 12);
  const w = host.clientWidth || 354;
  const X = i => w / 2 + Math.sin(i * 0.9) * (w * 0.26) - 37;
  let html = '';
  const pts = [];
  for (let n = top; n >= 1; n--) {
    const i = top - n;
    const x = X(n);
    const st = Store.s.stars[n] || 0;
    const cls = n === Store.s.level ? 'cur' : n > Store.s.level ? 'locked' : '';
    const def = levelDef(n);
    const right = x < w / 2 - 37;
    html += `<button class="node ${cls}" data-level="${n}" style="margin-left:${x}px">
      <small>LEVEL</small>${n}
      <div class="st">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}"></i>`).join('')}</div>
      <div class="theme ${right ? '' : 'l'}">${THEMES[def.theme].name}<br><span style="font-weight:700;opacity:.75">${def.nx}×${def.ny} blocks</span></div>
    </button>`;
    pts.push([x + 37, 20 + i * 96 + 37]);
  }
  const hgt = 20 + top * 96;
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  host.innerHTML = `<svg width="${w}" height="${hgt}"><path d="${path}" stroke="#E9D3BA" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="2 16"/></svg>` + html;
  host.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
    const n = +b.dataset.level;
    if (n > Store.s.level) { Snd.deny(); toast('Earn a star on the town before it'); return; }
    Snd.tap(); startSolo(n);
  });
  const cur = host.querySelector('.node.cur');
  if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 0);
}

/* ------------------------------------------------------------------ shop */
function renderShop() {
  const host = $('skins');
  host.innerHTML = SKINS.map(s => {
    const own = Store.own(s.id), on = Store.s.skin === s.id;
    const poor = !own && Store.s.coins < s.price;
    return `<button class="skin${on ? ' on' : ''}${poor ? ' poor' : ''}" data-skin="${s.id}">
      <canvas data-prev="${s.id}"></canvas><div class="sn">${s.name}</div>
      <div class="sp">${on ? 'IN USE' : own ? 'TAP TO USE' : `<i class="coin"></i>${s.price}`}</div></button>`;
  }).join('');
  host.querySelectorAll('canvas[data-prev]').forEach(cv => drawPreview(cv, SKINS.find(s => s.id === cv.dataset.prev)));
  host.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => {
    const s = SKINS.find(k => k.id === b.dataset.skin);
    if (Store.own(s.id)) { Store.setSkin(s.id); Snd.tap(); renderShop(); return; }
    if (!Store.spend(s.price)) { Snd.deny(); toast(`${s.price - Store.s.coins} more coins needed`); return; }
    Store.unlockSkin(s.id); Store.setSkin(s.id); Snd.buy(); buzz(20);
    toast(`${s.name} is yours`); renderShop(); qsa('.coinsTxt').forEach(e => e.textContent = Store.s.coins);
  });
}
function drawPreview(cv, skin) {
  const r = cv.getBoundingClientRect();
  const w = r.width || 150, h = r.height || 96, dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#CFE5C0'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#EEE4D3'; c.fillRect(0, h * 0.7, w, h * 0.3);
  drawHole(c, w / 2, h * 0.55, w * 0.32, w * 0.32 * K, skin, 1.3);
}

/* ----------------------------------------------------------------- stats */
function renderStats() {
  const R = Store.s.rush, T = Store.s.totals;
  chart($('rushChart'), R.history.slice(-20).map(x => x.score));
  const rows = (title, list) => `<div class="kicker" style="margin-bottom:4px">${title}</div>` +
    list.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
  $('statRush').innerHTML = rows('CITY RUSH', [
    ['Rounds', R.played], ['Wins', R.wins], ['Top three', R.podiums], ['Best score', R.best || '—'],
    ['Holes swallowed', R.kills], ['Widest hole', R.bestR ? R.bestR + ' m' : '—']]);
  const levels = Object.keys(Store.s.stars).length;
  const three = Object.values(Store.s.stars).filter(x => x === 3).length;
  $('statSolo').innerHTML = rows('CLEAN SWEEP', [
    ['Towns passed', levels], ['Stars', `${Store.starCount()} / ${levels * 3 || 0}`], ['Towns cleaned', three],
    ['Next town', Store.s.level], ['Dailies played', Store.dailyCount()]]);
  const mins = Math.round(T.time / 60);
  $('statAll').innerHTML = rows('ALL TIME', [
    ['Things swallowed', T.objects.toLocaleString('en')], ['Time in the ground', mins >= 60 ? (mins / 60).toFixed(1) + ' h' : mins + ' min'],
    ['Day streak', Store.streak()], ['Coins', Store.s.coins]]);
}
function chart(cv, values) {
  const w = cv.clientWidth || 320, h = 120, dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  if (values.length < 2) {
    c.fillStyle = '#6B6290'; c.font = '700 13px system-ui'; c.textAlign = 'center';
    c.fillText(values.length ? 'One round so far — play another' : 'No rounds yet', w / 2, h / 2); return;
  }
  const max = Math.max(...values), min = 0, pad = 12;
  const X = i => pad + i * (w - pad * 2) / (values.length - 1);
  const Y = v => h - pad - (v - min) / (max - min || 1) * (h - pad * 2);
  c.beginPath(); values.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)));
  c.lineTo(X(values.length - 1), h - pad); c.lineTo(X(0), h - pad); c.closePath();
  c.fillStyle = 'rgba(255,94,91,.12)'; c.fill();
  c.beginPath(); values.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)));
  c.strokeStyle = '#FF5E5B'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
  values.forEach((v, i) => { c.fillStyle = '#FF5E5B'; c.beginPath(); c.arc(X(i), Y(v), 3, 0, 7); c.fill(); });
}

/* ================================================================== runs */
function startSolo(n) {
  const def = levelCal(n);
  begin({ kind: 'solo', n, def, world: buildTown(def), time: def.time, label: `LEVEL ${n} · ${THEMES[def.theme].name}` });
}
function startDaily() {
  const d = dailySeed();
  if (Store.dailyResult(d.key)) { toast('Today’s town is done — back tomorrow'); return; }
  const def = dailyCal(d.seed);
  begin({ kind: 'daily', key: d.key, def, world: buildTown(def), time: def.time, label: `DAILY · ${THEMES[def.theme].name}` });
}
function startRush(seed) {
  seed = seed != null ? seed : (Math.random() * 2 ** 31) >>> 0;
  const def = RUSH(seed);
  begin({ kind: 'rush', def, world: buildTown(def), time: def.time, label: '', seed });
}

function begin(r) {
  Snd.unlock(); Snd.setEnabled(Store.s.settings.sound !== false);
  Store.markDay();
  const mySkin = skinIndex(Store.s.skin);
  const holes = [{ name: 'You', bot: false, skin: mySkin }];
  if (r.kind === 'rush') {
    const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    const skills = [0.35, 0.45, 0.55, 0.62, 0.7, 0.78].sort(() => Math.random() - 0.5);
    const others = SKINS.map((_, i) => i).filter(i => i !== mySkin).sort(() => Math.random() - 0.5);
    for (let i = 0; i < 6; i++) holes.push({ name: names[i], bot: true, skill: skills[i], skin: others[i % others.length] });
  }
  const sim = createSim(r.world, { seed: r.def.seed, time: r.time, mode: r.kind === 'rush' ? 'rush' : 'solo', holes,
                                    spawn: r.kind === 'rush' ? null : spawnOf(r.world) });
  const cv = $('cv');
  run = { ...r, sim, player: sim.holes[0], cv, c: cv.getContext('2d'), view: null,
          parts: [], floats: [], shake: 0, joy: null, keys: {}, paused: false, ended: false,
          cam: { x: sim.holes[0].x, y: sim.holes[0].y, z: 1 }, lastTick: 99, starsShown: 0,
          moved: 0, coach: !Store.s.onboarded && r.kind === 'solo' && r.n === 1, t: 0 };
  go('run');
  resize();
  run.cam.z = targetZoom(run.player.r);
  $('hudCenter').textContent = r.label;
  $('pctWrap').style.display = r.kind === 'rush' ? 'none' : '';
  $('hudBoard').innerHTML = '';
  $('pauseLayer').hidden = true; $('deadLayer').hidden = true;
  $('coach').hidden = !run.coach;
  $('combo').classList.remove('on');
  run.last = performance.now();
  requestAnimationFrame(loop);
}

function targetZoom(r) {
  const w = run.view ? run.view.w : 390;
  // grow the view with the hole, but never past the edges of a small town
  const cap = Math.max(260, run.sim.world.W * 1.02);
  return w / clamp(190 + r * 6, 250, Math.min(1500, cap));
}

function loop(ts) {
  if (!run || screen !== 'run') return;
  const raw = Math.min(0.05, (ts - run.last) / 1000);
  run.last = ts;
  if (!run.paused && !run.ended) {
    const dt = raw * state.timeScale;
    let left = dt;
    while (left > 1e-6) {
      const s = Math.min(left, 1 / 30);
      run.sim.step(s, input());
      left -= s;
    }
    run.t += dt;
    handleEvents();
    if (run.sim.over) { finish(); }
  }
  draw(raw);
  hud();
  requestAnimationFrame(loop);
}

function input() {
  let x = 0, y = 0;
  const k = run.keys;
  if (k.ArrowLeft || k.a) x -= 1; if (k.ArrowRight || k.d) x += 1;
  if (k.ArrowUp || k.w) y -= 1; if (k.ArrowDown || k.s) y += 1;
  if (run.joy && run.joy.active) {
    const dx = run.joy.x - run.joy.ox, dy = (run.joy.y - run.joy.oy) / K;
    const m = Math.hypot(dx, dy);
    if (m > 4) { const f = clamp((m - 4) / 34, 0, 1); x = dx / m * f; y = dy / m * f; }
  }
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  if (m > 0.2) run.moved += 1 / 60;
  return { x, y };
}

/* ------------------------------------------------------------- feedback */
function handleEvents() {
  const me = run.player;
  for (const e of run.sim.events) {
    if (e.type === 'fall' && e.hole === me) {
      Snd.gulp(e.o.s, me.combo);
      if (e.o.s > 14) buzz(e.o.s > 40 ? 30 : 12);
      if (me.combo >= 4) showCombo(me.combo);
    } else if (e.type === 'gulp') {
      const h = e.hole;
      h.pulse = Math.min(1, (h.pulse || 0) + e.o.s / h.r * 0.9);
      if (h === me) {
        puff(e.o, h);
        if (e.o.m > 30) run.floats.push({ x: h.x, y: h.y, h: 20, text: '+' + e.pts, life: 0.9, age: 0, big: e.o.s > 30 });
        if (e.o.s > 36) { run.shake = Math.min(14, 4 + e.o.s * 0.12); Snd.rumble(); }
      }
    } else if (e.type === 'tier' && e.hole === me) {
      banner(TIERS[e.tier][0], e.tier === 1 ? 'Cars and trees fit now' : e.tier === 2 ? 'Houses and shops fit now'
             : e.tier === 3 ? 'Blocks of flats fit now' : 'Nothing is too big now');
      Snd.tier(); buzz([20, 40, 30]);
    } else if (e.type === 'kill') {
      if (e.by === me) { banner('GULP!', `${e.hole.name} fell in`); Snd.eatHole(); buzz([30, 30, 60]); run.shake = 10; }
      else if (e.hole === me) {
        Snd.eaten(); buzz([60, 40, 120]); run.shake = 14;
        $('deadTitle').textContent = `${e.by.name} got you`;
        $('deadLayer').hidden = false;
      }
    } else if (e.type === 'respawn' && e.hole === me) {
      $('deadLayer').hidden = true;
      banner('BACK', 'Keep away from bigger holes');
    }
  }
  run.sim.events.length = 0;
  // solo star milestones
  if (run.kind !== 'rush') {
    const st = starsFor(run.sim.pct);
    if (st > run.starsShown) {
      run.starsShown = st;
      Snd.star(st - 1); buzz(25);
      if (st < 3) banner('★'.repeat(st), st === 1 ? 'Keep eating for the next star' : 'Clean the whole town for three');
    }
  }
  if (run.coach && run.moved > 1.4) { run.coach = false; $('coach').hidden = true; Store.setOnboarded(); }
}

function puff(o, h) {
  const n = Math.min(12, 3 + Math.round(o.s / 3));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    run.parts.push({ x: h.x + Math.cos(a) * h.r * 0.9, y: h.y + Math.sin(a) * h.r * 0.9, h: 0,
                     vx: Math.cos(a) * (20 + Math.random() * 30), vy: Math.sin(a) * (20 + Math.random() * 30), vh: 40 + Math.random() * 50,
                     life: 0.5 + Math.random() * 0.3, age: 0, col: o.color, size: 1.5 + Math.random() * 2.5 });
  }
}
function showCombo(n) {
  const el = $('combo');
  el.textContent = `×${n}`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(showCombo.h); showCombo.h = setTimeout(() => el.classList.remove('on'), 700);
}
function banner(big, small) {
  const el = $('banner');
  el.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}

/* ------------------------------------------------------------------ draw */
function draw(dt) {
  const v = run.view; if (!v) return;
  const me = run.player, sim = run.sim;
  // camera: follow the player (or whoever swallowed them), zoom by size
  const focus = !me.alive && me.into ? me.into : me;
  const lead = 0.25;
  const tx = focus.x + focus.vx * lead, ty = focus.y + focus.vy * lead;
  run.cam.x += (tx - run.cam.x) * Math.min(1, dt * 6);
  run.cam.y += (ty - run.cam.y) * Math.min(1, dt * 6);
  run.cam.z += (targetZoom(focus.r) - run.cam.z) * Math.min(1, dt * 2.2);
  v.z = run.cam.z;
  // keep the town filling the screen: no empty margin past the map edge
  const hw = v.w / 2 / v.z, hh = v.h / 2 / v.z / K;
  const W = sim.world.W, H = sim.world.H;
  v.cx = W < hw * 2 ? W / 2 : clamp(run.cam.x, hw - 20, W - hw + 20);
  v.cy = H < hh * 2 - 60 ? H / 2 : clamp(run.cam.y + 30 / v.z, hh - 60, H - hh + 30);
  v.t = performance.now() / 1000;
  for (const h of sim.holes) if (h.pulse) h.pulse = Math.max(0, h.pulse - dt * 3);
  const c = v.c;
  c.save();
  if (run.shake > 0.2) {
    c.translate((Math.random() - 0.5) * run.shake, (Math.random() - 0.5) * run.shake);
    run.shake *= Math.pow(0.02, dt);
  }
  drawScene(v, sim, { labels: run.kind === 'rush', player: me });
  // particles and floating points
  for (let i = run.parts.length - 1; i >= 0; i--) {
    const p = run.parts[i];
    p.age += dt; if (p.age > p.life) { run.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= 220 * dt;
    if (p.h < 0) { p.h = 0; p.vh *= -0.3; }
    const [sx, sy] = P(v, p.x, p.y, p.h);
    c.globalAlpha = 1 - p.age / p.life;
    c.fillStyle = p.col;
    c.fillRect(sx - p.size / 2, sy - p.size / 2, p.size, p.size);
  }
  c.globalAlpha = 1;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = run.floats.length - 1; i >= 0; i--) {
    const f = run.floats[i];
    f.age += dt; if (f.age > f.life) { run.floats.splice(i, 1); continue; }
    const [sx, sy] = P(v, f.x, f.y, f.h + f.age * 60);
    c.globalAlpha = 1 - f.age / f.life;
    c.font = `900 ${f.big ? 22 : 15}px ui-rounded, system-ui, sans-serif`;
    c.lineWidth = 4; c.strokeStyle = 'rgba(43,35,80,.8)';
    c.strokeText(f.text, sx, sy); c.fillStyle = '#FFFFFF'; c.fillText(f.text, sx, sy);
  }
  c.globalAlpha = 1;
  if (run.kind !== 'rush' && sim.pct > 80) drawLeftovers(v, sim, me);
  // the thumb stick, faint, where the finger went down
  if (run.joy && run.joy.active) {
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
    c.beginPath(); c.arc(run.joy.ox, run.joy.oy, 40, 0, 7); c.stroke();
    const dx = run.joy.x - run.joy.ox, dy = run.joy.y - run.joy.oy, m = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, 40 / m);
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.beginPath(); c.arc(run.joy.ox + dx * k, run.joy.oy + dy * k, 16, 0, 7); c.fill();
  }
  c.restore();
}

let hudTick = 0;
function hud() {
  const sim = run.sim, me = run.player;
  const t = Math.max(0, Math.ceil(sim.time));
  $('hudTime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const hot = sim.time < 10.5 && !sim.over;
  $('hudTime').classList.toggle('hot', hot);
  if (hot && t !== run.lastTick && !run.paused) { run.lastTick = t; Snd.tick(t <= 3); }
  let tier = 0; for (let i = 0; i < TIERS.length; i++) if (me.r >= TIERS[i][1]) tier = i;
  $('hudTier').textContent = TIERS[tier][0];
  if (run.kind !== 'rush') {
    const pct = sim.pct;
    $('pctFill').style.width = clamp(pct, 0, 100).toFixed(1) + '%';
    $('pctTxt').textContent = `${Math.floor(pct)}% SWALLOWED`;
  }
  if (run.kind === 'rush' && (hudTick++ % 10 === 0)) {
    const order = sim.holes.slice().sort((a, b) => b.score - a.score);
    const place = order.indexOf(me) + 1;
    $('hudCenter').textContent = `#${place} of ${order.length}`;
    $('hudBoard').innerHTML = order.slice(0, 5).map((h, i) =>
      `<div class="${h === me ? 'me' : ''}"><span>${i + 1}. ${h === me ? 'You' : h.name}</span><b>${h.score}</b></div>`).join('') +
      (place > 5 ? `<div class="me"><span>${place}. You</span><b>${me.score}</b></div>` : '');
  }
  if (!me.alive && me.respawn > 0) $('deadSub').textContent = `Back in ${Math.ceil(me.respawn)}`;
}

/* ---------------------------------------------------------------- finish */
function finish() {
  if (run.ended) return;
  run.ended = true;
  const sim = run.sim, me = run.player;
  Store.addTotals(me.eaten, sim.elapsed, me.maxR);
  let res;
  if (run.kind === 'rush') {
    const order = sim.holes.slice().sort((a, b) => b.score - a.score);
    const place = order.indexOf(me) + 1;
    const coins = [60, 45, 35, 25, 20, 15, 10][place - 1] + me.kills * 5;
    Store.rushResult({ place, score: me.score, maxR: me.maxR, kills: me.kills });
    Store.addCoins(coins);
    res = { kind: 'rush', place, order, coins, score: me.score, me, kills: me.kills, maxR: me.maxR, eaten: me.eaten };
    Snd.finish(place <= 3);
  } else {
    const pct = sim.pct, stars = starsFor(pct);
    let coins;
    if (run.kind === 'daily') {
      coins = 30 + stars * 15;
      Store.setDaily(run.key, { pct: Math.floor(pct), stars, at: Date.now() });
    } else {
      const prev = Store.levelResult(run.n, stars, pct);
      coins = stars ? 8 + stars * 6 + Math.max(0, stars - prev) * 15 : 3;
    }
    Store.addCoins(coins);
    res = { kind: run.kind, n: run.n, pct, stars, coins, left: Math.max(0, sim.time), eaten: me.eaten, label: run.label };
    Snd.finish(stars > 0);
  }
  lastResult = res;
  buzz([30, 50, 30]);
  setTimeout(() => { go('result'); showResult(res); }, 700);
}

function showResult(r) {
  const stars = $('resStars');
  $('podium').innerHTML = ''; $('resBoard').innerHTML = ''; $('resBoard').style.display = 'none';
  if (r.kind === 'rush') {
    stars.style.display = 'none';
    $('resKicker').textContent = 'CITY RUSH';
    $('resTitle').textContent = r.place === 1 ? 'Biggest hole in town' : r.place <= 3 ? `Podium — #${r.place}` : `You came #${r.place}`;
    const top = r.order.slice(0, 3);
    const pos = [1, 0, 2].filter(i => top[i]);
    $('podium').innerHTML = pos.map(i => {
      const h = top[i];
      return `<div class="pod p${i + 1}${h === r.me ? ' me' : ''}"><div class="pn">${h === r.me ? 'You' : h.name}</div><div class="pb">${i + 1}</div></div>`;
    }).join('');
    $('resBig').textContent = r.score;
    $('resSub').textContent = `${r.eaten} things swallowed · ${r.kills} hole${r.kills === 1 ? '' : 's'} gulped · widest ${Math.round(r.maxR)} m`;
    $('resBoard').style.display = '';
    $('resBoard').innerHTML = r.order.map((h, i) => `<div class="lb${h === r.me ? ' me' : ''}"><span class="pl">${i + 1}</span>
      <span class="dot" style="background:${SKINS[h.skin].rim}"></span><span class="nm">${h === r.me ? 'You' : h.name}</span><b>${h.score}</b></div>`).join('');
    $('resNext').querySelector('.bb-v').textContent = 'RUSH AGAIN';
  } else {
    stars.style.display = '';
    const kids = [...stars.children];
    kids.forEach(k => k.classList.remove('on'));
    kids.forEach((k, i) => { if (i < r.stars) setTimeout(() => { k.classList.add('on'); Snd.star(i); }, 250 + i * 260); });
    $('resKicker').textContent = r.label;
    const clean = r.pct >= 99.5;
    $('resTitle').textContent = clean ? 'Town cleaned!' : r.stars ? 'Town swallowed' : 'Not quite';
    $('resBig').textContent = clean ? '100%' : Math.floor(r.pct) + '%';
    $('resSub').textContent = clean ? `with ${Math.floor(r.left)} s to spare · ${r.eaten} things`
      : r.stars ? `${r.eaten} things swallowed · ${STAR_PCT[r.stars] ? STAR_PCT[r.stars] + '% for the next star' : ''}`
      : `${STAR_PCT[0]}% earns the first star — grow faster by eating the biggest thing that fits`;
    $('resNext').querySelector('.bb-v').textContent = r.kind === 'daily' ? 'CITY RUSH' : r.stars ? 'NEXT TOWN' : 'TRY AGAIN';
  }
  $('resCoins').querySelector('span').textContent = '+' + r.coins;
  $('resRetry').style.display = r.kind === 'daily' ? 'none' : '';
  $('resRetry').parentElement.style.gridTemplateColumns = r.kind === 'daily' ? '1fr' : '';
}

/* ================================================================= input */
const cv = $('cv');
function resize() {
  if (!run) return;
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  run.c.setTransform(dpr, 0, 0, dpr, 0, 0);
  run.view = makeView(run.c, r.width, r.height);
}
new ResizeObserver(resize).observe(cv);
const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!run || run.paused || run.ended) return;
  const p = local(e);
  run.joy = { active: true, ox: p.x, oy: p.y, x: p.x, y: p.y, id: e.pointerId };
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
}, { passive: false });
cv.addEventListener('pointermove', e => {
  if (!run || !run.joy || !run.joy.active) return;
  const p = local(e);
  run.joy.x = p.x; run.joy.y = p.y;
  // the stick follows the thumb past its rim, so a long drag never stalls
  const dx = p.x - run.joy.ox, dy = p.y - run.joy.oy, m = Math.hypot(dx, dy);
  if (m > 70) { run.joy.ox = p.x - dx / m * 70; run.joy.oy = p.y - dy / m * 70; }
});
const up = () => { if (run && run.joy) run.joy.active = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
window.addEventListener('keydown', e => { if (run) run.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; });
window.addEventListener('keyup', e => { if (run) run.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && run && screen === 'run' && !run.ended) pause(true); });

function pause(on) {
  if (!run) return;
  run.paused = on; $('pauseLayer').hidden = !on;
  if (run.joy) run.joy.active = false;
}

/* ================================================================== bind */
const tapSound = fn => () => { Snd.unlock(); Snd.tap(); fn(); };
$('playLevel').onclick = tapSound(() => startSolo(Store.s.level));
$('playRush').onclick = tapSound(() => startRush());
$('playDaily').onclick = tapSound(() => startDaily());
$('pauseBtn').onclick = tapSound(() => pause(true));
$('resumeBtn').onclick = tapSound(() => { pause(false); run.last = performance.now(); });
$('quitBtn').onclick = tapSound(() => { run = null; go('home'); });
qsa('#tabs button').forEach(b => b.onclick = tapSound(() => go(b.dataset.tab)));
$('resNext').onclick = tapSound(() => {
  const r = lastResult;
  if (!r) return go('home');
  if (r.kind === 'rush' || r.kind === 'daily') startRush();
  else startSolo(r.stars ? Math.min(Store.s.level, r.n + 1) : r.n);
});
$('resRetry').onclick = tapSound(() => {
  const r = lastResult;
  if (r.kind === 'rush') startRush(); else startSolo(r.n);
});
$('resHome').onclick = tapSound(() => go('home'));
$('resShare').onclick = () => {
  const r = lastResult; if (!r) return;
  const t = r.kind === 'rush' ? `Sinkhole · City Rush: #${r.place} of 7 with ${r.score} points`
          : r.kind === 'daily' ? `Sinkhole · Daily town ${dailySeed().key}: ${Math.floor(r.pct)}% ${'★'.repeat(r.stars)}`
          : `Sinkhole · Level ${r.n}: ${Math.floor(r.pct)}% ${'★'.repeat(r.stars)}`;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Copied')).catch(() => {});
};
$('setSound').checked = Store.s.settings.sound !== false;
$('setHaptics').checked = Store.s.settings.haptics !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => { Store.setSetting('haptics', e.target.checked); if (e.target.checked) buzz(20); };
$('resetData').onclick = () => {
  if (confirm('Delete all progress, coins, holes and records on this device? This cannot be undone.')) {
    Store.reset(); toast('All data deleted'); go('home');
    $('setSound').checked = true; $('setHaptics').checked = true; Snd.setEnabled(true);
  }
};
$('howTo').onclick = tapSound(howTo);

function howTo() {
  const el = document.createElement('div');
  el.className = 'howto';
  el.innerHTML = `<div class="sheet"><div class="sheet-t">How to play</div>
    <div class="step"><canvas data-h="0"></canvas>Drag anywhere to move your hole.</div>
    <div class="step"><canvas data-h="1"></canvas>Anything smaller than the hole falls in. You grow.</div>
    <div class="step"><canvas data-h="2"></canvas>In City Rush, a bigger hole can swallow you — and you can swallow smaller ones.</div>
    <button class="big-btn primary" style="margin-top:6px"><span class="bb-v">GOT IT</span></button></div>`;
  document.body.appendChild(el);
  el.querySelectorAll('canvas').forEach(cv2 => {
    const c = cv2.getContext('2d'); cv2.width = 128; cv2.height = 96; c.scale(2, 2);
    c.fillStyle = '#CFE5C0'; c.fillRect(0, 0, 64, 48);
    const k = +cv2.dataset.h;
    if (k === 0) { drawHole(c, 32, 26, 14, 11, SKINS[skinIndex(Store.s.skin)], 1); c.fillStyle = '#fff'; c.beginPath(); c.arc(48, 34, 6, 0, 7); c.fill(); }
    if (k === 1) { drawHole(c, 26, 28, 16, 12.8, SKINS[skinIndex(Store.s.skin)], 1); c.fillStyle = '#FF8A6B'; c.fillRect(42, 14, 12, 14); }
    if (k === 2) { drawHole(c, 22, 26, 17, 13.6, SKINS[1], 1); drawHole(c, 48, 28, 8, 6.4, SKINS[3], 1); }
  });
  el.querySelector('button').onclick = () => { Snd.tap(); el.remove(); };
}

/* ======================================================== test interface */
window.__game = {
  state, Store, go, startLevel: startSolo, startSolo, startRush, startDaily,
  get run() { return run; }, get sim() { return run && run.sim; }, get player() { return run && run.player; },
  get result() { return lastResult; }, levelCal, ADS_ENABLED,
  set timeScale(v) { state.timeScale = v; }, get timeScale() { return state.timeScale; },
  /** screen-space point of a world position, for a bot driving real pointer events */
  toScreen(x, y) { const v = run.view, r = cv.getBoundingClientRect(); const p = P(v, x, y, 0); return { x: r.left + p[0], y: r.top + p[1] }; }
};

go('home');
