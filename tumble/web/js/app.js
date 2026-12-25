// Tumble — app shell: screens, progression, shop, stats, settings.
import { Store } from './store.js';
import { level, daily, TWISTS } from './levels.js';
import { createBoard } from './play.js';
import { COLORS, MARBLES, BELTS, drawMarble, drawJar, rr } from './art.js';
import { dailySeed, dayKey } from './rng.js';
import { startHomeArt } from './homeart.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const S = () => Store.s;
const HINT_COST = 25, DOCK_COST = 60, DAILY_COINS = 50;
const firstClearCoins = n => 10 + Math.min(15, Math.floor(n / 4));

let screen = 'home', stopArt = null, current = null;   // current: { kind:'level'|'daily', n, key }

/* ------------------------------------------------------------ helpers */
function buzz(p) { if (S().settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
function coins(bump) {
  qsa('[data-coins]').forEach(el => el.textContent = S().coins);
  if (bump) qsa('.coins').forEach(el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
}
let toastT = 0;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 1700);
}
function modal(html, onBind) {
  $('sheet').innerHTML = html; $('modal').hidden = false;
  if (onBind) onBind($('sheet'));
}
function closeModal() { $('modal').hidden = true; $('sheet').innerHTML = ''; }
const fmtTime = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };

function go(name) {
  screen = name;
  if (!$('modal').hidden) closeModal();
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  if (stopArt) { stopArt(); stopArt = null; }
  if (name !== 'play') board.stop();
  coins();
  if (name === 'home') home();
  if (name === 'levels') map();
  if (name === 'shop') shop();
  if (name === 'stats') stats();
  if (name === 'settings') settings();
}

/* ------------------------------------------------------------ home */
function home() {
  $('playLevel').textContent = `Level ${S().level}`;
  const d = dailySeed(), done = S().stats.dailyDone[d.key];
  $('dailyBtn').classList.toggle('done', !!done);
  $('dailyTitle').textContent = done ? 'Daily box cleared' : 'Daily box';
  const ds = S().stats.dailyStreak;
  $('dailySub').textContent = done ? `Come back tomorrow · ${ds} day streak` : ds ? `Same box for everyone · ${ds} day streak` : 'Same box for everyone today';
  $('dailyGo').textContent = done ? '✓' : `+${DAILY_COINS}`;
  stopArt = startHomeArt($('homeArt'), () => S().marble);
}

/* ------------------------------------------------------------ level map */
function map() {
  const host = $('map'), top = S().level;
  const count = Math.max(30, top + 14);
  const xs = [0, 70, 100, 70, 0, -70, -100, -70];
  let html = '';
  for (let n = 1; n <= count; n++) {
    const col = COLORS[(n - 1) % COLORS.length];
    const cls = n < top ? 'done' : n === top ? 'cur' : 'locked';
    const tw = TWISTS[n] ? `<span class="tw">NEW · ${TWISTS[n].title.toUpperCase()}</span>` : n % 5 === 0 && n > 10 ? '<span class="tw">BREATHER</span>' : '';
    html += `<div class="node-row"><button class="node ${cls}" data-n="${n}" style="--c1:${col.light};--c2:${col.base};transform:translateX(${xs[(n - 1) % 8]}px)">${n}${tw}</button></div>`;
  }
  host.innerHTML = html;
  // dotted path behind the nodes
  const rows = host.querySelectorAll('.node-row');
  const w = host.clientWidth || 350, hgt = rows.length * 84 + 20;
  let d = '';
  rows.forEach((r, i) => { const x = w / 2 + xs[i % 8], y = 10 + i * 84 + 31; d += (i ? ' L' : 'M') + x + ' ' + y; });
  host.insertAdjacentHTML('afterbegin', `<svg height="${hgt}" viewBox="0 0 ${w} ${hgt}"><path d="${d}" fill="none" stroke="#D9BF98" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 14"/></svg>`);
  host.querySelectorAll('.node').forEach(b => b.onclick = () => {
    const n = +b.dataset.n;
    if (n > top) { toast(`Clear level ${top} first`); buzz(20); return; }
    Snd.unlock(); Snd.tap(); startLevel(n);
  });
  const cur = host.querySelector('.node.cur');
  requestAnimationFrame(() => { if (cur) $('mapScroll').scrollTop = Math.max(0, cur.parentElement.offsetTop - 220); });
}

/* ------------------------------------------------------------ shop */
let shopTab = 'marbles';
function shop() {
  qsa('#shopTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === shopTab));
  const list = shopTab === 'marbles' ? MARBLES : BELTS;
  const using = shopTab === 'marbles' ? S().marble : S().belt;
  $('shopGrid').innerHTML = list.map(it => {
    const own = S().owned.includes(it.id), use = using === it.id;
    const btn = use ? `<span class="buy inuse">In use</span>`
      : own ? `<button class="buy use" data-use="${it.id}">Use</button>`
      : `<button class="buy price${S().coins < it.price ? ' poor' : ''}" data-buy="${it.id}"><i class="coin"></i>${it.price}</button>`;
    return `<div class="item${use ? ' using' : ''}"><canvas data-prev="${it.id}"></canvas><b>${it.name}</b><small>${it.note || ''}</small>${btn}</div>`;
  }).join('');
  qsa('[data-prev]').forEach(cv => previewItem(cv, cv.dataset.prev));
  qsa('[data-use]').forEach(b => b.onclick = () => { setUse(b.dataset.use); Snd.tap(); shop(); });
  qsa('[data-buy]').forEach(b => b.onclick = () => {
    const it = list.find(x => x.id === b.dataset.buy);
    if (S().coins < it.price) { toast(`${it.price - S().coins} more coins needed`); buzz(20); return; }
    modal(`<h2>${it.name}</h2><canvas id="buyPrev" width="220" height="100" style="width:220px;height:100px"></canvas>
      <p>Buy for ${it.price} coins?</p><div class="row2"><button class="btn line" id="no">Not now</button><button class="btn butter" id="yes">Buy</button></div>`, sh => {
      previewItem(sh.querySelector('#buyPrev'), it.id);
      sh.querySelector('#no').onclick = closeModal;
      sh.querySelector('#yes').onclick = () => {
        if (!Store.spend(it.price)) return;
        S().owned.push(it.id); setUse(it.id); Store.save();
        Snd.coin(); buzz([10, 30, 10]); closeModal(); coins(true); shop();
      };
    });
  });
}
function setUse(id) {
  if (MARBLES.some(m => m.id === id)) S().marble = id; else S().belt = id;
  Store.save();
}
function previewItem(cv, id) {
  const r = cv.getBoundingClientRect(), w = r.width || 140, h = r.height || 84, dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const m = MARBLES.find(x => x.id === id);
  if (m) {
    [[0, -34, 8], [1, 0, -4], [2, 34, 8], [6, -17, 30], [3, 17, 30]].forEach(([ci, dx, dy], i) =>
      drawMarble(c, w / 2 + dx, h / 2 - 8 + dy * 0.9, 15, ci, id, i));
    return;
  }
  const b = BELTS.find(x => x.id === id);
  c.lineCap = 'round';
  c.strokeStyle = b.edge; c.lineWidth = 30; c.beginPath(); c.moveTo(22, h / 2); c.lineTo(w - 22, h / 2); c.stroke();
  c.strokeStyle = b.belt; c.lineWidth = 23; c.beginPath(); c.moveTo(22, h / 2); c.lineTo(w - 22, h / 2); c.stroke();
  for (let x = 30; x < w - 20; x += 28) { c.fillStyle = b.dimple; c.beginPath(); c.ellipse(x, h / 2, 11, 10, 0, 0, 7); c.fill(); }
  drawMarble(c, 30 + 28, h / 2 - 1, 11, 0, S().marble); drawMarble(c, 30 + 84, h / 2 - 1, 11, 1, S().marble);
}

/* ------------------------------------------------------------ stats */
function stats() {
  const st = S().stats;
  $('stHigh').textContent = Math.max(0, S().level - 1);
  $('stStreak').textContent = st.streak;
  const tiles = [
    ['Levels cleared', st.cleared], ['Jars filled', st.jars], ['Marbles sorted', st.marbles], ['Belt jams', st.jams],
    ['Daily boxes', Object.keys(st.dailyDone).length], ['Best daily streak', st.bestDailyStreak],
    ['Best clear streak', st.bestStreak], ['Time played', fmtTime(st.ms)]
  ];
  $('statGrid').innerHTML = tiles.map(([k, v]) => `<div class="st"><small>${k}</small><b>${v}</b></div>`).join('');
  chart($('histChart'), st.history.slice(-12));
}
function chart(cv, hist) {
  const w = cv.clientWidth || 320, h = 150, dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.font = '800 12px ui-rounded, "SF Pro Rounded", "DM Sans", system-ui, sans-serif'; c.textAlign = 'center';
  if (!hist.length) { c.fillStyle = '#8A6A44'; c.fillText('Clear a level to see it here', w / 2, h / 2); return; }
  const max = Math.max(...hist.map(x => x.ms)) / 1000, n = hist.length, bw = Math.min(30, (w - 10) / n - 6);
  hist.forEach((x, i) => {
    const s = x.ms / 1000, bh = Math.max(6, (h - 44) * s / max), cx = 5 + (i + 0.5) * (w - 10) / n;
    const col = x.daily ? COLORS[7] : COLORS[(x.n - 1) % COLORS.length];
    c.fillStyle = col.base; rr(c, cx - bw / 2, h - 22 - bh, bw, bh, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(cx - bw / 2 + 4, h - 22 - bh + 4, 3, Math.max(0, bh - 10));
    c.fillStyle = '#3B2616'; c.fillText(Math.round(s), cx, h - 26 - bh);
    c.fillStyle = '#8A6A44'; c.fillText(x.daily ? 'D' : x.n, cx, h - 6);
  });
}

/* ------------------------------------------------------------ settings */
function settings() {
  $('setSound').checked = S().settings.sound;
  $('setHaptics').checked = S().settings.haptics;
  $('setMarks').checked = S().settings.marks;
}
$('setSound').onchange = e => { S().settings.sound = e.target.checked; Snd.setEnabled(e.target.checked); Store.save(); Snd.unlock(); Snd.tap(); };
$('setHaptics').onchange = e => { S().settings.haptics = e.target.checked; Store.save(); buzz(15); };
$('setMarks').onchange = e => { S().settings.marks = e.target.checked; Store.save(); };
$('resetBtn').onclick = () => modal(`<h2>Delete all data?</h2><p>Your levels, coins, shop items and stats on this device will be erased. This cannot be undone.</p>
  <div class="row2"><button class="btn line" id="no">Keep</button><button class="btn tomato" id="yes">Delete</button></div>`, sh => {
  sh.querySelector('#no').onclick = closeModal;
  sh.querySelector('#yes').onclick = () => { Store.reset(); Snd.setEnabled(true); closeModal(); go('home'); toast('All data deleted'); };
});
$('howBtn').onclick = () => howTo();
function howTo(after) {
  modal(`<h2>How to play</h2><canvas id="howCv" width="300" height="120" style="width:300px;height:120px"></canvas>
    <p>Tap a jar on the shelf to send it to a dock.<br>Marbles of its colour hop in as the belt carries them past.<br>
    Three marbles fill a jar. Keep the belt from jamming.</p><button class="btn tomato" id="ok">Got it</button>`, sh => {
    const c = sh.querySelector('#howCv'), dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = 300 * dpr; c.height = 120 * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawJar(x, 70, 30, 46, 70, 0, { inside: () => { drawMarble(x, 70, 83, 10, 0, S().marble); drawMarble(x, 70, 63.5, 10, 0, S().marble); } });
    x.strokeStyle = '#2F4A52'; x.lineWidth = 24; x.lineCap = 'round'; x.beginPath(); x.moveTo(130, 30); x.lineTo(280, 30); x.stroke();
    [0, 1, 0, 2].forEach((ci, i) => drawMarble(x, 150 + i * 36, 29, 10, ci, S().marble));
    x.strokeStyle = '#E8483A'; x.lineWidth = 3; x.setLineDash([4, 5]); x.beginPath(); x.moveTo(150, 44); x.quadraticCurveTo(110, 40, 84, 54); x.stroke(); x.setLineDash([]);
    sh.querySelector('#ok').onclick = () => { closeModal(); if (after) after(); };
  });
}

/* ------------------------------------------------------------ playing */
const board = createBoard($('board'), {
  onEnd: res => finish(res),
  onJar: () => {}
});
window.addEventListener('resize', () => { if (screen === 'play') board.resize(); });

function boardOpts(tutorial) {
  return { skin: S().marble, belt: S().belt, marks: S().settings.marks, haptics: S().settings.haptics, tutorial };
}
function begin(L, title, sub, tutorial) {
  go('play');
  $('lvlTitle').textContent = title; $('lvlSub').textContent = sub;
  board.resize();
  board.start(L, boardOpts(tutorial));
  S().stats.attempts++; Store.save();
  boosters();
}
function startLevel(n) {
  Snd.unlock(); Snd.setEnabled(S().settings.sound);
  current = { kind: 'level', n };
  const L = level(n), tw = TWISTS[n];
  S().tries[n] = (S().tries[n] || 0) + 1; Store.save();
  const tutorial = n === 1 ? 1 : n <= 3 ? 2 : 0;
  const sub = tw ? `New: ${tw.title}` : n % 5 === 0 && n > 10 ? 'Breather' : `${L.K} colours · belt ${L.B}`;
  begin(L, `Level ${n}`, sub, tutorial);
  if (tw && !S().seen[tw.id]) {
    board.pause();
    twistCard(tw, () => { S().seen[tw.id] = 1; Store.save(); board.resume(); });
  }
}
function startDaily() {
  Snd.unlock(); Snd.setEnabled(S().settings.sound);
  const d = dailySeed();
  if (S().stats.dailyDone[d.key]) { toast('Today\u2019s box is done. New one tomorrow.'); return; }
  current = { kind: 'daily', key: d.key };
  const L = daily(d.seed);
  begin(L, 'Daily box', d.key, 0);
}
function twistCard(tw, done) {
  modal(`<h2>${tw.title}</h2><canvas id="twCv" width="220" height="110" style="width:220px;height:110px"></canvas><p>${tw.text}</p>
    <button class="btn tomato" id="ok">Let\u2019s go</button>`, sh => {
    const cv = sh.querySelector('#twCv'), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = 220 * dpr; cv.height = 110 * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (tw.id === 'wrap') { drawJar(c, 70, 20, 46, 70, 1, { wrapped: true }); c.fillStyle = '#8A6A44'; c.font = '900 26px ui-rounded, system-ui'; c.textAlign = 'center'; c.fillText('→', 110, 64); drawJar(c, 150, 20, 46, 70, 1, { lid: 1 }); }
    if (tw.id === 'mystery') { drawMarble(c, 70, 55, 18, -1, S().marble); c.fillStyle = '#8A6A44'; c.font = '900 26px ui-rounded, system-ui'; c.textAlign = 'center'; c.fillText('→', 110, 64); drawMarble(c, 150, 55, 18, 4, S().marble); }
    if (tw.id === 'lock') {
      c.strokeStyle = '#8A6A44'; c.lineWidth = 6; c.beginPath(); c.arc(110, 42, 16, Math.PI, 0); c.stroke();
      c.fillStyle = '#B98A55'; rr(c, 86, 42, 48, 42, 10); c.fill();
      c.fillStyle = '#FFF4E2'; c.font = '900 22px ui-rounded, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3', 110, 64);
    }
    sh.querySelector('#ok').onclick = () => { closeModal(); done(); };
  });
}

function boosters() {
  const f = S();
  const hb = $('hintBtn'), sb = $('spareBtn');
  hb.querySelector('em').textContent = f.freeHints > 0 ? 'FREE' : HINT_COST;
  hb.querySelector('em').classList.toggle('free', f.freeHints > 0);
  sb.querySelector('em').textContent = f.freeDocks > 0 ? 'FREE' : DOCK_COST;
  sb.querySelector('em').classList.toggle('free', f.freeDocks > 0);
  const info = board.info();
  sb.disabled = !!(info && info.spare);
}
function pay(kind) {
  const f = S();
  if (kind === 'hint') { if (f.freeHints > 0) { f.freeHints--; Store.save(); return true; } return Store.spend(HINT_COST); }
  if (f.freeDocks > 0) { f.freeDocks--; Store.save(); return true; }
  return Store.spend(DOCK_COST);
}
$('hintBtn').onclick = () => {
  Snd.unlock();
  const f = S();
  if (f.freeHints <= 0 && f.coins < HINT_COST) { toast(`Hints cost ${HINT_COST} coins`); buzz(20); return; }
  const i = board.suggest();
  if (i < 0) { toast('Wait for a dock to free up'); return; }
  pay('hint'); board.showHint(); Snd.tap(); coins(true); boosters();
};
$('spareBtn').onclick = () => {
  Snd.unlock();
  const f = S(), info = board.info();
  if (info && info.spare) return;
  if (f.freeDocks <= 0 && f.coins < DOCK_COST) { toast(`An extra dock costs ${DOCK_COST} coins`); buzz(20); return; }
  if (board.addSpare()) { pay('dock'); coins(true); boosters(); }
};
$('restartBtn').onclick = () => { Snd.tap(); restart(); };
function restart() {
  closeModal();
  if (!current) return go('home');
  if (current.kind === 'daily') { const L = daily(dailySeed().seed); begin(L, 'Daily box', current.key, 0); }
  else startLevel(current.n);
}
$('pauseBtn').onclick = () => pause();
function pause() {
  if (screen !== 'play' || !$('modal').hidden) return;
  board.pause();
  modal(`<h2>Paused</h2><p>${current && current.kind === 'daily' ? 'Daily box' : 'Level ' + (current ? current.n : '')}</p>
    <button class="btn tomato" id="res">Resume</button>
    <div class="row2"><button class="btn line" id="rst">Restart</button><button class="btn line" id="hm">Home</button></div>`, sh => {
    sh.querySelector('#res').onclick = () => { closeModal(); board.resume(); };
    sh.querySelector('#rst').onclick = () => restart();
    sh.querySelector('#hm').onclick = () => { closeModal(); go('home'); };
  });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') pause(); });

function finish(res) {
  const st = S().stats;
  st.ms += res.ms; st.jars += res.jars; st.marbles += res.marbles;
  if (res.outcome === 'win') {
    let earned = 0, title, sub, next;
    if (current.kind === 'daily') {
      const key = current.key, prev = st.lastDaily;
      if (!st.dailyDone[key]) {
        st.dailyDone[key] = true; earned = DAILY_COINS;
        const y = new Date(); y.setDate(y.getDate() - 1);
        st.dailyStreak = prev === dayKey(y) ? st.dailyStreak + 1 : 1;
        st.bestDailyStreak = Math.max(st.bestDailyStreak, st.dailyStreak);
        st.lastDaily = key;
      }
      title = 'Daily box cleared'; sub = `${st.dailyStreak} day streak · new box tomorrow`;
      st.history.push({ n: 0, daily: true, ms: res.ms });
    } else {
      const n = current.n, first = n === S().level;
      earned = first ? firstClearCoins(n) : 3;
      if (first) S().level = n + 1;
      st.cleared++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
      const f = st.fastest[n]; if (!f || res.ms < f) st.fastest[n] = res.ms;
      st.history.push({ n, ms: res.ms });
      title = `Level ${n} cleared`;
      sub = first ? (TWISTS[n + 1] ? `Next: ${TWISTS[n + 1].title.toLowerCase()}` : 'On to the next box') : 'Replay bonus';
      next = n + 1;
    }
    st.history = st.history.slice(-30);
    Store.addCoins(earned);
    modal(`<h2>${title}</h2><p>${sub}</p>
      <div class="res"><div><small>Jars</small><b>${res.jars}</b></div><div><small>Marbles</small><b>${res.marbles}</b></div><div><small>Time</small><b>${fmtTime(res.ms)}</b></div></div>
      <canvas id="trophy" width="320" height="96" style="width:320px;height:96px"></canvas>
      <div class="earn"><i class="coin"></i><span id="earnN">+0</span></div>
      ${next ? `<button class="btn tomato" id="nextBtn">Level ${next}</button><button class="btn line" id="mapBtn">Levels</button>`
             : `<button class="btn tomato" id="homeBtn">Home</button>`}`, sh => {
      trophy(sh.querySelector('#trophy'), board.level.palette);
      let k = 0; const step = () => { const el = sh.querySelector('#earnN'); if (!el) { coins(); return; }
        k = Math.min(earned, k + Math.max(1, Math.ceil(earned / 12))); el.textContent = '+' + k;
        if (k < earned) { Snd.coin(); setTimeout(step, 55); } else coins(true); };
      setTimeout(step, 350);
      const nb = sh.querySelector('#nextBtn'); if (nb) nb.onclick = () => { closeModal(); startLevel(next); };
      const mb = sh.querySelector('#mapBtn'); if (mb) mb.onclick = () => { closeModal(); go('levels'); };
      const hb = sh.querySelector('#homeBtn'); if (hb) hb.onclick = () => { closeModal(); go('home'); };
    });
  } else {
    st.jams++; st.streak = 0;
    const f = S(), canRescue = !board.info().spare, afford = f.freeDocks > 0 || f.coins >= DOCK_COST;
    modal(`<h2>Belt jammed</h2><p>Every dock is waiting for a colour the belt isn\u2019t carrying.</p>
      ${canRescue ? `<button class="btn lagoon" id="rescueBtn" ${afford ? '' : 'disabled'}>Open an extra dock · ${f.freeDocks > 0 ? 'free' : DOCK_COST + ' coins'}</button>` : ''}
      <div class="row2"><button class="btn tomato" id="retryBtn">Try again</button><button class="btn line" id="outBtn">${current.kind === 'daily' ? 'Home' : 'Levels'}</button></div>`, sh => {
      const rb = sh.querySelector('#rescueBtn');
      if (rb) rb.onclick = () => { if (!pay('dock')) return; closeModal(); coins(true); board.rescue(); boosters(); };
      sh.querySelector('#retryBtn').onclick = () => restart();
      sh.querySelector('#outBtn').onclick = () => { closeModal(); go(current.kind === 'daily' ? 'home' : 'levels'); };
    });
  }
  Store.save();
}

/** The finished jars, lids on, lined up on the win sheet. */
function trophy(cv, palette) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), w = 320, h = 96;
  cv.width = w * dpr; cv.height = h * dpr;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = palette.length, gap = Math.min(44, (w - 20) / n), x0 = w / 2 - gap * (n - 1) / 2;
  const t0 = performance.now();
  const draw = () => {
    if (!cv.isConnected) return;
    const t = (performance.now() - t0) / 1000;
    c.clearRect(0, 0, w, h);
    palette.forEach((ci, i) => {
      const k = Math.max(0, Math.min(1, (t - i * 0.08) * 3)), y = 18 + (1 - k) * 30;
      c.save(); c.globalAlpha = k;
      drawJar(c, x0 + i * gap, y, 34, 64, ci, { lid: 1, marks: S().settings.marks, inside: () => {
        for (let m = 0; m < 3; m++) drawMarble(c, x0 + i * gap, y + 52 - m * 14.5, 7.5, ci, S().marble);
      } });
      c.restore();
    });
    if (t < 2) requestAnimationFrame(draw);
  };
  draw();
}

/* ------------------------------------------------------------ binding */
$('playBtn').onclick = () => { Snd.unlock(); Snd.tap(); startLevel(S().level); };
$('dailyBtn').onclick = () => { Snd.unlock(); Snd.tap(); startDaily(); };
$('toSettings').onclick = () => { Snd.unlock(); Snd.tap(); go('settings'); };
qsa('[data-go]').forEach(b => b.addEventListener('click', () => { Snd.unlock(); Snd.tap(); go(b.dataset.go); }));
qsa('#shopTabs button').forEach(b => b.onclick = () => { shopTab = b.dataset.tab; Snd.tap(); shop(); });
$('modal').addEventListener('pointerdown', e => { if (e.target === $('modal') && $('sheet').querySelector('#res')) { closeModal(); board.resume(); } });

Snd.setEnabled(S().settings.sound);
go('home');

window.__game = {
  go, startLevel, startDaily, board, level, daily, dailySeed,
  get state() { return { screen, level: S().level, coins: S().coins, current, modal: !$('modal').hidden, info: board.info() }; },
  store: Store, closeModal
};
