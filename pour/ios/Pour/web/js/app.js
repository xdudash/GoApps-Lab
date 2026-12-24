// Pour — app shell: screens, run loop, challenges, scoring, result.
// This file belongs to Pour; nothing here is shared with another game.
import { GAME, ACCENT } from './game.js';
import { Store } from './store.js';
import { Ads } from './ads.js';
import { mulberry32, dailySeed } from './rng.js';
import { CHAPTERS, CHALLENGES, challengesIn, challengeById, starTargets } from './challenges.js';
import { makeVessel, glassPath } from './vessels.js';
import * as Snd from './audio.js';
import { createFx } from './fx.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const RANKS = [
  ['SPILLER', 0], ['STEADY', 200], ['BARBACK', 350], ['BARTENDER', 500],
  ['MIXOLOGIST', 650], ['MASTER', 780], ['GRANDMASTER', 890]
];
const rankOf = v => RANKS.reduce((a, r) => v >= r[1] ? r : a, RANKS[0]);
const nextOf = v => RANKS.find(r => r[1] > v);
const title = s => s[0] + s.slice(1).toLowerCase();

const MODE_ICON = {
  classic:  "<path d='M7 3h10l-1.5 18h-7z' fill='none' stroke='currentColor' stroke-width='2' stroke-linejoin='round'/><path d='M7.9 12h8.2' stroke='currentColor' stroke-width='2'/>",
  blind:    "<path d='M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z' fill='none' stroke='currentColor' stroke-width='2'/><path d='M4 4l16 16' stroke='currentColor' stroke-width='2' stroke-linecap='round'/>",
  topup:    "<path d='M7 3h10l-1.5 18h-7z' fill='none' stroke='currentColor' stroke-width='2' stroke-linejoin='round'/><path d='M8.4 15h7.2' stroke='currentColor' stroke-width='2'/><path d='M12 5.5v4m-2-2h4' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'/>",
  survival: "<path d='M12 21s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.5-7 10-7 10z'/>",
  attack:   "<circle cx='12' cy='13' r='8' fill='none' stroke='currentColor' stroke-width='2'/><path d='M12 9v4l3 2' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'/><path d='M9 2h6' stroke='currentColor' stroke-width='2' stroke-linecap='round'/>"
};

const ml = e => (e == null || !isFinite(e)) ? '—' : `${e.toFixed(1)} ml`;
const starRow = (n, big) =>
  `<span class="stars${big ? ' big' : ''}">${[0,1,2].map(i =>
    `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

let activeMode = localStorage.getItem('goapps.pour.mode') || GAME.modes[0].id;
const CHALLENGE_MODE = { id: 'challenge', name: 'Challenge', tagline: 'One of the 24 glasses.' };
const modeDef = id => (id === 'challenge' ? CHALLENGE_MODE
                     : GAME.modes.find(m => m.id === id)) || GAME.modes[0];

/** A challenge is scored against its own thresholds, not the Classic curve:
 *  40 ml into a shot glass and 540 ml into a carafe are not the same task. */
function challengeScore(c) {
  const [t3, , t1] = c.targets;
  return clamp(Math.round(1000 * (t1 - c.error) / (t1 - t3 * 0.4)), 0, 1000);
}

let g = null, raf = null, last = null, cancelCd = null, lastFrame = 0;
let lastEarned = [], lastChallenge = null, artRaf = null;

/* ------------------------------------------------------------- scoring */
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

function score(metric, modeId) {
  const c = modeDef(modeId).curve || GAME.curve;
  if (!isFinite(metric)) return 0;
  return curveScore(metric, c);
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
  grd.addColorStop(0, '#5FE3C0'); grd.addColorStop(1, ACCENT);
  c.beginPath();
  values.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)));
  c.strokeStyle = grd; c.lineWidth = 2.8; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  c.lineTo(X(values.length - 1), h); c.lineTo(X(0), h); c.closePath();
  const fill = c.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, 'rgba(155,108,255,.20)'); fill.addColorStop(1, 'rgba(155,108,255,0)');
  c.fillStyle = fill; c.fill();
  c.fillStyle = ACCENT;
  c.beginPath(); c.arc(X(values.length - 1), Y(values[values.length - 1]), 4.5, 0, 7); c.fill();
}

/* ------------------------------------------------------------ home art */
function startArt() {
  const cv = $('heroArt');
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
    GAME.homeArt(c, r.width, r.height, Math.max(0, ts - t0));
    artRaf = requestAnimationFrame(frame);
  };
  artRaf = requestAnimationFrame(frame);
}
function stopArt() { if (artRaf) cancelAnimationFrame(artRaf); artRaf = null; }

/* ----------------------------------------------------------- navigation */
const NO_TABS = ['run', 'result', 'modes'];
function go(name) {
  qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
  $('tabs').classList.toggle('hidden', NO_TABS.includes(name));
  qsa('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'home') { home(); startArt(); } else stopArt();
  if (name === 'modes') modes();
  if (name === 'challenges') challenges();
  if (name === 'records') records();
  if (name === 'more') more();
}

/* -------------------------------------------------------------- screens */
function home() {
  const best = Store.best(activeMode);
  $('best').textContent = best;
  const r = rankOf(best), n = nextOf(best);
  $('rank').textContent = r[0];
  $('toNext').textContent = n ? `${n[1] - best} points to ${title(n[0])}` : 'Top rank reached';
  const st = Store.streak();
  $('streak').textContent = st === 1 ? '1 day' : `${st} days`;
  $('ctaSub').textContent = modeDef(activeMode).name;

  const stars = Store.totalStars(), total = CHALLENGES.length * 3;
  $('starCount').textContent = stars;
  $('starOf').textContent = `of ${total} stars`;
  $('starPct').textContent = Math.round(stars / total * 100) + '%';
  $('starBar').style.width = (stars / total * 100).toFixed(1) + '%';
  const landed = Store.challengesDone();
  $('starNote').textContent = landed === 0
    ? '24 glasses, the same pour for every player. Tap to see them.'
    : `${landed} of ${CHALLENGES.length} challenges landed`;

  const d = dailySeed(), done = Store.dailyResult(d.key);
  $('daily').disabled = !!done;
  $('dailyNote').textContent = done ? `Done today · ${done.score}`
                                    : 'Eight pours a day, the same for everyone';
  trend($('trendHome'), Store.runsIn(activeMode).slice(-20).map(x => x.score));
}

function modes() {
  $('modeCards').innerHTML = GAME.modes.map(m => {
    const b = Store.best(m.id);
    const on = m.id === activeMode;
    return `<button class="mode-card${on ? ' on' : ''}" data-m="${m.id}">
      <span class="mode-ico"><svg viewBox="0 0 24 24" fill="currentColor"
        style="color:${on ? ACCENT : '#A9B4DC'}">${MODE_ICON[m.id] || ''}</svg></span>
      <span class="mode-meta"><b>${m.name}</b><span>${m.tagline}</span></span>
      <span class="mode-best"><b>${b || '—'}</b><span>BEST</span></span>
    </button>`;
  }).join('');
  qsa('[data-m]').forEach(b => b.onclick = () => {
    activeMode = b.dataset.m;
    try { localStorage.setItem('goapps.pour.mode', activeMode); } catch (e) {}
    start(false);
  });
}

/** Draws the challenge's own glass, filled to its own target. */
function paintThumb(cv, ch) {
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  const v = makeVessel(ch.v, ch.cap);
  const bw = Math.min(r.width * 0.5, 54), bh = r.height - 18;
  const box = { x: (r.width - bw) / 2, y: 9, w: bw, h: bh };
  const level = v.levelFor(ch.target);
  const sy = box.y + box.h - level * box.h;
  const done = Store.starsIn(ch.id) > 0;

  c.save();
  glassPath(c, v, box);
  c.clip();
  const grd = c.createLinearGradient(0, sy, 0, box.y + box.h);
  grd.addColorStop(0, done ? 'rgba(155,108,255,.95)' : 'rgba(255,255,255,.17)');
  grd.addColorStop(1, done ? 'rgba(95,227,192,.75)' : 'rgba(255,255,255,.07)');
  c.fillStyle = grd;
  c.fillRect(box.x - 4, sy, box.w + 8, box.h);
  c.restore();

  glassPath(c, v, box);
  c.strokeStyle = done ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.30)';
  c.lineWidth = 1.6;
  c.stroke();
}

function challenges() {
  const stars = Store.totalStars();
  $('starsMini').textContent = `${stars}/${CHALLENGES.length * 3}`;
  $('challengeList').innerHTML = CHAPTERS.map(ch => {
    const locked = stars < ch.needs;
    const inCh = challengesIn(ch.id);
    const got = inCh.reduce((a, c) => a + Store.starsIn(c.id), 0);
    return `<div class="chapter${locked ? ' locked' : ''}">
      <div class="chapter-h"><b>${ch.name}</b><span>${got}/${inCh.length * 3} ★</span></div>
      <div class="chapter-note">${ch.note}</div>
      ${locked
        ? `<div class="lock-note">Locked — ${ch.needs - stars} more star${
             ch.needs - stars === 1 ? '' : 's'} opens this chapter.</div>`
        : `<div class="course-grid">${inCh.map(c => {
            const st = Store.starsIn(c.id), b = Store.bestOn(c.id);
            return `<button class="course${st ? ' done' : ''}" data-c="${c.id}">
              <canvas class="course-thumb" data-thumb="${c.id}"></canvas>
              <span class="course-n">${c.n}<i>${c.target} ML</i></span>
              <span class="course-b">${b != null ? ml(b) + ' off' : 'not poured'}</span>
              ${starRow(st)}
            </button>`;
          }).join('')}</div>`}
    </div>`;
  }).join('');

  requestAnimationFrame(() => {
    qsa('[data-thumb]').forEach(cv => paintThumb(cv, challengeById(cv.dataset.thumb)));
  });
  qsa('[data-c]').forEach(b => b.onclick = () => start(false, b.dataset.c));
}

function records() {
  const runs = [...Store.runs].sort((a, b) => b.score - a.score).slice(0, 10);
  $('recTop').innerHTML = '<div class="card-h">Your ten best runs</div>' +
    (runs.length ? runs.map((r, i) => `
      <div class="rec"><span class="pos${i < 3 ? ' top' : ''}">${i + 1}</span>
        <span class="who"><b>${r.challenge ? (challengeById(r.challenge) || {}).n || 'Challenge'
                                        : modeDef(r.mode).name}${r.daily ? ' · daily' : ''}</b>
          <span>${new Date(r.at).toLocaleDateString()}</span></span>
        <span class="sc">${r.score}</span></div>`).join('')
      : '<p class="hint-line">No runs yet.</p>');

  $('recModes').innerHTML = '<div class="card-h">Best by mode</div>' + GAME.modes.map(m =>
    `<div class="stat-row"><span>${m.name}</span><span>${Store.best(m.id) || '—'}</span></div>`).join('');

  const played = CHALLENGES.filter(c => Store.bestOn(c.id) != null);
  $('recChallenges').innerHTML = '<div class="card-h">Best pour on each glass</div>' +
    (played.length ? played.map(c =>
      `<div class="crec">${starRow(Store.starsIn(c.id))}<b>${c.n}</b>
        <span class="t">${ml(Store.bestOn(c.id))}</span></div>`).join('')
      : '<p class="hint-line">No challenge poured yet.</p>');
}

function more() {
  const all = Store.runs;
  const ms = all.reduce((a, r) => a + (r.ms || 0), 0);
  $('statTotals').innerHTML = '<div class="card-h">All time</div>' + [
    ['Runs', all.length],
    ['Time played', ms > 3600000 ? `${(ms / 3600000).toFixed(1)} h` : `${Math.round(ms / 60000)} min`],
    ['Day streak', Store.streak()],
    ['Dailies done', Store.dailyCount()],
    ['Challenges landed', `${Store.challengesDone()}/${CHALLENGES.length}`],
    ['Stars', `${Store.totalStars()}/${CHALLENGES.length * 3}`],
    ['Missions', `${Store.missionCount()}/${GAME.missions.length}`]
  ].map(([k, v]) => `<div class="stat-row"><span>${k}</span><span>${v}</span></div>`).join('');

  trend($('statTrend'), all.slice(-30).map(r => r.score), 130);

  $('missionList').innerHTML = GAME.missions.map(m =>
    `<div class="mission${Store.missionDone(m.id) ? ' done' : ''}">
      <span class="tick"></span><span class="txt">${m.text}</span></div>`).join('');
}

/* ------------------------------------------------------------- the run */
function start(daily, challengeId) {
  const seed = daily ? dailySeed().seed : (Math.random() * 2 ** 32) >>> 0;
  go('run');
  Snd.unlock();
  Snd.setEnabled(Store.settings.sound !== false);
  $('hint').textContent = GAME.hint || '';
  $('prog').style.width = '0%';
  $('ov').innerHTML = '';
  const cv = $('cv');

  g = {
    cv, c: cv.getContext('2d'), w: 0, h: 0, dpr: 1,
    rng: mulberry32(seed), seed, daily,
    mode: challengeId ? 'challenge' : activeMode, challengeId: challengeId || null,
    t0: 0, now: 0, elapsed: 0, started: false,
    custom: {}, pointer: { x: -999, y: -999, down: false },
    overlay: $('ov'), snd: Snd, fx: createFx(),
    haptics: Store.settings.haptics !== false,
    buzz(p) { if (this.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } },
    finish() { end(); }
  };
  resize();
  GAME.init(g);
  // Pour has no countdown: the clock starts when the player starts pouring.
  g.t0 = performance.now(); g.now = g.t0; lastFrame = g.t0; g.started = true;
  raf = requestAnimationFrame(loop);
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
  const dt = Math.min(ts - lastFrame, 50);
  lastFrame = ts; g.now = ts; g.elapsed = ts - g.t0;

  // Halve has nothing to step between frames: the state only changes on a
  // swipe. The hook is left optional rather than faked with an empty function.
  if (GAME.update) GAME.update(g, dt);
  g.c.clearRect(0, 0, g.w, g.h);
  const shifted = g.fx.begin(g.c, dt);
  GAME.draw(g, g.c);
  g.fx.update(dt);
  g.fx.draw(g.c);
  g.fx.end(g.c, shifted);

  const hud = GAME.hud(g);
  ['A', 'B', 'C'].forEach((k, i) => {
    $('h' + k).textContent = hud[i] ? hud[i].v : '';
    $('k' + k).textContent = hud[i] ? hud[i].k : '';
  });
  $('prog').style.width = clamp(GAME.progress(g) * 100, 0, 100).toFixed(1) + '%';

  if (GAME.done(g)) { end(); return; }
  raf = requestAnimationFrame(loop);
}

async function end() {
  if (!g) return;
  stop();
  const metric = GAME.metric(g);
  lastChallenge = GAME.finishChallenge(g);
  // A challenge has its own badge (stars, closest pour), so there is no
  // previous-best score to compare against here.
  const prevBest = lastChallenge ? null : Store.best(g.mode);
  const s = lastChallenge ? challengeScore(lastChallenge) : score(metric, g.mode);
  const run = Store.addRun({ score: s, metric, ms: Math.round(g.elapsed), seed: g.seed,
                             daily: !!g.daily, mode: g.mode, challenge: g.challengeId || null });
  if (g.daily) Store.setDaily(dailySeed().key, s);

  const earned = [];
  for (const m of GAME.missions) {
    if (Store.missionDone(m.id)) continue;
    let ok = false;
    try { ok = m.test(run, g); } catch (e) { ok = false; }
    if (ok && Store.completeMission(m.id)) earned.push(m);
  }
  lastEarned = earned;
  last = { run, prevBest, isBest: prevBest != null && s > prevBest, g };
  Snd.finish(last.isBest);
  go('result');
  result();
  await Ads.maybeInterstitial({ isBest: last.isBest });
}

function result() {
  const { run, prevBest, isBest, g: rg } = last;
  const c = lastChallenge;
  $('resTitle').textContent = c ? c.challenge.n.toUpperCase()
    : run.daily ? 'DAILY SET' : modeDef(run.mode).name.toUpperCase();
  $('resStars').innerHTML = c ? starRow(c.stars, true) : '';
  $('resScore').textContent = run.score;
  $('resBadge').textContent = c && c.improvedStars && c.stars
      ? `${c.stars} STAR${c.stars > 1 ? 'S' : ''}  ·  BEST YET`
    : c && c.improvedTime ? `FASTEST ON THIS COURSE`
    : c ? (c.stars ? 'CHALLENGE LANDED' : 'NOT CLOSE ENOUGH YET')
    : isBest && prevBest ? `NEW BEST  +${run.score - prevBest}`
    : prevBest ? `BEST ${prevBest}` : 'FIRST RUN';
  $('resMetric').textContent = GAME.metricLabel(rg);

  $('resTargets').innerHTML = c ? `<div class="targets">${
    [['★★★', c.targets[0]], ['★★', c.targets[1]], ['★', c.targets[2]]].map(([k, v]) =>
      `<div class="target${c.error <= v ? ' met' : ''}"><b>${ml(v)}</b><span>${k}</span></div>`
    ).join('')}</div>` : '';

  $('bars').innerHTML = GAME.breakdown(rg).map(b => `
    <div class="bar"><div class="bar-t"><span>${b.name}</span><span>${b.value}</span></div>
      <div class="bar-track"><div class="bar-fill" data-f="${b.frac}"></div></div></div>`).join('');
  requestAnimationFrame(() => qsa('.bar-fill').forEach(el => {
    el.style.width = clamp(+el.dataset.f, 0, 1) * 100 + '%';
  }));
  $('newMissions').innerHTML = lastEarned.map(m =>
    `<div class="new-mission">MISSION COMPLETE · ${m.text}</div>`).join('');
  trend($('trend'), Store.runsIn(run.mode).slice(-20).map(x => x.score), 120);
  const rb = $('rewardBtn');
  rb.style.display = ''; rb.disabled = false;
}

/* ---------------------------------------------------------------- bind */
qsa('#tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));
qsa('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('play').onclick = () => go('modes');
$('daily').onclick = () => start(true);
$('starCard').onclick = () => go('challenges');
$('again').onclick = () => start(false, last && last.g ? last.g.challengeId : null);
$('quit').onclick = () => { if (cancelCd) cancelCd(); stop(); go('home'); };
$('rewardBtn').onclick = async () => {
  const btn = $('rewardBtn');
  btn.disabled = true;
  const earned = await Ads.rewarded('See the flow behind every pour');
  if (!earned) { btn.disabled = false; return; }
  btn.style.display = 'none';
  const card = document.createElement('div');
  card.className = 'card';
  card.style.textAlign = 'left';
  card.innerHTML = GAME.rewardDetail(last.g, last.run);
  $('bars').after(card);
};
$('share').onclick = () => {
  const t = `Pour · ${last.run.score}\n${GAME.metricLabel(last.g)}`;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else navigator.clipboard?.writeText(t);
};
$('setSound').checked = Store.settings.sound !== false;
$('setHaptics').checked = Store.settings.haptics !== false;
$('setTarget').checked = Store.settings.showTarget !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => Store.setSetting('haptics', e.target.checked);
$('setTarget').onchange = e => Store.setSetting('showTarget', e.target.checked);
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
  if (confirm('Delete every run, star and setting?')) { Store.reset(); go('home'); }
};

/* ------------------------------------------------------- canvas plumbing */
function resize() {
  if (!g) return;
  const cv = $('cv');
  const r = cv.getBoundingClientRect();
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
  GAME.down(g, p);
}, { passive: false });
cv.addEventListener('pointermove', e => {
  e.preventDefault();
  if (!g) return;
  const p = local(e); g.pointer.x = p.x; g.pointer.y = p.y;
  // Pour does not care where the finger is, only that it is down.
  if (g.started && GAME.move) GAME.move(g, p);
}, { passive: false });
const up = e => {
  if (!g) return;
  g.pointer.down = false;
  if (g.started) GAME.up(g, local(e));
};
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && g && g.started) { stop(); go('home'); }
});
window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });

go('home');
window.__game = { GAME, Store, Ads, go, start, get g() { return g; } };
