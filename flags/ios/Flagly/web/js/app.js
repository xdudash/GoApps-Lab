// Flagly — app shell: navigation, screens, run lifecycle.
import { GAME, GLOBE_PALETTE } from './game.js';
import { Store } from './store.js';
import { Ads } from './ads.js';
import { mulberry32, dailySeed } from './rng.js';
import { COUNTRIES, REGIONS, REGION_COLOUR, EASY_COUNTRIES, flagSVG } from './data.js';
import { mountGlobe } from './globe.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const RANKS = [
  ['BRONZE', 0], ['SILVER', 200], ['GOLD', 350], ['PLATINUM', 500],
  ['DIAMOND', 650], ['MASTER', 780], ['GRANDMASTER', 890]
];
const rankOf = v => RANKS.reduce((a, r) => v >= r[1] ? r : a, RANKS[0]);
const nextOf = v => RANKS.find(r => r[1] > v);

const MODE_ICON = {
  sprint:   "<path d='M13 2L4 14h7l-1 8 9-12h-7z'/>",
  survival: "<path d='M12 21s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.5-7 10-7 10z'/>",
  attack:   "<circle cx='12' cy='13' r='8' fill='none' stroke='currentColor' stroke-width='2'/><path d='M12 9v4l3 2' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'/><path d='M9 2h6' stroke='currentColor' stroke-width='2' stroke-linecap='round'/>",
  marathon: "<circle cx='12' cy='12' r='9' fill='none' stroke='currentColor' stroke-width='2'/><path d='M3 12h18M12 3a15 15 0 010 18M12 3a15 15 0 000 18' fill='none' stroke='currentColor' stroke-width='2'/>",
  weak:     "<path d='M4 19l6-6 3 3 7-8' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/><circle cx='20' cy='8' r='2'/>"
};

let activeMode = localStorage.getItem('goapps.flags.mode') || GAME.modes[0].id;
let activeRegion = localStorage.getItem('goapps.flags.region') || 'All';
let easyLevel = localStorage.getItem('goapps.flags.easy') === '1';
const modeDef = id => GAME.modes.find(m => m.id === id) || GAME.modes[0];

let g = null, raf = null, last = null, cancelCd = null, lastFrame = 0, lastEarned = [];
let heroStop = null;

/* ---------------------------------------------------------- scoring */
/**
 * Metric to score. The straight line from floor to ceiling still sets the top
 * of the scale, but a real attempt below the floor no longer scores zero: a
 * first run that scores 0, and a best of 0, tells a new player the game is
 * broken. Below the floor the score tails off from 80 towards 1, so every run
 * still ranks against the last one. Only doing nothing at all (no distance, no
 * hits) is still 0.
 */
function curveScore(metric, c) {
  const t = (metric - c.floor) / (c.ceil - c.floor);
  const higherIsBetter = c.ceil > c.floor;
  if (higherIsBetter && metric <= 0) return 0;
  if (t >= 0) return clamp(Math.round(80 + 920 * t), 0, 1000);
  return Math.max(1, Math.round(80 * Math.exp(3 * t)));
}

function score(metric, accuracy, modeId) {
  const c = modeDef(modeId).curve || GAME.curve;
  if (!isFinite(metric)) return 0;
  let s = curveScore(metric, c);
  if (GAME.useAccuracy && accuracy != null) s = Math.round(s * (0.55 + 0.45 * clamp(accuracy, 0, 1)));
  return s;
}

function trend(cv, values, h = 112) {
  if (!cv) return;
  const w = cv.clientWidth || (cv.parentElement ? cv.parentElement.clientWidth - 34 : 0);
  if (!w) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.height = h + 'px';
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  if (values.length < 2) {
    c.fillStyle = '#A9B4DC'; c.font = '500 12.5px Inter, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Not enough runs yet', w / 2, h / 2);
    return;
  }
  const pad = 10, max = Math.max(...values), min = Math.min(...values);
  const span = Math.max(1, max - min);
  const X = i => pad + i * (w - pad * 2) / (values.length - 1);
  const Y = v => h - pad - (v - min) / span * (h - pad * 2);
  const grd = c.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, '#4FD1FF'); grd.addColorStop(1, '#FFC53D');
  c.beginPath();
  values.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)));
  c.strokeStyle = grd; c.lineWidth = 2.8; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  c.lineTo(X(values.length - 1), h); c.lineTo(X(0), h); c.closePath();
  const fill = c.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, 'rgba(79,209,255,.22)'); fill.addColorStop(1, 'rgba(79,209,255,0)');
  c.fillStyle = fill; c.fill();
  c.fillStyle = '#FFC53D';
  c.beginPath(); c.arc(X(values.length - 1), Y(values[values.length - 1]), 4.5, 0, 7); c.fill();
}

/* -------------------------------------------------------- navigation */
const TABS = { home: 'home', atlas: 'atlas', records: 'records', more: 'more' };
const NO_TABS = ['run', 'result', 'modes', 'prerun'];

function go(name) {
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  $('tabs').classList.toggle('hidden', NO_TABS.includes(name));
  qsa('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (heroStop && name !== 'home') { heroStop(); heroStop = null; }
  if (name === 'home') home();
  if (name === 'modes') modes();
  if (name === 'prerun') prerun();
  if (name === 'atlas') atlas();
  if (name === 'records') records();
  if (name === 'more') more();
}

/* -------------------------------------------------------------- home */
function home() {
  const best = Store.bestIn(activeMode, activeRegion);
  $('best').textContent = best;
  const r = rankOf(best), n = nextOf(best);
  $('rank').textContent = r[0];
  $('toNext').textContent = n ? `${n[1] - best} points to ${n[0][0]}${n[0].slice(1).toLowerCase()}`
                              : 'Top rank reached';
  const st = Store.streak();
  $('streak').textContent = st === 1 ? '1 day' : `${st} days`;
  $('ctaSub').textContent =
    `${modeDef(activeMode).name} · ${activeRegion === 'All' ? 'whole world' : activeRegion}` +
    `${easyLevel ? ' · easy' : ''}`;

  if (!heroStop) heroStop = mountGlobe($('heroGlobe'), { palette: GLOBE_PALETTE });

  const learned = Store.learnedCount(), total = COUNTRIES.length, seen = Store.seenCount();
  $('learnCount').textContent = learned;
  $('learnOf').textContent = `of ${total} learned`;
  $('learnPct').textContent = Math.round(learned / total * 100) + '%';
  $('learnBar').style.width = (learned / total * 100).toFixed(1) + '%';
  $('learnNote').textContent = seen === 0
    ? 'A country is learned after three correct answers in a row.'
    : `${seen} met · ${total - seen} still unseen`;

  const d = dailySeed(), done = Store.dailyResult(d.key);
  $('daily').disabled = !!done;
  $('dailyNote').textContent = done ? `Done today · ${done.score}` : 'One run a day, same for everyone';

  trend($('trendHome'), Store.runs.filter(x => (x.mode || activeMode) === activeMode)
                                  .slice(-20).map(x => x.score));
}

/* ------------------------------------------------------------- modes */
function modes() {
  $('modeCards').innerHTML = GAME.modes.map(m => {
    const b = Store.bestIn(m.id, activeRegion);
    return `<button class="mode-card${m.id === activeMode ? ' on' : ''}" data-m="${m.id}">
      <span class="mode-ico"><svg viewBox="0 0 24 24" fill="currentColor"
        style="color:${m.id === activeMode ? '#FFC53D' : '#A9B4DC'}">${MODE_ICON[m.id] || ''}</svg></span>
      <span class="mode-meta"><b>${m.name}</b><span>${m.tagline}</span></span>
      <span class="mode-best"><b>${b || '—'}</b><span>BEST</span></span>
    </button>`;
  }).join('');
  qsa('[data-m]').forEach(b => b.onclick = () => {
    activeMode = b.dataset.m;
    try { localStorage.setItem('goapps.flags.mode', activeMode); } catch (e) {}
    go('prerun');
  });
}

/* ------------------------------------------------------------ prerun */
function prerun() {
  const md = modeDef(activeMode);
  $('preName').textContent = md.name;
  $('preTag').textContent = md.tagline;

  $('regionGrid').innerHTML = ['All', ...REGIONS].map(rg => {
    const col = REGION_COLOUR[rg];
    const on = rg === activeRegion;
    return `<button class="region${on ? ' on' : ''}" data-rg="${rg}"
      style="${on ? `color:${col};background:${col}1A` : ''}">
      <i style="background:${col}"></i>${rg === 'All' ? 'Whole world' : rg}</button>`;
  }).join('');
  qsa('[data-rg]').forEach(b => b.onclick = () => {
    activeRegion = b.dataset.rg;
    try { localStorage.setItem('goapps.flags.region', activeRegion); } catch (e) {}
    prerun();
  });

  $('levelSeg').innerHTML = `
    <button data-lv="easy" class="${easyLevel ? 'on' : ''}">Easy · ${EASY_COUNTRIES.length}</button>
    <button data-lv="all" class="${easyLevel ? '' : 'on'}">Everything · ${COUNTRIES.length}</button>`;
  qsa('[data-lv]').forEach(b => b.onclick = () => {
    easyLevel = b.dataset.lv === 'easy';
    try { localStorage.setItem('goapps.flags.easy', easyLevel ? '1' : '0'); } catch (e) {}
    prerun();
  });

  const pool = (easyLevel ? EASY_COUNTRIES : COUNTRIES)
    .filter(c => activeRegion === 'All' || c.r === activeRegion);
  $('startSub').textContent = `${pool.length} countries in play`;
}

/* --------------------------------------------------------------- run */
function start(daily) {
  const seed = daily ? dailySeed().seed : (Math.random() * 2 ** 32) >>> 0;
  go('run');
  Snd.unlock();
  Snd.setEnabled(Store.settings.sound !== false);
  $('hint').textContent = GAME.hint || '';
  $('prog').style.width = '0%';
  $('ov').innerHTML = '';
  $('cv').style.display = 'none';

  g = {
    cv: $('cv'), c: $('cv').getContext('2d'), w: 0, h: 0,
    rng: mulberry32(seed), seed, daily,
    mode: activeMode, region: activeRegion, easy: easyLevel,
    t0: 0, now: 0, elapsed: 0, started: false, continued: 0,
    custom: {}, pointer: { x: -999, y: -999, down: false },
    overlay: $('ov'), snd: Snd,
    haptics: Store.settings.haptics !== false,
    buzz(p) { if (this.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } },
    finish() { end(); }
  };
  if (GAME.init) GAME.init(g);
  countdown(3, () => {
    g.t0 = performance.now(); g.now = g.t0; lastFrame = g.t0; g.started = true;
    raf = requestAnimationFrame(loop);
  });
}

function countdown(n, done) {
  const el = $('cd'), num = $('cdNum');
  el.hidden = false; num.textContent = n; Snd.tick();
  let i = n;
  const iv = setInterval(() => {
    i--;
    if (i <= 0) { clearInterval(iv); el.hidden = true; Snd.tick(true); cancelCd = null; done(); return; }
    num.textContent = i; Snd.tick();
  }, 620);
  cancelCd = () => { clearInterval(iv); el.hidden = true; cancelCd = null; };
}

function stop() { if (raf) cancelAnimationFrame(raf); raf = null; if (g) g.started = false; }

function loop(ts) {
  if (!g || !g.started) return;
  lastFrame = ts; g.now = ts; g.elapsed = ts - g.t0;
  const hud = GAME.hud ? GAME.hud(g) : [];
  ['A', 'B', 'C'].forEach((k, i) => {
    $('h' + k).innerHTML = hud[i] ? hud[i].v : '';
    $('k' + k).textContent = hud[i] ? hud[i].k : '';
  });
  $('prog').style.width = clamp((GAME.progress ? GAME.progress(g) : 0) * 100, 0, 100).toFixed(1) + '%';
  if (GAME.done && GAME.done(g)) { end(); return; }
  raf = requestAnimationFrame(loop);
}

async function end() {
  if (!g) return;
  stop();
  if (g.custom.globeStop) { g.custom.globeStop(); g.custom.globeStop = null; }
  const metric = GAME.metric ? GAME.metric(g) : 0;
  const prevBest = Store.bestIn(g.mode, g.region);
  const s = score(metric, null, g.mode);
  const run = Store.addRun({ score: s, metric, ms: Math.round(g.elapsed), seed: g.seed,
                             daily: !!g.daily, mode: g.mode, region: g.region, easy: !!g.easy });
  if (g.daily) Store.setDaily(dailySeed().key, s);

  const earned = [];
  for (const m of GAME.missions || []) {
    if (Store.missionDone(m.id)) continue;
    let ok = false;
    try { ok = m.test(run, g); } catch (e) { ok = false; }
    if (ok && Store.completeMission(m.id)) earned.push(m);
  }
  lastEarned = earned;
  last = { run, prevBest, isBest: s > prevBest, g };
  Snd.finish(last.isBest);
  go('result');
  result();
  await Ads.maybeInterstitial({ isBest: last.isBest });
}

function result() {
  const { run, prevBest, isBest, g: rg } = last;
  const md = modeDef(run.mode);
  $('resTitle').textContent = run.daily ? 'DAILY CHALLENGE'
    : `${md.name.toUpperCase()} · ${(run.region || 'All').toUpperCase()}`;
  $('resScore').textContent = run.score;
  $('resBadge').textContent = isBest && prevBest ? `NEW BEST  +${run.score - prevBest}`
                            : isBest ? 'FIRST RUN HERE' : `BEST ${prevBest}`;
  $('resMetric').textContent = GAME.metricLabel ? GAME.metricLabel(rg) : '';
  $('bars').innerHTML = (GAME.breakdown ? GAME.breakdown(rg) : []).map(b => `
    <div class="bar"><div class="bar-t"><span>${b.name}</span><span>${b.value}</span></div>
      <div class="bar-track"><div class="bar-fill" data-f="${b.frac}"></div></div></div>`).join('');
  requestAnimationFrame(() => qsa('.bar-fill').forEach(el => {
    el.style.width = clamp(+el.dataset.f, 0, 1) * 100 + '%';
  }));
  $('newMissions').innerHTML = lastEarned.map(m =>
    `<div class="new-mission">MISSION COMPLETE · ${m.text}</div>`).join('');
  trend($('trend'), Store.runs.filter(x => (x.mode || run.mode) === run.mode)
                              .slice(-20).map(x => x.score), 120);
  const rb = $('rewardBtn');
  rb.style.display = GAME.rewardDetail ? '' : 'none';
  rb.disabled = false;
}

/* ------------------------------------------------------------- atlas */
let atlasRegion = 'All', atlasQuery = '';

function atlas() {
  const host = $('atlasRegions');
  host.innerHTML = ['All', ...REGIONS].map(r =>
    `<button class="chip${r === atlasRegion ? ' on' : ''}" data-ar="${r}"
      style="${r === atlasRegion ? `color:${REGION_COLOUR[r]}` : ''}">${r}</button>`).join('');
  host.querySelectorAll('[data-ar]').forEach(b => b.onclick = () => { atlasRegion = b.dataset.ar; atlas(); });

  const q = atlasQuery.trim().toLowerCase();
  const list = COUNTRIES.filter(c =>
    (atlasRegion === 'All' || c.r === atlasRegion) &&
    (!q || c.n.toLowerCase().includes(q) || c.cap.toLowerCase().includes(q)));
  $('atlasCount').textContent = `${list.length} ${list.length === 1 ? 'country' : 'countries'}`;

  $('atlasList').innerHTML = list.length ? list.map(c => {
    const p = Store.progressFor(c.n);
    const cls = !p ? '' : (p.streak >= 3 ? ' learned' : ' seen');
    return `<div class="atlas-row" data-country="${c.n.replace(/"/g, '&quot;')}">
      <span class="atlas-flag">${c.f ? flagSVG(c.f) : '<span>NO FLAG</span>'}</span>
      <span class="atlas-meta"><span class="atlas-n">${c.n}</span>
        <span class="atlas-c"><i class="rdot" style="background:${REGION_COLOUR[c.r]}"></i>${c.cap} · ${
          p ? `${p.ok}/${p.seen} right` : 'not met yet'}</span></span>
      <span class="atlas-dot${cls}"></span></div>`;
  }).join('') : '<div class="atlas-empty">Nothing matches that.</div>';

  qsa('[data-country]').forEach(row => row.onclick = () => showCountry(row.dataset.country));
}

function showCountry(name) {
  const c = COUNTRIES.find(x => x.n === name);
  if (!c) return;
  const p = Store.progressFor(c.n);
  const colour = REGION_COLOUR[c.r];
  const el = document.createElement('div');
  el.className = 'detail';
  el.innerHTML = `<div class="box">
    ${c.f ? `<div class="d-flag">${flagSVG(c.f)}</div>` : ''}
    <div class="d-globe" id="dGlobe"></div>
    <div class="d-name">${c.n}</div>
    <div class="d-row">Capital: <b>${c.cap}</b></div>
    <div class="d-row">${Math.abs(c.ll[0]).toFixed(0)}° ${c.ll[0] >= 0 ? 'N' : 'S'}, ${
      Math.abs(c.ll[1]).toFixed(0)}° ${c.ll[1] >= 0 ? 'E' : 'W'}</div>
    <div class="d-row">${p ? `${p.ok} of ${p.seen} right${p.streak >= 3 ? ' · learned' : ''}`
                           : 'Not met yet'}</div>
    <div class="d-chip" style="background:${colour};color:#0E1430">${c.r}</div>
    <button class="ghost d-close">CLOSE</button></div>`;
  document.body.appendChild(el);
  const stopG = mountGlobe(el.querySelector('#dGlobe'), { pin: c.ll, spin: false, palette: GLOBE_PALETTE });
  const close = () => { stopG(); el.remove(); };
  el.querySelector('.d-close').onclick = close;
  el.onclick = e => { if (e.target === el) close(); };
}

/* ----------------------------------------------------------- records */
function records() {
  const regions = ['All', ...REGIONS];
  const runs = [...Store.runs].sort((a, b) => b.score - a.score).slice(0, 10);
  $('recTop').innerHTML = '<div class="card-h">Your ten best runs</div>' +
    (runs.length ? runs.map((r, i) => {
      const md = modeDef(r.mode);
      return `<div class="rec"><span class="pos${i < 3 ? ' top' : ''}">${i + 1}</span>
        <span class="who"><b>${md.name}${r.daily ? ' · daily' : ''}</b>
          <span>${r.region || 'All'} · ${new Date(r.at).toLocaleDateString()}</span></span>
        <span class="sc">${r.score}</span></div>`;
    }).join('') : '<p class="hint-line">No runs yet.</p>');

  let grid = '<div class="card-h">Best by mode and region</div>' +
    '<div class="grid-head"><span style="text-align:left">MODE</span>' +
    regions.map(r => `<span>${r === 'All' ? 'ALL' : r.slice(0, 3).toUpperCase()}</span>`).join('') +
    '</div>';
  for (const m of GAME.modes) {
    grid += `<div class="grid-row"><b>${m.name}</b>` + regions.map(r => {
      const v = Store.bestIn(m.id, r);
      return `<span class="${v ? 'has' : ''}">${v || '·'}</span>`;
    }).join('') + '</div>';
  }
  $('recGrid').innerHTML = grid;
}

/* -------------------------------------------------------------- more */
function more() {
  const all = Store.runs;
  const ms = all.reduce((a, r) => a + (r.ms || 0), 0);
  $('statTotals').innerHTML = '<div class="card-h">All time</div>' + [
    ['Runs', all.length],
    ['Time played', ms > 3600000 ? `${(ms / 3600000).toFixed(1)} h` : `${Math.round(ms / 60000)} min`],
    ['Day streak', Store.streak()],
    ['Dailies done', Store.dailyCount()],
    ['Countries learned', `${Store.learnedCount()}/${COUNTRIES.length}`],
    ['Countries met', `${Store.seenCount()}/${COUNTRIES.length}`],
    ['Missions', `${Store.missionCount()}/${GAME.missions.length}`]
  ].map(([k, v]) => `<div class="stat-row"><span>${k}</span><span>${v}</span></div>`).join('');

  trend($('statTrend'), all.slice(-30).map(r => r.score), 130);

  $('missionList').innerHTML = GAME.missions.map(m =>
    `<div class="mission${Store.missionDone(m.id) ? ' done' : ''}">
      <span class="tick"></span><span class="txt">${m.text}</span></div>`).join('');

  $('statBests').innerHTML = '<div class="card-h">Best by mode</div>' + GAME.modes.map(m =>
    `<div class="stat-row"><span>${m.name}</span><span>${Store.best(m.id) || '—'}</span></div>`).join('');
}

/* -------------------------------------------------------------- bind */
qsa('#tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));
qsa('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('play').onclick = () => go('modes');
$('start').onclick = () => start(false);
$('daily').onclick = () => start(true);
$('again').onclick = () => start(false);
$('quit').onclick = () => {
  if (cancelCd) cancelCd();
  if (g && g.custom.globeStop) { g.custom.globeStop(); g.custom.globeStop = null; }
  stop(); go('home');
};
$('rewardBtn').onclick = async () => {
  const btn = $('rewardBtn');
  btn.disabled = true;
  const earned = await Ads.rewarded('See every answer');
  if (!earned) { btn.disabled = false; return; }
  btn.style.display = 'none';
  const card = document.createElement('div');
  card.className = 'card';
  card.style.textAlign = 'left';
  card.innerHTML = GAME.rewardDetail(last.g, last.run);
  $('bars').after(card);
};
$('share').onclick = () => {
  const t = `Flagly · ${last.run.score}` + (GAME.metricLabel ? `\n${GAME.metricLabel(last.g)}` : '');
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else navigator.clipboard?.writeText(t);
};
$('atlasSearch').oninput = e => { atlasQuery = e.target.value; atlas(); };
$('setSound').checked = Store.settings.sound !== false;
$('setHaptics').checked = Store.settings.haptics !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => Store.setSetting('haptics', e.target.checked);
$('removeAds').onclick = () => {
  if (Ads.removed) return;
  if (confirm('Remove ads? (prototype: no payment is taken)')) {
    Ads.purchaseRemoveAds(); $('removeAds').textContent = 'Ads removed';
  }
};
if (Ads.removed) $('removeAds').textContent = 'Ads removed';
$('resetConsent').onclick = async () => { Store.setConsent(null); await Ads.ensureConsent(); };
if (!Ads.enabled) { $('removeAds').style.display = 'none'; $('resetConsent').style.display = 'none'; }
$('resetData').onclick = () => {
  if (confirm('Delete every run, mission and setting?')) { Store.reset(); go('home'); }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && g && g.started) { stop(); go('home'); }
});
window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });

go('home');
window.__game = { GAME, Store, Ads, go, start, get g() { return g; } };
