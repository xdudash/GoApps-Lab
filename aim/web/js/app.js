// Flickshot — app shell: routing, screens, run lifecycle.
import { Engine } from './engine.js';
import { MODES, byId } from './modes.js';
import { store } from './storage.js';
import { finalScore, ratingFrom, rankFor, nextRank, median, CURVES } from './score.js';
import { dailySeed } from './rng.js';
import * as Charts from './charts.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qs = s => document.querySelector(s);
const qsa = s => [...document.querySelectorAll(s)];

let engine = null;
let current = null;          // { mode, seed, daily }
let lastResult = null;

/* ----------------------------------------------------------------- routing */
const TABS = ['home', 'modes', 'stats', 'settings'];

function go(name) {
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  const hideTabs = (name === 'run' || name === 'prerun');
  $('tabbar').classList.toggle('hidden', hideTabs);
  qsa('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  if (name === 'home') renderHome();
  if (name === 'modes') renderModes();
  if (name === 'stats') renderStats();
}

/* -------------------------------------------------------------------- home */
function renderHome() {
  const bests = store.bests();
  const rating = ratingFrom(bests);
  const rank = rankFor(rating);
  const next = nextRank(rating);

  $('homeRating').textContent = rating;
  $('homeRank').textContent = rank.name;
  $('homeNext').textContent = next
    ? `${next.min - rating} points to ${next.name[0] + next.name.slice(1).toLowerCase()}`
    : 'Top rank reached';
  const st = store.streak();
  $('homeStreak').textContent = st === 1 ? '1 day streak' : `${st} day streak`;

  Charts.radar($('radar'),
    MODES.map(m => (bests[m.id] || 0) / 1000),
    MODES.map(m => m.name));

  const last = store.lastRun();
  $('homeLast').textContent = last ? last.score : '—';
  $('homeLastSub').textContent = last
    ? `${byId(last.mode).name.toLowerCase()} · best ${store.bestFor(last.mode)}`
    : 'no runs yet';

  const week = store.runsSince(7 * 864e5);
  $('homeWeek').textContent = week.length;
  const mins = Math.round(week.reduce((a, r) => a + (r.ms || 0), 0) / 60000);
  $('homeWeekSub').textContent = `runs · ${mins} min`;

  const d = dailySeed();
  const done = store.dailyResult(d.key);
  $('dailyBtn').disabled = !!done;
  $('dailyStatus').textContent = done
    ? `Done today · ${done.score}`
    : `One attempt · resets at midnight`;
}

/* ------------------------------------------------------------------- modes */
function renderModes() {
  const bests = store.bests();
  $('modeList').innerHTML = MODES.map(m => `
    <button class="mode-row${m.id === 'filter' ? ' bad' : ''}" data-mode="${m.id}">
      <span class="mode-dot"></span>
      <span class="mode-meta">
        <span class="mode-name">${m.name}</span>
        <span class="mode-sub">${m.tagline}</span>
      </span>
      <span class="mode-best"><b>${bests[m.id] || '—'}</b><span>best</span></span>
    </button>`).join('');
  qsa('[data-mode]').forEach(b => b.onclick = () => prerun(b.dataset.mode));
}

/* ------------------------------------------------------------------ prerun */
function prerun(id, daily = false) {
  const m = byId(id);
  current = { mode: m, seed: daily ? dailySeed().seed : (Math.random() * 2 ** 32) >>> 0, daily };
  $('preKind').textContent = daily ? 'DAILY CHALLENGE' : m.component.toUpperCase();
  $('preName').textContent = m.name;
  $('preRules').textContent = m.rules;
  $('preBest').textContent = store.bestFor(id) || '—';
  $('preLen').textContent = m.lengthLabel;
  go('prerun');
}

/* --------------------------------------------------------------------- run */
function beginRun() {
  const m = current.mode;
  go('run');
  Snd.unlock();
  $('hudMode').textContent = m.name;
  $('hudHitsKey').textContent = m.hitKey;
  $('hudHits').textContent = '0';
  $('hudCombo').textContent = 'x0';
  $('hudTime').textContent = '0:00';
  $('hudProgress').style.width = '0%';
  $('runHint').textContent = m.hint;

  if (!engine) engine = new Engine($('stage'));
  engine.sizeScale = (store.settings.size || 100) / 100;
  engine.haptics = !!store.settings.haptics;
  Snd.setEnabled(!!store.settings.sound);

  countdown(3, () => {
    engine.start(m, current.seed, { onTick: onTick, onEnd: onEnd });
  });
}

function countdown(n, done) {
  const el = $('countdown'), num = $('countdownNum');
  el.hidden = false;
  let i = n;
  num.textContent = i;
  Snd.tick();
  const iv = setInterval(() => {
    i--;
    if (i <= 0) {
      clearInterval(iv);
      el.hidden = true;
      Snd.tick(true);
      done();
      return;
    }
    num.textContent = i;
    Snd.tick();
  }, 700);
  current.cancelCountdown = () => { clearInterval(iv); el.hidden = true; };
}

function onTick(e) {
  const m = e.mode;
  const left = m.duration ? Math.max(0, m.duration - e.elapsed) : e.elapsed;
  $('hudTime').textContent = fmtTime(left);
  $('hudHits').textContent = m.liveValue ? m.liveValue(e) : e.hits;
  $('hudCombo').textContent = 'x' + e.combo;
  $('hudProgress').style.width = Math.min(100, m.progress(e) * 100).toFixed(1) + '%';
}

function fmtTime(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function onEnd(e) {
  const m = e.mode;
  const metric = m.metric(e);
  const accuracy = m.accuracyOf ? m.accuracyOf(e) : e.accuracy;
  const prevBest = store.bestFor(m.id);
  const score = finalScore(m.id, metric, accuracy);

  const run = store.addRun({
    mode: m.id, score, accuracy, metric,
    ms: Math.round(e.elapsed), seed: e.seed,
    reactions: e.reactions.slice(0, 200),
    daily: !!current.daily
  });
  if (current.daily) store.setDaily(dailySeed().key, score);

  lastResult = { run, mode: m, engine: e, prevBest, isBest: score > prevBest };
  Snd.finish(lastResult.isBest);
  go('result');
  renderResult();
}

/* ------------------------------------------------------------------ result */
function renderResult() {
  const { run, mode, engine: e, prevBest, isBest } = lastResult;
  $('resMode').textContent = current.daily ? 'DAILY CHALLENGE' : mode.name;
  $('resScore').textContent = run.score;
  const badge = $('resBadge');
  if (isBest && prevBest) { badge.textContent = `NEW BEST  +${run.score - prevBest}`; badge.style.display = ''; }
  else if (isBest) { badge.textContent = 'FIRST RUN'; badge.style.display = ''; }
  else { badge.textContent = `BEST ${prevBest}`; badge.style.display = ''; }

  $('resBars').innerHTML = mode.breakdown(e).map(b => `
    <div class="bar-row">
      <div class="bar-top"><span>${b.name}</span><span>${b.value}</span></div>
      <div class="bar-track"><div class="bar-fill" data-f="${b.frac}"></div></div>
    </div>`).join('');
  requestAnimationFrame(() => qsa('.bar-fill').forEach(el => {
    el.style.width = Math.max(0, Math.min(1, +el.dataset.f)) * 100 + '%';
  }));

  const hist = store.runsFor(mode.id).slice(-20).map(r => r.score);
  Charts.trend($('trend'), hist, 120);
}

function share() {
  const { run, mode } = lastResult;
  const m = median(run.reactions || []);
  const text = `Flickshot · ${mode.name} ${run.score}\n`
    + `${mode.metricLabel(lastResult.engine)} · ${Math.round(run.accuracy * 100)}% accuracy`
    + (m ? ` · ${m} ms median` : '');
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else {
    navigator.clipboard?.writeText(text);
    toast('Result copied');
  }
}

/* ------------------------------------------------------------------- stats */
let statMode = 'gridshot';

function renderStats() {
  $('statChips').innerHTML = MODES.map(m =>
    `<button class="chip${m.id === statMode ? ' on' : ''}" data-chip="${m.id}">${m.name}</button>`).join('');
  qsa('[data-chip]').forEach(b => b.onclick = () => { statMode = b.dataset.chip; renderStats(); });

  const runs = store.runsFor(statMode);
  const reactions = runs.flatMap(r => r.reactions || []);
  const med = median(reactions);
  $('statMedian').textContent = med ? `${med} ms` : '—';
  $('statMedianSub').textContent = reactions.length
    ? `median over ${runs.length} run${runs.length > 1 ? 's' : ''}` : 'no data yet';
  Charts.histogram($('hist'), reactions, 120);

  const scores = runs.map(r => r.score);
  Charts.trend($('trend2'), scores.slice(-30), 140);
  if (scores.length > 1) {
    const d = scores[scores.length - 1] - scores[0];
    $('statDelta').textContent = `${d >= 0 ? '+' : ''}${d} since first run`;
  } else $('statDelta').textContent = '';

  const ms = runs.reduce((a, r) => a + (r.ms || 0), 0);
  const totals = [
    ['RUNS', runs.length],
    ['TIME', ms > 3600000 ? `${(ms / 3600000).toFixed(1)}h` : `${Math.round(ms / 60000)}m`],
    ['BEST', store.bestFor(statMode) || '—']
  ];
  $('statTotals').innerHTML = totals.map(([k, v]) =>
    `<div class="card"><div class="label">${k}</div><div class="big">${v}</div></div>`).join('');
}

/* ------------------------------------------------------------------- toast */
let toastEl = null;
function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    $('app').appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('on'), 1600);
}

/* ---------------------------------------------------------------- settings */
function bindSettings() {
  const s = store.settings;
  $('setSound').checked = !!s.sound;
  $('setHaptics').checked = !!s.haptics;
  $('setSize').value = s.size || 100;
  $('setSizeVal').textContent = (s.size || 100) + '%';

  $('setSound').onchange = e => { store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
  $('setHaptics').onchange = e => store.setSetting('haptics', e.target.checked);
  $('setSize').oninput = e => {
    store.setSetting('size', +e.target.value);
    $('setSizeVal').textContent = e.target.value + '%';
  };
  $('resetBtn').onclick = () => {
    if (confirm('Delete all runs and statistics?')) { store.reset(); renderStats(); toast('Data cleared'); }
  };
}

/* -------------------------------------------------------------------- boot */
function boot() {
  qsa('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $('startBtn').onclick = beginRun;
  $('retryBtn').onclick = () => prerun(lastResult.mode.id, false);
  $('shareBtn').onclick = share;
  $('dailyBtn').onclick = () => {
    const pool = MODES;
    const d = dailySeed();
    const pick = pool[d.seed % pool.length];
    prerun(pick.id, true);
  };
  $('quitBtn').onclick = () => {
    if (current?.cancelCountdown) current.cancelCountdown();
    if (engine) engine.stop();
    go('modes');
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine && engine.running) { engine.stop(); go('modes'); }
  });
  window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });
  bindSettings();
  go('home');
  // Test hook: used by tools/smoke.js. Harmless in production, and the only
  // way an automated run can locate targets drawn on a canvas.
  window.__flickshot = { get engine() { return engine; }, store, go, prerun, beginRun, MODES, byId };
}

boot();
