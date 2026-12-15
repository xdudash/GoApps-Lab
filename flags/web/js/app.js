// Flags — app shell: screens, run loop, scoring, result, advertising hooks.
// This file belongs to Flags; nothing here is shared with another game.
import { GAME } from './game.js';
import { COUNTRIES, REGIONS, REGION_COLOUR, EASY_COUNTRIES, flagSVG } from './data.js';
import { mountGlobe } from './globe.js';
import { GLOBE_PALETTE } from './game.js';
import { Store } from './store.js';
import { Ads } from './ads.js';
import { mulberry32, dailySeed } from './rng.js';
import * as Snd from './audio.js';
import { createFx } from './fx.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const USES_CANVAS = false;
const COUNTDOWN = true;

const RANKS = [
  ['BRONZE', 0], ['SILVER', 200], ['GOLD', 350], ['PLATINUM', 500],
  ['DIAMOND', 650], ['MASTER', 780], ['GRANDMASTER', 890]
];
const rankOf = v => RANKS.reduce((a, r) => v >= r[1] ? r : a, RANKS[0]);
const nextOf = v => RANKS.find(r => r[1] > v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let activeMode = (GAME.modes && GAME.modes[0] && GAME.modes[0].id) || 'main';
let activeRegion = localStorage.getItem('goapps.flags.region') || 'All';
let easyLevel = localStorage.getItem('goapps.flags.easy') === '1';
const modeDef = id => (GAME.modes || []).find(m => m.id === id) || null;

function score(metric, accuracy, modeId) {
  const md = modeDef(modeId);
  const c = (md && md.curve) || GAME.curve;
  if (!isFinite(metric)) return 0;
  let s = clamp(Math.round(1000 * (metric - c.floor) / (c.ceil - c.floor)), 0, 1000);
  if (GAME.useAccuracy && accuracy != null) s = Math.round(s * (0.55 + 0.45 * clamp(accuracy, 0, 1)));
  return s;
}

function trend(cv, values, h = 112) {
  const w = cv.clientWidth || (cv.parentElement ? cv.parentElement.clientWidth - 36 : 0);
  if (!w) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.height = h + 'px';
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
  if (values.length < 2) {
    c.fillStyle = muted; c.font = '500 12px Inter, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Not enough runs yet', w / 2, h / 2);
    return;
  }
  const pad = 10, max = Math.max(...values), min = Math.min(...values);
  const span = Math.max(1, max - min);
  const X = i => pad + i * (w - pad * 2) / (values.length - 1);
  const Y = v => h - pad - (v - min) / span * (h - pad * 2);
  c.beginPath();
  values.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)));
  c.strokeStyle = accent; c.lineWidth = 2.4; c.lineJoin = 'round'; c.lineCap = 'round';
  c.stroke();
  c.fillStyle = accent;
  c.beginPath(); c.arc(X(values.length - 1), Y(values[values.length - 1]), 4, 0, 7); c.fill();
}

let g = null, raf = null, last = null, cancelCd = null, lastFrame = 0, lastEarned = [];

let artRaf = null;
/** The home screen draws a motif from the game itself, so the two screens a
 *  player sees most do not look like another game wearing a different colour. */
function startArt() {
  const cv = $('homeArt');
  if (!cv || !GAME.homeArt) return;
  stopArt();
  const c = cv.getContext('2d');
  const t0 = performance.now();
  const frame = ts => {
    const r = cv.getBoundingClientRect();
    if (!r.width) { artRaf = requestAnimationFrame(frame); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (cv.width !== Math.round(r.width * dpr)) {
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, r.width, r.height);
    // The first rAF timestamp can predate t0, which would make every motif
    // run on a negative clock.
    GAME.homeArt(c, r.width, r.height, Math.max(0, ts - t0));
    artRaf = requestAnimationFrame(frame);
  };
  artRaf = requestAnimationFrame(frame);
}
function stopArt() { if (artRaf) cancelAnimationFrame(artRaf); artRaf = null; }

function go(name) {
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  if (name === 'home') { home(); startArt(); } else stopArt();
  if (name === 'stats') stats();
  if (name === 'atlas') atlas();
  if (name === 'records') records();
}

function renderModes() {
  const host = $('modeChips');
  if (!host || !GAME.modes || GAME.modes.length < 2) { if (host) host.style.display = 'none'; return; }
  host.innerHTML = GAME.modes.map(m =>
    `<button class="chip${m.id === activeMode ? ' on' : ''}" data-mode="${m.id}">${m.name}</button>`
  ).join('');
  host.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    activeMode = b.dataset.mode;
    home();
  });
  const md = modeDef(activeMode);
  $('modeNote').textContent = md ? md.tagline : '';

  // A region drill is the difference between a quiz you beat once and one you
  // come back to: Europe is a different game from Africa.
  const rhost = $('regionChips');
  if (rhost && GAME.regions) {
    rhost.innerHTML = GAME.regions.map(r =>
      `<button class="chip${r === activeRegion ? ' on' : ''}" data-region="${r}">${r}</button>`
    ).join('');
    rhost.querySelectorAll('[data-region]').forEach(b => b.onclick = () => {
      activeRegion = b.dataset.region;
      try { localStorage.setItem('goapps.flags.region', activeRegion); } catch (e) {}
      home();
    });
    rhost.querySelectorAll('[data-region]').forEach(b => {
      const col = REGION_COLOUR[b.dataset.region];
      if (col && b.classList.contains('on')) {
        b.style.borderColor = col; b.style.color = col;
        b.style.background = col + '1F';
      }
    });
  }

  // Easy is the whole point of the level row: a first run you can finish.
  const lhost = $('levelChips');
  if (lhost) {
    const levels = [
      ['easy', 'Easy', `${EASY_COUNTRIES.length} well-known countries`],
      ['all', 'Everything', `all ${COUNTRIES.length} countries`]
    ];
    lhost.innerHTML = levels.map(([id, label]) =>
      `<button class="chip${(id === 'easy') === easyLevel ? ' on' : ''}" data-level="${id}">${label}</button>`
    ).join('');
    lhost.querySelectorAll('[data-level]').forEach(b => b.onclick = () => {
      easyLevel = b.dataset.level === 'easy';
      try { localStorage.setItem('goapps.flags.easy', easyLevel ? '1' : '0'); } catch (e) {}
      home();
    });
    const lv = levels.find(([id]) => (id === 'easy') === easyLevel);
    $('modeNote').textContent = `${md ? md.tagline : ''}  ·  ${lv[2]}`;
  }
}

function home() {
  renderModes();
  const best = Store.bestIn(activeMode, activeRegion);
  $('best').textContent = best;
  const r = rankOf(best), n = nextOf(best);
  $('rank').textContent = r[0];
  $('toNext').textContent = n ? `${n[1] - best} points to ${n[0][0]}${n[0].slice(1).toLowerCase()}`
                             : 'Top rank reached';
  const st = Store.streak();
  $('streak').textContent = st === 1 ? '1 day streak' : `${st} day streak`;
  const l = Store.last();
  $('lastScore').textContent = l ? l.score : '—';
  $('weekRuns').textContent = Store.since(7 * 864e5).length;
  const learned = Store.learnedCount();
  const total = COUNTRIES.length;
  $('learnCount').textContent = learned;
  $('learnOf').textContent = `of ${total} countries`;
  $('learnBar').style.width = (learned / total * 100).toFixed(1) + '%';
  const seen = Store.seenCount();
  $('learnNote').textContent = seen === 0
    ? 'A country counts as learned after three correct answers in a row.'
    : `${seen} met · ${total - seen} not seen yet · learned after three in a row`;

  trend($('trendHome'),
        Store.runs.filter(r => (r.mode || activeMode) === activeMode &&
                               (r.region || 'All') === activeRegion)
                  .slice(-20).map(x => x.score));
  const d = dailySeed(), done = Store.dailyResult(d.key);
  $('daily').disabled = !!done;
  $('daily').textContent = done ? `DAILY DONE · ${done.score}` : 'DAILY CHALLENGE';
}


/** Shown once, before the first run. A player who has to work out the rules
 *  from a one-line hint is a player who quits on the first attempt. */
const ONBOARD_KEY = 'goapps.flags.onboarded';
function onboard() {
  if (localStorage.getItem(ONBOARD_KEY)) return Promise.resolve();
  return new Promise(resolve => {
    const el = document.createElement('div');
    el.className = 'ad-layer';
    el.innerHTML = `
      <div class="ad-box" style="text-align:left">
        <div class="ad-tag">HOW FLAGS WORKS</div>
        <p class="small muted" style="margin:0 0 10px">Twenty questions, one clock that never stops.</p><p class="small muted" style="margin:0 0 10px">A wrong answer adds five seconds instead of ending the run.</p><p class="small muted" style="margin:0 0 10px">Knowing them is not enough. Knowing them fast is.</p>
        <button class="ad-skip primary" style="width:100%;margin-top:14px">GOT IT</button>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('button').onclick = () => {
      try { localStorage.setItem(ONBOARD_KEY, '1'); } catch (e) {}
      el.remove(); resolve();
    };
  });
}

async function start(daily) {
  await onboard();
  const seed = daily ? dailySeed().seed : (Math.random() * 2 ** 32) >>> 0;
  go('run');
  Snd.unlock();
  Snd.setEnabled(Store.settings.sound !== false);
  $('hint').textContent = GAME.hint || '';
  $('prog').style.width = '0%';
  $('ov').innerHTML = '';
  const cv = $('cv');
  cv.style.display = USES_CANVAS ? 'block' : 'none';

  g = {
    cv, c: cv.getContext('2d'), w: 0, h: 0, dpr: 1,
    rng: mulberry32(seed), seed, daily, mode: activeMode, region: activeRegion,
    easy: easyLevel,
    t0: 0, now: 0, elapsed: 0, started: false, continued: 0,
    custom: {}, pointer: { x: -999, y: -999, down: false },
    overlay: $('ov'), snd: Snd, fx: createFx(),
    haptics: Store.settings.haptics !== false,
    buzz(p) { if (this.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } },
    finish() { end(); }
  };
  resize();
  if (GAME.init) GAME.init(g);

  const begin = () => { g.t0 = performance.now(); g.now = g.t0; lastFrame = g.t0; g.started = true;
                        raf = requestAnimationFrame(loop); };
  if (COUNTDOWN) countdown(3, begin); else begin();
}

function countdown(n, done) {
  const el = $('cd'), num = $('cdNum');
  el.hidden = false; num.textContent = n; Snd.tick();
  let i = n;
  const iv = setInterval(() => {
    i--;
    if (i <= 0) { clearInterval(iv); el.hidden = true; Snd.tick(true); cancelCd = null; done(); return; }
    num.textContent = i; Snd.tick();
  }, 650);
  cancelCd = () => { clearInterval(iv); el.hidden = true; cancelCd = null; };
}

function stop() { if (raf) cancelAnimationFrame(raf); raf = null; if (g) g.started = false; }

function loop(ts) {
  if (!g || !g.started) return;
  const dt = Math.min(ts - lastFrame, 50);
  lastFrame = ts; g.now = ts; g.elapsed = ts - g.t0;

  if (GAME.update) GAME.update(g, dt);
  if (USES_CANVAS && GAME.draw) {
    g.c.clearRect(0, 0, g.w, g.h);
    const shifted = g.fx.begin(g.c, dt);
    GAME.draw(g, g.c);
    g.fx.update(dt);
    g.fx.draw(g.c);
    g.fx.end(g.c, shifted);
  }

  const hud = GAME.hud ? GAME.hud(g) : [];
  ['A', 'B', 'C'].forEach((k, i) => {
    $('h' + k).textContent = hud[i] ? hud[i].v : '';
    $('k' + k).textContent = hud[i] ? hud[i].k : '';
  });
  $('prog').style.width = clamp((GAME.progress ? GAME.progress(g) : 0) * 100, 0, 100).toFixed(1) + '%';

  if (GAME.done && GAME.done(g)) { offerContinue(); return; }
  raf = requestAnimationFrame(loop);
}

/** A rewarded continue is offered only where the game supports one, never in
 *  the daily challenge, and never more than once per run: a ranking you can
 *  buy your way up is worthless. */
async function offerContinue() {
  stop();
  if (!GAME.canContinue || g.daily || g.continued >= 1 || Ads.removed || !GAME.canContinue(g)) {
    end(); return;
  }
  const choice = await new Promise(resolve => {
    g.overlay.innerHTML = `
      <div style="text-align:center">
        <div class="label" style="margin-bottom:10px">RUN OVER</div>
        <button class="btn primary" id="contBtn" style="margin-bottom:10px">WATCH AD · CONTINUE</button>
        <button class="btn ghost" id="endBtn">END RUN</button>
      </div>`;
    $('contBtn').onclick = () => resolve(true);
    $('endBtn').onclick = () => resolve(false);
  });
  g.overlay.innerHTML = '';
  if (!choice) { end(); return; }
  const earned = await Ads.rewarded('Continue this run');
  if (!earned) { end(); return; }
  g.continued++;
  GAME.applyContinue(g);
  g.started = true; lastFrame = performance.now();
  raf = requestAnimationFrame(loop);
}

async function end() {
  if (!g) return;
  stop();
  const metric = GAME.metric ? GAME.metric(g) : 0;
  const accuracy = GAME.accuracy ? GAME.accuracy(g) : null;
  const prevBest = Store.best(g.mode);
  const s = score(metric, accuracy, g.mode);
  const run = Store.addRun({ score: s, metric, accuracy, ms: Math.round(g.elapsed),
                            seed: g.seed, daily: !!g.daily, continued: g.continued,
                            mode: g.mode, region: g.region });

  // Missions are checked once the run is scored, so a mission can read both the
  // finished run and the state the game left behind.
  const earned = [];
  for (const m of GAME.missions || []) {
    if (Store.missionDone(m.id)) continue;
    let ok = false;
    try { ok = m.test(run, g); } catch (e) { ok = false; }
    if (ok && Store.completeMission(m.id)) earned.push(m);
  }
  lastEarned = earned;
  if (g.daily) Store.setDaily(dailySeed().key, s);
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
                            : (md ? md.name.toUpperCase() : 'FLAGS');
  $('resScore').textContent = run.score;
  $('resBadge').textContent = isBest && prevBest ? `NEW BEST  +${run.score - prevBest}`
                            : isBest ? 'FIRST RUN' : `BEST ${prevBest}`;
  $('resMetric').textContent = GAME.metricLabel ? GAME.metricLabel(rg) : '';
  const bars = GAME.breakdown ? GAME.breakdown(rg) : [];
  $('bars').innerHTML = bars.map(b => `
    <div class="bar">
      <div class="bar-t"><span>${b.name}</span><span>${b.value}</span></div>
      <div class="bar-track"><div class="bar-fill" data-f="${b.frac}"></div></div>
    </div>`).join('');
  requestAnimationFrame(() => qsa('.bar-fill').forEach(el => {
    el.style.width = clamp(+el.dataset.f, 0, 1) * 100 + '%';
  }));
  trend($('trend'), Store.runsIn(run.mode).slice(-20).map(x => x.score), 120);

  const nm = $('newMissions');
  if (nm) {
    nm.innerHTML = lastEarned.map(m =>
      `<div class="new-mission">MISSION COMPLETE · ${m.text}</div>`).join('');
  }

  const rb = $('rewardBtn');
  rb.style.display = GAME.rewardDetail && !GAME.canContinue ? '' : 'none';
  rb.disabled = false;
  rb.textContent = 'Review your slowest answers';
}

function records() {
  const modes = GAME.modes || [];
  const regions = ['All', ...REGIONS];
  const runs = [...Store.runs].sort((a, b) => b.score - a.score).slice(0, 10);

  $('recTop').innerHTML = '<div class="label" style="margin-bottom:4px">YOUR TEN BEST RUNS</div>' +
    (runs.length ? runs.map((r, i) => {
      const md = modes.find(m => m.id === (r.mode || modes[0].id));
      const d = new Date(r.at);
      return `<div class="rec">
        <span class="pos${i < 3 ? ' top' : ''}">${i + 1}</span>
        <span class="who"><b>${md ? md.name : 'Sprint'}${r.daily ? ' · daily' : ''}</b>
          <span>${r.region || 'All'} · ${d.toLocaleDateString()}</span></span>
        <span class="sc">${r.score}</span>
      </div>`;
    }).join('') : '<p class="small muted" style="margin-top:8px">No runs yet.</p>');

  // best per mode and region: the grid is the thing worth filling in
  let grid = '<div class="label" style="margin-bottom:2px">BEST BY MODE AND REGION</div>' +
    '<div class="grid-head"><span style="text-align:left">MODE</span>' +
    regions.map(r => `<span>${r === 'All' ? 'ALL' : r.slice(0, 3).toUpperCase()}</span>`).join('') +
    '</div>';
  for (const m of modes) {
    grid += `<div class="grid-row"><b>${m.name}</b>` +
      regions.map(r => {
        const v = Store.bestIn(m.id, r);
        return `<span class="${v ? 'has' : ''}">${v || '·'}</span>`;
      }).join('') + '</div>';
  }
  $('recGrid').innerHTML = grid;
}

let atlasRegion = 'All';
let atlasQuery = '';

/** The atlas is the half the app was missing: somewhere to look a country up
 *  instead of only being tested on it. */
function atlas() {
  const host = $('atlasRegions');
  const regions = ['All', ...REGIONS];
  host.innerHTML = regions.map(r =>
    `<button class="chip${r === atlasRegion ? ' on' : ''}" data-ar="${r}">${r}</button>`).join('');
  host.querySelectorAll('[data-ar]').forEach(b => b.onclick = () => {
    atlasRegion = b.dataset.ar; atlas();
  });

  const q = atlasQuery.trim().toLowerCase();
  const list = COUNTRIES.filter(c =>
    (atlasRegion === 'All' || c.r === atlasRegion) &&
    (!q || c.n.toLowerCase().includes(q) || c.cap.toLowerCase().includes(q)));

  $('atlasCount').textContent = `${list.length} ${list.length === 1 ? 'country' : 'countries'}` +
    (atlasRegion === 'All' ? '' : ` in ${atlasRegion}`);

  $('atlasList').innerHTML = list.length ? list.map((c, idx) => {
    const p = Store.progressFor(c.n);
    const cls = !p ? '' : (p.streak >= 3 ? ' learned' : ' seen');
    const flag = c.f ? flagSVG(c.f) : '<span>NO FLAG</span>';
    const stat = p ? `${p.ok}/${p.seen} correct` : 'not met yet';
    return `<div class="atlas-row" data-country="${c.n.replace(/"/g, '&quot;')}">
      <span class="atlas-flag">${flag}</span>
      <span class="atlas-meta">
        <span class="atlas-n">${c.n}</span>
        <span class="atlas-c"><i class="rdot" style="background:${REGION_COLOUR[c.r]}"></i>${c.cap} · ${c.r} · ${stat}</span>
      </span>
      <span class="atlas-dot${cls}"></span>
    </div>`;
  }).join('') : '<div class="atlas-empty">Nothing matches that.</div>';

  $('atlasList').querySelectorAll('[data-country]').forEach(row => {
    row.onclick = () => showCountry(row.dataset.country);
  });
}

/** A country card: the flag, where it is, and what you know about it. */
function showCountry(name) {
  const c = COUNTRIES.find(x => x.n === name);
  if (!c) return;
  const p = Store.progressFor(c.n);
  const colour = REGION_COLOUR[c.r] || REGION_COLOUR.All;
  const el = document.createElement('div');
  el.className = 'detail';
  el.innerHTML = `
    <div class="box">
      ${c.f ? `<div class="d-flag">${flagSVG(c.f)}</div>` : ''}
      <div class="d-globe" id="dGlobe"></div>
      <div class="d-name">${c.n}</div>
      <div class="d-row">Capital: <b>${c.cap}</b></div>
      <div class="d-row">${c.ll[0].toFixed(0)}° ${c.ll[0] >= 0 ? 'N' : 'S'},
        ${Math.abs(c.ll[1]).toFixed(0)}° ${c.ll[1] >= 0 ? 'E' : 'W'}</div>
      <div class="d-row">${p ? `You answered ${p.ok} of ${p.seen} right${p.streak >= 3 ? ' · learned' : ''}`
                             : 'You have not met this country yet'}</div>
      <div class="d-chip" style="background:${colour};color:#0C1428">${c.r}</div>
      <button class="btn ghost d-close">CLOSE</button>
    </div>`;
  document.body.appendChild(el);
  const stop = mountGlobe(el.querySelector('#dGlobe'),
                          { pin: c.ll, spin: false, palette: GLOBE_PALETTE });
  const close = () => { stop(); el.remove(); };
  el.querySelector('.d-close').onclick = close;
  el.onclick = e => { if (e.target === el) close(); };
}

function stats() {
  const all = Store.runs;
  trend($('statTrend'), all.slice(-30).map(r => r.score), 130);

  const modes = GAME.modes || [{ id: 'main', name: 'FLAGS' }];
  $('statBests').innerHTML = '<div class="label" style="margin-bottom:4px">BEST BY MODE</div>' +
    modes.map(m => `<div class="stat-row"><span>${m.name}</span>
      <span>${Store.best(m.id) || '—'}</span></div>`).join('');

  const ms = all.reduce((a, r) => a + (r.ms || 0), 0);
  const totals = [
    ['Runs', all.length],
    ['Time played', ms > 3600000 ? `${(ms / 3600000).toFixed(1)} h` : `${Math.round(ms / 60000)} min`],
    ['Day streak', Store.streak()],
    ['Dailies done', Store.dailyCount()],
    ['Countries learned', `${Store.learnedCount()}/${COUNTRIES.length}`],
    ['Countries met', `${Store.seenCount()}/${COUNTRIES.length}`],
    ['Missions', `${Store.missionCount()}/${(GAME.missions || []).length}`]
  ];
  $('statTotals').innerHTML = '<div class="label" style="margin-bottom:4px">ALL TIME</div>' +
    totals.map(([k, v]) => `<div class="stat-row"><span>${k}</span><span>${v}</span></div>`).join('');

  $('missionList').innerHTML = (GAME.missions || []).map(m => {
    const done = Store.missionDone(m.id);
    return `<div class="mission${done ? ' done' : ''}"><span class="tick"></span>
            <span class="txt">${m.text}</span></div>`;
  }).join('') || '<p class="small muted">No missions in this build.</p>';
}

/* ------------------------------------------------------------------ bind */
$('play').onclick = () => start(false);
$('daily').onclick = () => start(true);
$('again').onclick = () => start(false);
$('quit').onclick = () => { if (cancelCd) cancelCd(); stop(); go('home'); };
qsa('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('settingsBtn').onclick = () => go('settings');
if ($('statsBtn')) $('statsBtn').onclick = () => go('stats');
if ($('atlasBtn')) $('atlasBtn').onclick = () => go('atlas');
if ($('recordsBtn')) $('recordsBtn').onclick = () => go('records');
if ($('atlasSearch')) $('atlasSearch').oninput = e => { atlasQuery = e.target.value; atlas(); };
if ($('resetData2')) $('resetData2').onclick = () => {
  if (confirm('Delete every run, mission and setting?')) { Store.reset(); go('home'); }
};

$('rewardBtn').onclick = async () => {
  const btn = $('rewardBtn');
  btn.disabled = true;
  const earned = await Ads.rewarded('Review your slowest answers');
  if (!earned) { btn.disabled = false; return; }
  btn.style.display = 'none';
  const html = GAME.rewardDetail(last.g, last.run);
  const card = document.createElement('div');
  card.className = 'card';
  card.style.textAlign = 'left';
  card.innerHTML = html;
  $('bars').after(card);
};

$('share').onclick = () => {
  const t = `Flags · ${last.run.score}` + (GAME.metricLabel ? `\n${GAME.metricLabel(last.g)}` : '');
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else navigator.clipboard?.writeText(t);
};

$('setSound').checked = Store.settings.sound !== false;
$('setHaptics').checked = Store.settings.haptics !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => Store.setSetting('haptics', e.target.checked);
$('removeAds').onclick = () => {
  if (Ads.removed) return;
  if (confirm('Remove ads from Flags? (prototype: no payment is taken)')) {
    Ads.purchaseRemoveAds();
    $('removeAds').textContent = 'ADS REMOVED';
  }
};
if (Ads.removed) $('removeAds').textContent = 'ADS REMOVED';
// Nothing to buy and nothing to consent to while the build ships without ads.
if (!Ads.enabled) {
  $('removeAds').style.display = 'none';
  $('resetConsent').style.display = 'none';
}
$('resetConsent').onclick = async () => { Store.setConsent(null); await Ads.ensureConsent(); };
$('resetData').onclick = () => {
  if (confirm('Delete every run and setting for Flags?')) { Store.reset(); go('home'); }
};

function resize() {
  if (!g) return;
  const cv = $('cv');
  const r = USES_CANVAS ? cv.getBoundingClientRect() : cv.parentElement.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  g.w = r.width; g.h = r.height; g.dpr = dpr;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  g.c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (GAME.resized) GAME.resized(g);
}
new ResizeObserver(resize).observe($('cv').parentElement);

const cv = $('cv');
const local = e => {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top,
           at: (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now() };
};
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!g || !g.started) return;
  const p = local(e); g.pointer = { ...p, down: true };
  if (GAME.down) GAME.down(g, p);
}, { passive: false });
cv.addEventListener('pointermove', e => {
  e.preventDefault();
  if (!g) return;
  const p = local(e); g.pointer.x = p.x; g.pointer.y = p.y;
  if (g.started && GAME.move) GAME.move(g, p);
}, { passive: false });
const up = e => {
  if (!g) return;
  g.pointer.down = false;
  if (g.started && GAME.up) GAME.up(g, local(e));
};
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && g && g.started) { stop(); go('home'); }
});
window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });

go('home');
window.__game = { GAME, Store, Ads, go, start, get g() { return g; } };
