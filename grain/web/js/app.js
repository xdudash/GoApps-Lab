// Grain — app shell: views, progression, gallery, market, journal, settings.
import { Store } from './store.js';
import { level, daily, picOf, TWISTS } from './sand.js';
import { SANDS } from './pictures.js';
import { createBoard } from './play.js';
import { BUCKETS, FRAMES, drawBucket, drawPicture, rr, FONT } from './art.js';
import { dailySeed, dayKey } from './rng.js';
import { startHomeArt } from './homeart.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const S = () => Store.s;
const HINT_COST = 25, SPOT_COST = 60, DAILY_COINS = 50;
const firstCoins = n => 12 + Math.min(18, Math.floor(n / 3));

let view = 'home', stopArt = null, current = null;

function buzz(p) { if (S().settings.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
function coins(bump) {
  qsa('[data-coins]').forEach(el => el.textContent = S().coins);
  if (bump) qsa('.purse').forEach(el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
}
let toastT = 0;
function toast(m) { const el = $('toast'); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 1800); }
function sheet(html, bind) { $('sheet').innerHTML = html; $('veil').hidden = false; if (bind) bind($('sheet')); }
function closeSheet() { $('veil').hidden = true; $('sheet').innerHTML = ''; }
const fmt = ms => { const s = Math.round(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };
const fmtN = n => n >= 10000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
const dpi = () => Math.min(3, window.devicePixelRatio || 1);
function prep(cv, w, h) { const d = dpi(); cv.width = w * d; cv.height = h * d; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return c; }

function go(name) {
  view = name;
  if (!$('veil').hidden) closeSheet();
  qsa('.view').forEach(v => v.classList.toggle('on', v.dataset.view === name));
  qsa('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  $('app').classList.toggle('playing', name === 'play');
  if (name !== 'play') { board.stop(); $('topMid').innerHTML = ''; }
  if (stopArt) { stopArt(); stopArt = null; }
  coins();
  ({ home, gallery, shop, journal, settings }[name] || (() => {}))();
}

/* ------------------------------------------------------------ home */
function home() {
  const n = S().level, pic = picOf(n);
  $('playN').textContent = n; $('homePic').textContent = pic.name; $('homeSub').textContent = `Picture ${n}`;
  const d = dailySeed(), done = S().stats.dailyDone[d.key], ds = S().stats.dailyStreak;
  $('dailyBtn').classList.toggle('done', !!done);
  $('dailyTitle').textContent = done ? 'Daily dune emptied' : 'Daily dune';
  $('dailySub').textContent = done ? `See you tomorrow · ${ds} day streak` : ds ? `Same picture for everyone · ${ds} day streak` : 'The same picture for everyone today';
  $('dailyPill').textContent = done ? '✓' : `+${DAILY_COINS}`;
  stopArt = startHomeArt($('homeArt'), pic, () => S().bucket);
  warm();
}
/** Levels are simulated before they are shown; do it while the player looks
 *  at a menu so the tap on Play is instant. */
let warmT = 0;
function warm() {
  clearTimeout(warmT);
  warmT = setTimeout(() => {
    try { level(S().level); } catch (e) {}
    warmT = setTimeout(() => { try { const d = dailySeed(); if (!S().stats.dailyDone[d.key]) daily(d.seed); } catch (e) {} }, 900);
  }, 500);
}

/* ------------------------------------------------------------ gallery */
function gallery() {
  const top = S().level, count = Math.max(18, Math.ceil((top + 6) / 3) * 3);
  $('galSub').textContent = top > 1 ? `${top - 1} picture${top === 2 ? '' : 's'} emptied. Tap any to play it again.` : 'Every picture you empty is kept here.';
  $('gallery').innerHTML = Array.from({ length: count }, (_, i) => {
    const n = i + 1, st = n < top ? 'done' : n === top ? 'cur' : 'locked', pic = picOf(n);
    return `<button class="pic ${st}" data-n="${n}"><canvas data-g="${n}"></canvas><b>${n < top ? pic.name : n === top ? 'Next up' : '·'}</b>${n}</button>`;
  }).join('');
  qsa('[data-g]').forEach(cv => {
    const n = +cv.dataset.g, w = cv.getBoundingClientRect().width || 100;
    const c = prep(cv, w, w), pic = picOf(n);
    if (n < top) drawPicture(c, pic, 0, 0, w, 'full');
    else if (n === top) {
      drawPicture(c, pic, 0, 0, w, 'ghost');
      c.fillStyle = 'rgba(201,105,78,.92)'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.18, 0, 7); c.fill();
      c.fillStyle = '#FFF6EE'; c.beginPath(); c.moveTo(w / 2 - w * 0.05, w / 2 - w * 0.08); c.lineTo(w / 2 + w * 0.09, w / 2); c.lineTo(w / 2 - w * 0.05, w / 2 + w * 0.08); c.fill();
    } else {
      c.fillStyle = '#EADCC9'; c.fillRect(0, 0, w, w);
      c.strokeStyle = 'rgba(142,123,128,.35)'; c.lineWidth = 1;
      for (let k = -w; k < w; k += 9) { c.beginPath(); c.moveTo(k, w); c.lineTo(k + w, 0); c.stroke(); }
    }
  });
  qsa('.pic').forEach(b => b.onclick = () => {
    const n = +b.dataset.n;
    if (n > top) { toast(`Empty picture ${top} first`); buzz(20); return; }
    Snd.unlock(); Snd.tap(); startLevel(n);
  });
}

/* ------------------------------------------------------------ market */
let shopTab = 'buckets';
function shop() {
  qsa('#shopTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === shopTab));
  const list = shopTab === 'buckets' ? BUCKETS : FRAMES, using = shopTab === 'buckets' ? S().bucket : S().frame;
  $('goods').innerHTML = list.map(it => {
    const own = S().owned.includes(it.id), use = using === it.id;
    const btn = use ? `<span class="get inuse">In use</span>` : own ? `<button class="get use" data-use="${it.id}">Use</button>`
      : `<button class="get price${S().coins < it.price ? ' short' : ''}" data-buy="${it.id}"><i class="shell"></i>${it.price}</button>`;
    return `<div class="good${use ? ' using' : ''}"><canvas data-pv="${it.id}"></canvas><b>${it.name}</b><small>${it.note || 'Frame for your pictures'}</small>${btn}</div>`;
  }).join('');
  qsa('[data-pv]').forEach(cv => preview(cv, cv.dataset.pv));
  qsa('[data-use]').forEach(b => b.onclick = () => { use(b.dataset.use); Snd.tap(); shop(); });
  qsa('[data-buy]').forEach(b => b.onclick = () => {
    const it = list.find(x => x.id === b.dataset.buy);
    if (S().coins < it.price) { toast(`${it.price - S().coins} more shells needed`); buzz(20); return; }
    sheet(`<h3>${it.name}</h3><canvas id="pv" style="width:220px;height:100px"></canvas><p>Trade ${it.price} shells for it?</p>
      <div class="pair"><button class="btn quiet" id="no">Not now</button><button class="btn sage" id="yes">Buy</button></div>`, sh => {
      const cv = sh.querySelector('#pv'); cv.style.width = '220px'; preview(cv, it.id, 220, 100);
      sh.querySelector('#no').onclick = closeSheet;
      sh.querySelector('#yes').onclick = () => {
        if (!Store.spend(it.price)) return;
        S().owned.push(it.id); use(it.id); Snd.coin(); buzz([10, 30, 10]); closeSheet(); coins(true); shop();
      };
    });
  });
}
function use(id) { if (BUCKETS.some(b => b.id === id)) S().bucket = id; else S().frame = id; Store.save(); }
function preview(cv, id, w0, h0) {
  const r = cv.getBoundingClientRect(), w = w0 || r.width || 140, h = h0 || r.height || 86, c = prep(cv, w, h);
  const b = BUCKETS.find(x => x.id === id);
  if (b) { ['clay', 'sea', 'sun'].forEach((k, i) => drawBucket(c, w / 2 + (i - 1) * 40, h - 12 - (i === 1 ? 6 : 0), 34, 32, k, { skin: id, left: [120, 80, 45][i], small: true })); return; }
  const f = FRAMES.find(x => x.id === id), s = h - 16, x = w / 2 - s / 2, y = 6;
  c.fillStyle = f.b; c.fillRect(x - 6, y - 4, s + 12, s + 12); c.fillStyle = f.a; c.fillRect(x - 6, y - 4, s + 12, s + 8);
  drawPicture(c, picOf(3), x, y, s);
}

/* ------------------------------------------------------------ journal */
function journal() {
  const st = S().stats;
  $('jPics').textContent = st.pictures; $('jGrains').textContent = fmtN(st.grains);
  const rows = [['Buckets filled', st.buckets], ['Belt jams', st.jams], ['Daily dunes', Object.keys(st.dailyDone).length],
    ['Daily streak', `${st.dailyStreak} (best ${st.bestDailyStreak})`], ['Clear streak', `${st.streak} (best ${st.bestStreak})`], ['Time in the dunes', fmt(st.ms)]];
  $('jLines').innerHTML = rows.map(([k, v]) => `<div class="ln"><span>${k}</span><b>${v}</b></div>`).join('');
  const cv = $('jChart'), w = cv.clientWidth || 320, h = 140, c = prep(cv, w, h); cv.style.height = h + 'px';
  const hist = st.history.slice(-10);
  c.textAlign = 'center'; c.font = '600 11px system-ui, -apple-system, "DM Sans", sans-serif';
  if (!hist.length) { c.fillStyle = '#8E7B80'; c.fillText('Empty a picture to start your journal', w / 2, h / 2); return; }
  const max = Math.max(...hist.map(x => x.grains)), n = hist.length, bw = Math.min(26, (w - 10) / n - 8);
  hist.forEach((x, i) => {
    const cx = 5 + (i + 0.5) * (w - 10) / n, bh = Math.max(4, (h - 40) * x.grains / max);
    const keys = x.keys || ['sand'];
    // a stacked column of the picture's colours, like a jar of layered sand
    keys.forEach((k, j) => { c.fillStyle = SANDS[k] ? SANDS[k].hex : '#EBCB98'; c.fillRect(cx - bw / 2, h - 20 - bh + j * bh / keys.length, bw, bh / keys.length + 0.5); });
    c.fillStyle = '#8E7B80'; c.fillText(x.daily ? 'D' : x.n, cx, h - 6);
    c.fillStyle = '#4A3B45'; c.fillText(fmtN(x.grains), cx, h - 24 - bh);
  });
}

/* ------------------------------------------------------------ settings */
function settings() { $('setSound').checked = S().settings.sound; $('setHaptics').checked = S().settings.haptics; }
$('setSound').onchange = e => { S().settings.sound = e.target.checked; Snd.setEnabled(e.target.checked); Store.save(); Snd.unlock(); Snd.tap(); };
$('setHaptics').onchange = e => { S().settings.haptics = e.target.checked; Store.save(); buzz(15); };
$('resetBtn').onclick = () => sheet(`<h3>Delete all data?</h3><p>Your pictures, shells, market items and journal on this device will be erased. This cannot be undone.</p>
  <div class="pair"><button class="btn quiet" id="no">Keep</button><button class="btn primary" id="yes">Delete</button></div>`, sh => {
  sh.querySelector('#no').onclick = closeSheet;
  sh.querySelector('#yes').onclick = () => { Store.reset(); Snd.setEnabled(true); closeSheet(); go('home'); toast('All data deleted'); };
});
$('howBtn').onclick = () => how();
function how() {
  sheet(`<h3>How to play</h3><canvas id="howCv" style="width:280px;height:120px"></canvas>
    <p>Tap a bucket to put it on the belt. As it passes under the picture, sand of its colour pours in from the bottom row.<br>
    Empty the whole picture. Don\u2019t fill the belt with buckets that have nothing to catch.</p><button class="btn primary" id="ok">Got it</button>`, sh => {
    const c = prep(sh.querySelector('#howCv'), 280, 120);
    const cols = ['sky', 'sky', 'sun', 'sea', 'sea', 'sea', 'sun', 'sky'];
    cols.forEach((k, i) => { for (let r = 0; r < 4; r++) { c.fillStyle = SANDS[r === 3 ? k : cols[(i + r) % 8]].hex; c.fillRect(60 + i * 20, 6 + r * 14, 20, 14); } });
    c.fillStyle = SANDS.sea.hex; for (let k = 0; k < 6; k++) c.fillRect(124 + (k % 3) * 6, 66 + k * 4, 4, 4);
    drawBucket(c, 130, 112, 40, 36, 'sea', { left: 64, fill: 0.4, skin: S().bucket });
    sh.querySelector('#ok').onclick = closeSheet;
  });
}

/* ------------------------------------------------------------ playing */
const board = createBoard($('board'), { onEnd: r => finish(r) });
window.addEventListener('resize', () => { if (view === 'play') board.resize(); });

function begin(L, title, sub, tutorial) {
  go('play');
  $('topMid').innerHTML = `${title}<small>${sub}</small>`;
  board.resize();
  board.start(L, { skin: S().bucket, frame: S().frame, haptics: S().settings.haptics, tutorial });
  tools();
}
function startLevel(n) {
  Snd.unlock(); Snd.setEnabled(S().settings.sound);
  current = { kind: 'level', n };
  const L = level(n), tw = TWISTS[n];
  begin(L, `Picture ${n}`, tw ? `New: ${tw.title.toLowerCase()}` : `${L.pic.name} · belt of ${L.K}`, n === 1 ? 1 : n <= 3 ? 2 : 0);
  if (tw && !S().seen[tw.id]) { board.pause(); twist(tw, () => { S().seen[tw.id] = 1; Store.save(); board.resume(); }); }
}
function startDaily() {
  Snd.unlock(); Snd.setEnabled(S().settings.sound);
  const d = dailySeed();
  if (S().stats.dailyDone[d.key]) { toast('Today\u2019s dune is done. A new one tomorrow.'); return; }
  current = { kind: 'daily', key: d.key };
  const L = daily(d.seed);
  begin(L, 'Daily dune', `${L.pic.name} · ${d.key}`, 0);
}
function twist(tw, done) {
  sheet(`<h3>${tw.title}</h3><canvas id="twc" style="width:220px;height:100px"></canvas><p>${tw.text}</p><button class="btn primary" id="ok">Begin</button>`, sh => {
    const c = prep(sh.querySelector('#twc'), 220, 100);
    if (tw.id === 'hidden') { drawBucket(c, 70, 84, 46, 42, 'rose', { hidden: true }); c.fillStyle = '#8E7B80'; c.font = FONT(26); c.textAlign = 'center'; c.fillText('→', 110, 70); drawBucket(c, 150, 84, 46, 42, 'rose', { left: 120, skin: S().bucket }); }
    else { drawBucket(c, 90, 46, 40, 36, 'sage', { left: 90, skin: S().bucket }); drawBucket(c, 90, 94, 40, 36, 'sun', { left: 60, skin: S().bucket });
      c.strokeStyle = '#A0835F'; c.lineWidth = 2.5; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(106, 28); c.quadraticCurveTo(124, 52, 106, 76); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#8E7B80'; c.font = FONT(15); c.textAlign = 'left'; c.fillText('go together', 132, 56); }
    sh.querySelector('#ok').onclick = () => { closeSheet(); done(); };
  });
}
function tools() {
  const f = S(), hb = $('hintBtn').querySelector('em'), sb = $('spareBtn').querySelector('em');
  hb.textContent = f.freeHints > 0 ? 'free' : HINT_COST; hb.classList.toggle('free', f.freeHints > 0);
  sb.textContent = f.freeSpots > 0 ? 'free' : SPOT_COST; sb.classList.toggle('free', f.freeSpots > 0);
  const info = board.info(); $('spareBtn').disabled = !!(info && info.spare);
}
function pay(kind) {
  const f = S();
  if (kind === 'hint') { if (f.freeHints > 0) { f.freeHints--; Store.save(); return true; } return Store.spend(HINT_COST); }
  if (f.freeSpots > 0) { f.freeSpots--; Store.save(); return true; }
  return Store.spend(SPOT_COST);
}
$('hintBtn').onclick = () => {
  Snd.unlock();
  if (S().freeHints <= 0 && S().coins < HINT_COST) { toast(`A hint costs ${HINT_COST} shells`); buzz(20); return; }
  const info = board.info();
  if (!info || info.free === 0) { toast('Wait for a free spot on the belt'); return; }
  if (board.showHint()) { pay('hint'); Snd.tap(); coins(true); tools(); }
};
$('spareBtn').onclick = () => {
  Snd.unlock();
  const info = board.info(); if (info && info.spare) return;
  if (S().freeSpots <= 0 && S().coins < SPOT_COST) { toast(`An extra spot costs ${SPOT_COST} shells`); buzz(20); return; }
  if (board.addSpare()) { pay('spot'); coins(true); tools(); }
};
$('restartBtn').onclick = () => { Snd.tap(); restart(); };
$('homeBtn').onclick = () => pause();
function restart() {
  if (!current) return go('home');
  if (current.kind === 'daily') { begin(daily(dailySeed().seed), 'Daily dune', current.key, 0); } else startLevel(current.n);
}
function pause() {
  if (view !== 'play' || !$('veil').hidden) return;
  board.pause();
  sheet(`<h3>Paused</h3><p>${current.kind === 'daily' ? 'Daily dune' : 'Picture ' + current.n}</p><button class="btn primary" id="res">Resume</button>
    <div class="pair"><button class="btn quiet" id="rst">Restart</button><button class="btn quiet" id="out">Leave</button></div>`, sh => {
    sh.querySelector('#res').onclick = () => { closeSheet(); board.resume(); };
    sh.querySelector('#rst').onclick = () => { closeSheet(); restart(); };
    sh.querySelector('#out').onclick = () => go('home');
  });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && view === 'play') pause(); });

function finish(res) {
  const st = S().stats, L = board.level;
  st.ms += res.ms; st.buckets += res.buckets; st.grains += res.grains;
  if (res.outcome === 'win') {
    let earned = 0, title, sub, next = null;
    if (current.kind === 'daily') {
      if (!st.dailyDone[current.key]) {
        st.dailyDone[current.key] = true; earned = DAILY_COINS;
        const y = new Date(); y.setDate(y.getDate() - 1);
        st.dailyStreak = st.lastDaily === dayKey(y) ? st.dailyStreak + 1 : 1;
        st.bestDailyStreak = Math.max(st.bestDailyStreak, st.dailyStreak); st.lastDaily = current.key;
      }
      title = 'Daily dune emptied'; sub = `${st.dailyStreak} day streak · a new picture tomorrow`;
      st.history.push({ n: 0, daily: true, grains: res.grains, keys: L.keys });
    } else {
      const n = current.n, first = n === S().level;
      earned = first ? firstCoins(n) : 4;
      if (first) { S().level = n + 1; st.pictures++; }
      st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
      st.history.push({ n, grains: res.grains, keys: L.keys });
      title = L.pic.name; sub = first ? 'Added to your gallery' : 'Emptied again';
      next = n + 1;
    }
    st.history = st.history.slice(-30);
    Store.addCoins(earned);
    if (next) setTimeout(() => { try { level(next); } catch (e) {} }, 1600);
    sheet(`<h3>${title}</h3><p>${sub}</p><canvas id="done" style="width:150px;height:150px"></canvas>
      <div class="facts"><div><small>Buckets</small><b>${res.buckets}</b></div><div><small>Grains</small><b>${fmtN(res.grains)}</b></div><div><small>Time</small><b>${fmt(res.ms)}</b></div></div>
      <div class="gain"><i class="shell"></i><span id="gn">+0</span></div>
      ${next ? `<button class="btn primary" id="nx">Picture ${next}</button><button class="btn quiet" id="gl">Gallery</button>` : `<button class="btn primary" id="hm">Home</button>`}`, sh => {
      // the emptied picture, restored, framed
      const c = prep(sh.querySelector('#done'), 150, 150), f = FRAMES.find(x => x.id === S().frame) || FRAMES[0];
      c.fillStyle = f.b; c.fillRect(0, 0, 150, 150); c.fillStyle = f.a; c.fillRect(0, 0, 150, 145);
      const t0 = performance.now();
      const reveal = () => {
        if (!sh.isConnected) return;
        const k = Math.min(1, (performance.now() - t0) / 900);
        c.save(); c.beginPath(); c.rect(9, 9, 132, 132 * k); c.clip(); drawPicture(c, L.pic, 9, 9, 132); c.restore();
        if (k < 1) requestAnimationFrame(reveal);
      };
      reveal();
      let k = 0; const step = () => { k = Math.min(earned, k + Math.max(1, Math.ceil(earned / 12))); const el = sh.querySelector('#gn'); if (!el) { coins(); return; } el.textContent = '+' + k;
        if (k < earned) { Snd.coin(); setTimeout(step, 55); } else coins(true); };
      setTimeout(step, 400);
      const nx = sh.querySelector('#nx'); if (nx) nx.onclick = () => startLevel(next);
      const gl = sh.querySelector('#gl'); if (gl) gl.onclick = () => go('gallery');
      const hm = sh.querySelector('#hm'); if (hm) hm.onclick = () => go('home');
    });
  } else {
    st.jams++; st.streak = 0;
    const f = S(), can = !board.info().spare, afford = f.freeSpots > 0 || f.coins >= SPOT_COST;
    sheet(`<h3>The belt is stuck</h3><p>Every bucket on the belt is waiting for a colour that isn\u2019t at the bottom of the picture.</p>
      ${can ? `<button class="btn sage" id="rs" ${afford ? '' : 'disabled'}>Add an extra spot · ${f.freeSpots > 0 ? 'free' : SPOT_COST + ' shells'}</button>` : ''}
      <div class="pair"><button class="btn primary" id="tr">Try again</button><button class="btn quiet" id="out">Leave</button></div>`, sh => {
      const rs = sh.querySelector('#rs');
      if (rs) rs.onclick = () => { if (!pay('spot')) return; closeSheet(); coins(true); board.rescue(); tools(); };
      sh.querySelector('#tr').onclick = () => { closeSheet(); restart(); };
      sh.querySelector('#out').onclick = () => go(current.kind === 'daily' ? 'home' : 'gallery');
    });
  }
  Store.save();
}

/* ------------------------------------------------------------ binding */
$('playBtn').onclick = () => { Snd.unlock(); Snd.tap(); startLevel(S().level); };
$('dailyBtn').onclick = () => { Snd.unlock(); Snd.tap(); startDaily(); };
$('gearBtn').onclick = () => { Snd.unlock(); Snd.tap(); go('settings'); };
qsa('#tabbar button').forEach(b => b.onclick = () => { Snd.unlock(); Snd.tap(); go(b.dataset.tab); });
qsa('#shopTabs button').forEach(b => b.onclick = () => { shopTab = b.dataset.tab; Snd.tap(); shop(); });
Snd.setEnabled(S().settings.sound);
go('home');

window.__game = {
  go, startLevel, startDaily, board, level, daily, dailySeed, store: Store, closeSheet,
  get state() { return { view, level: S().level, coins: S().coins, current, modal: !$('veil').hidden, info: board.info() }; }
};
