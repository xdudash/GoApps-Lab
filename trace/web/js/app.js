// Trace — app shell: screens, run loop, courses, scoring, result.
// This file belongs to Trace; nothing here is shared with another game.
import { GAME, ACCENT } from './game.js';
import { Store } from './store.js';
import { Ads } from './ads.js';
import { mulberry32, dailySeed } from './rng.js';
import { CHAPTERS, COURSES, coursesIn, courseById, starTargets } from './courses.js';
import { buildPath, pathLength } from './path.js';
import * as Snd from './audio.js';
import { createFx } from './fx.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const RANKS = [
  ['UNSTEADY', 0], ['STEADY', 200], ['PRECISE', 350], ['SURGEON', 500],
  ['WATCHMAKER', 650], ['MASTER', 780], ['GRANDMASTER', 890]
];
const rankOf = v => RANKS.reduce((a, r) => v >= r[1] ? r : a, RANKS[0]);
const nextOf = v => RANKS.find(r => r[1] > v);
const title = s => s[0] + s.slice(1).toLowerCase();

const MODE_ICON = {
  classic:   "<path d='M3 17c4-10 7 3 10-5s4 7 8 3' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round'/>",
  precision: "<circle cx='12' cy='12' r='8.5' fill='none' stroke='currentColor' stroke-width='2'/><circle cx='12' cy='12' r='4' fill='none' stroke='currentColor' stroke-width='2'/><circle cx='12' cy='12' r='1.4'/>",
  attack:    "<circle cx='12' cy='13' r='8' fill='none' stroke='currentColor' stroke-width='2'/><path d='M12 9v4l3 2' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'/><path d='M9 2h6' stroke='currentColor' stroke-width='2' stroke-linecap='round'/>",
  endless:   "<path d='M7.5 8a4 4 0 100 8c3 0 6-8 9-8a4 4 0 110 8c-3 0-6-8-9-8z' fill='none' stroke='currentColor' stroke-width='2'/>"
};

const secs = ms => isFinite(ms) ? (ms / 1000).toFixed(2) + ' s' : '—';
const starRow = (n, big) =>
  `<span class="stars${big ? ' big' : ''}">${[0,1,2].map(i =>
    `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

let activeMode = localStorage.getItem('goapps.trace.mode') || GAME.modes[0].id;
const COURSE_MODE = { id: 'course', name: 'Course', tagline: 'One of the 24 courses.' };
const modeDef = id => (id === 'course' ? COURSE_MODE
                     : GAME.modes.find(m => m.id === id)) || GAME.modes[0];

/** A course is scored against its own star targets, not the Classic curve:
 *  a short course would otherwise hand out 1000 for a leisurely run. */
function courseScore(c) {
  const [t3, , t1] = c.targets;
  return clamp(Math.round(1000 * (t1 - c.effective) / (t1 - t3 * 0.75)), 0, 1000);
}

let g = null, raf = null, last = null, cancelCd = null, lastFrame = 0;
let lastEarned = [], lastCourse = null, artRaf = null;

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
  grd.addColorStop(0, '#9A7CFF'); grd.addColorStop(1, ACCENT);
  c.beginPath();
  values.forEach((v, i) => i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)));
  c.strokeStyle = grd; c.lineWidth = 2.8; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  c.lineTo(X(values.length - 1), h); c.lineTo(X(0), h); c.closePath();
  const fill = c.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, 'rgba(69,224,255,.20)'); fill.addColorStop(1, 'rgba(69,224,255,0)');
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
  if (name === 'courses') courses();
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

  const stars = Store.totalStars(), total = COURSES.length * 3;
  $('starCount').textContent = stars;
  $('starOf').textContent = `of ${total} stars`;
  $('starPct').textContent = Math.round(stars / total * 100) + '%';
  $('starBar').style.width = (stars / total * 100).toFixed(1) + '%';
  const cleared = Store.coursesCleared();
  $('starNote').textContent = cleared === 0
    ? '24 courses, each the same path for every player. Tap to see them.'
    : `${cleared} of ${COURSES.length} courses cleared`;

  const d = dailySeed(), done = Store.dailyResult(d.key);
  $('daily').disabled = !!done;
  $('dailyNote').textContent = done ? `Done today · ${done.score}`
                                    : 'One path a day, the same for everyone';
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
    try { localStorage.setItem('goapps.trace.mode', activeMode); } catch (e) {}
    start(false);
  });
}

/** Draws a course's own path into its card, so the list is shapes, not names. */
function paintThumb(cv, course) {
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = 12;
  const poly = buildPath(course.shape, course.d, mulberry32(course.seed),
                         { x: pad, y: pad, w: r.width - pad * 2, h: r.height - pad * 2 }, 3);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const done = Store.starsIn(course.id) > 0;
  c.strokeStyle = done ? 'rgba(69,224,255,.85)' : 'rgba(255,255,255,.30)';
  c.lineWidth = Math.max(2.4, course.lane / 7);
  c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
  c.fillStyle = done ? ACCENT : 'rgba(255,255,255,.45)';
  c.beginPath(); c.arc(poly[0].x, poly[0].y, 3.6, 0, 7); c.fill();
  c.beginPath(); c.arc(poly[poly.length - 1].x, poly[poly.length - 1].y, 3.6, 0, 7); c.fill();
}

function courses() {
  const stars = Store.totalStars();
  $('starsMini').textContent = `${stars}/${COURSES.length * 3}`;
  $('courseList').innerHTML = CHAPTERS.map(ch => {
    const locked = stars < ch.needs;
    const inCh = coursesIn(ch.id);
    const got = inCh.reduce((a, c) => a + Store.starsIn(c.id), 0);
    return `<div class="chapter${locked ? ' locked' : ''}">
      <div class="chapter-h"><b>${ch.name}</b><span>${got}/${inCh.length * 3} ★</span></div>
      <div class="chapter-note">${ch.note}</div>
      ${locked
        ? `<div class="lock-note">Locked — ${ch.needs - stars} more star${
             ch.needs - stars === 1 ? '' : 's'} opens this chapter.</div>`
        : `<div class="course-grid">${inCh.map(c => {
            const s = Store.starsIn(c.id), b = Store.bestOn(c.id);
            return `<button class="course${s ? ' done' : ''}" data-c="${c.id}">
              <canvas class="course-thumb" data-thumb="${c.id}"></canvas>
              <span class="course-n">${c.n}<i>${c.lane}px</i></span>
              <span class="course-b">${b ? secs(b) : 'not played'}</span>
              ${starRow(s)}
            </button>`;
          }).join('')}</div>`}
    </div>`;
  }).join('');

  requestAnimationFrame(() => {
    qsa('[data-thumb]').forEach(cv => paintThumb(cv, courseById(cv.dataset.thumb)));
  });
  qsa('[data-c]').forEach(b => b.onclick = () => start(false, b.dataset.c));
}

function records() {
  const runs = [...Store.runs].sort((a, b) => b.score - a.score).slice(0, 10);
  $('recTop').innerHTML = '<div class="card-h">Your ten best runs</div>' +
    (runs.length ? runs.map((r, i) => `
      <div class="rec"><span class="pos${i < 3 ? ' top' : ''}">${i + 1}</span>
        <span class="who"><b>${r.course ? (courseById(r.course) || {}).n || 'Course'
                                        : modeDef(r.mode).name}${r.daily ? ' · daily' : ''}</b>
          <span>${new Date(r.at).toLocaleDateString()}</span></span>
        <span class="sc">${r.score}</span></div>`).join('')
      : '<p class="hint-line">No runs yet.</p>');

  $('recModes').innerHTML = '<div class="card-h">Best by mode</div>' + GAME.modes.map(m =>
    `<div class="stat-row"><span>${m.name}</span><span>${Store.best(m.id) || '—'}</span></div>`).join('');

  const played = COURSES.filter(c => Store.bestOn(c.id) != null);
  $('recCourses').innerHTML = '<div class="card-h">Course times</div>' +
    (played.length ? played.map(c =>
      `<div class="crec">${starRow(Store.starsIn(c.id))}<b>${c.n}</b>
        <span class="t">${secs(Store.bestOn(c.id))}</span></div>`).join('')
      : '<p class="hint-line">No course finished yet.</p>');
}

function more() {
  const all = Store.runs;
  const ms = all.reduce((a, r) => a + (r.ms || 0), 0);
  $('statTotals').innerHTML = '<div class="card-h">All time</div>' + [
    ['Runs', all.length],
    ['Time played', ms > 3600000 ? `${(ms / 3600000).toFixed(1)} h` : `${Math.round(ms / 60000)} min`],
    ['Day streak', Store.streak()],
    ['Dailies done', Store.dailyCount()],
    ['Courses cleared', `${Store.coursesCleared()}/${COURSES.length}`],
    ['Stars', `${Store.totalStars()}/${COURSES.length * 3}`],
    ['Missions', `${Store.missionCount()}/${GAME.missions.length}`]
  ].map(([k, v]) => `<div class="stat-row"><span>${k}</span><span>${v}</span></div>`).join('');

  trend($('statTrend'), all.slice(-30).map(r => r.score), 130);

  $('missionList').innerHTML = GAME.missions.map(m =>
    `<div class="mission${Store.missionDone(m.id) ? ' done' : ''}">
      <span class="tick"></span><span class="txt">${m.text}</span></div>`).join('');
}

/* ------------------------------------------------------------- the run */
function start(daily, courseId) {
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
    mode: courseId ? 'course' : activeMode, courseId: courseId || null,
    t0: 0, now: 0, elapsed: 0, started: false,
    custom: {}, pointer: { x: -999, y: -999, down: false },
    overlay: $('ov'), snd: Snd, fx: createFx(),
    haptics: Store.settings.haptics !== false,
    buzz(p) { if (this.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } },
    finish() { end(); }
  };
  resize();
  GAME.init(g);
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
  const dt = Math.min(ts - lastFrame, 50);
  lastFrame = ts; g.now = ts; g.elapsed = ts - g.t0;

  GAME.update(g, dt);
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
  Snd.stopHum();
  const metric = GAME.metric(g);
  lastCourse = GAME.finishCourse(g);
  // A course run has its own badge (stars, fastest time), so there is no
  // previous-best score to compare against here.
  const prevBest = lastCourse ? null : Store.best(g.mode);
  const s = lastCourse ? courseScore(lastCourse) : score(metric, g.mode);
  const run = Store.addRun({ score: s, metric, ms: Math.round(g.elapsed), seed: g.seed,
                             daily: !!g.daily, mode: g.mode, course: g.courseId || null });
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
  const c = lastCourse;
  $('resTitle').textContent = c ? c.course.n.toUpperCase()
    : run.daily ? 'DAILY PATH' : modeDef(run.mode).name.toUpperCase();
  $('resStars').innerHTML = c ? starRow(c.stars, true) : '';
  $('resScore').textContent = run.score;
  $('resBadge').textContent = c && c.improvedStars && c.stars
      ? `${c.stars} STAR${c.stars > 1 ? 'S' : ''}  ·  BEST YET`
    : c && c.improvedTime ? `FASTEST ON THIS COURSE`
    : c ? `${c.stars ? 'FINISHED' : 'NOT FAST ENOUGH YET'}`
    : isBest && prevBest ? `NEW BEST  +${run.score - prevBest}`
    : prevBest ? `BEST ${prevBest}` : 'FIRST RUN';
  $('resMetric').textContent = GAME.metricLabel(rg);

  $('resTargets').innerHTML = c ? `<div class="targets">${
    [['★★★', c.targets[0]], ['★★', c.targets[1]], ['★', c.targets[2]]].map(([k, v]) =>
      `<div class="target${c.effective <= v ? ' met' : ''}"><b>${secs(v)}</b><span>${k}</span></div>`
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
$('starCard').onclick = () => go('courses');
$('again').onclick = () => start(false, last && last.g ? last.g.courseId : null);
$('quit').onclick = () => { if (cancelCd) cancelCd(); stop(); Snd.stopHum(); go('home'); };
$('rewardBtn').onclick = async () => {
  const btn = $('rewardBtn');
  btn.disabled = true;
  const earned = await Ads.rewarded('See where the time went');
  if (!earned) { btn.disabled = false; return; }
  btn.style.display = 'none';
  const card = document.createElement('div');
  card.className = 'card';
  card.style.textAlign = 'left';
  card.innerHTML = GAME.rewardDetail(last.g, last.run);
  $('bars').after(card);
};
$('share').onclick = () => {
  const t = `Trace · ${last.run.score}\n${GAME.metricLabel(last.g)}`;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else navigator.clipboard?.writeText(t);
};
$('setSound').checked = Store.settings.sound !== false;
$('setHaptics').checked = Store.settings.haptics !== false;
$('setGhost').checked = Store.settings.ghost !== false;
$('setSound').onchange = e => { Store.setSetting('sound', e.target.checked); Snd.setEnabled(e.target.checked); };
$('setHaptics').onchange = e => Store.setSetting('haptics', e.target.checked);
$('setGhost').onchange = e => Store.setSetting('ghost', e.target.checked);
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
  if (g.started) GAME.move(g, p);
}, { passive: false });
const up = e => {
  if (!g) return;
  g.pointer.down = false;
  if (g.started) GAME.up(g, local(e));
};
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && g && g.started) { stop(); Snd.stopHum(); go('home'); }
});
window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });

go('home');
window.__game = { GAME, Store, Ads, go, start, get g() { return g; } };
