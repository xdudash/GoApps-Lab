// GoApps Arcade Kit — the shell every game in this repository runs inside.
// It owns the screens, the run loop, persistence, ranks, the daily challenge
// and the result screen. A game supplies only its own mechanic.
//
// Game contract — every field optional unless marked:
//   id, name, tagline, rules, hint, lengthLabel          (required: id, name)
//   curve: { floor, ceil }                               (required) metric -> 0..1000
//   useAccuracy: boolean                                 accuracy multiplies the score
//   metricLabel(g) -> string
//   init(g)                                              set up a run
//   down(g, p) / move(g, p) / up(g, p)                   p = { x, y, at }
//   update(g, dt) / draw(g, c)
//   hud(g) -> [{v,k},{v,k},{v,k}]
//   progress(g) -> 0..1   done(g) -> bool
//   metric(g) -> number   accuracy(g) -> 0..1
//   breakdown(g) -> [{ name, value, frac }]
//   usesCanvas: boolean (default true)   countdown: boolean (default true)
import { mulberry32, dailySeed } from './rng.js';
import { createStore } from './store.js';
import { curveScore, applyAccuracy, rankFor, nextRank } from './score.js';
import * as Charts from './charts.js';
import * as Snd from './audio.js';

const $ = id => document.getElementById(id);
const qsa = s => [...document.querySelectorAll(s)];

const TEMPLATE = `
<section class="screen" data-screen="home">
  <header class="topbar">
    <div class="brand"><span class="mark"></span><span class="wordmark" id="shName"></span></div>
    <div class="streak" id="shStreak"></div>
  </header>
  <div class="scroll">
    <div class="rating-block">
      <div class="label">BEST</div>
      <div class="rating-row">
        <div class="rating" id="shBest">0</div>
        <div class="rank-pill" id="shRank">BRONZE</div>
      </div>
      <div class="muted small" id="shNext"></div>
    </div>
    <button class="btn primary wide big-cta" id="shPlay">PLAY</button>
    <button class="card daily-card" id="shDaily">
      <div class="daily-text">
        <div class="label lime">DAILY CHALLENGE</div>
        <div class="h3">Same run for everyone</div>
        <div class="muted small" id="shDailyStatus">One attempt</div>
      </div><span class="btn-sm">GO</span>
    </button>
    <div class="card"><div class="label">LAST 20 RUNS</div><canvas id="shTrendHome"></canvas></div>
    <div class="duo">
      <div class="card small-card"><div class="label">LAST</div>
        <div class="big" id="shLast">—</div><div class="small muted" id="shLastSub"></div></div>
      <div class="card small-card"><div class="label">THIS WEEK</div>
        <div class="big" id="shWeek">0</div><div class="small muted">runs</div></div>
    </div>
    <p class="muted small" id="shRules"></p>
  </div>
</section>

<section class="screen plain" data-screen="run">
  <div class="hud">
    <div class="hud-cell"><div class="hud-val" id="hudA"></div><div class="hud-key" id="hudAk"></div></div>
    <div class="hud-cell center"><div class="hud-val" id="hudB"></div><div class="hud-key" id="hudBk"></div></div>
    <div class="hud-cell right"><div class="hud-val lime" id="hudC"></div><div class="hud-key" id="hudCk"></div></div>
  </div>
  <div class="progress"><div class="progress-fill" id="hudProgress"></div></div>
  <div class="stage-wrap">
    <canvas id="stage"></canvas>
    <div class="overlay" id="overlay"></div>
    <div class="countdown" id="countdown" hidden><span id="countdownNum">3</span></div>
  </div>
  <div class="run-foot">
    <div class="muted small" id="runHint"></div>
    <button class="btn ghost sm" id="quitBtn">QUIT</button>
  </div>
</section>

<section class="screen" data-screen="result">
  <div class="scroll">
    <div class="result-head">
      <div class="label center" id="resTitle"></div>
      <div class="score" id="resScore">0</div>
      <div class="center"><span class="rank-pill" id="resBadge"></span></div>
      <div class="center muted small" id="resMetric"></div>
    </div>
    <div class="bars" id="resBars"></div>
    <div class="card"><div class="label">LAST 20 RUNS</div><canvas id="shTrend"></canvas></div>
    <div class="duo gap">
      <button class="btn primary" id="retryBtn">RETRY</button>
      <button class="btn ghost" id="shareBtn">SHARE</button>
    </div>
    <button class="btn ghost wide" data-go="home">HOME</button>
    <button class="btn ghost wide" id="resetBtn">RESET DATA</button>
  </div>
</section>`;

export function boot(game) {
  const store = createStore(game.id);
  const usesCanvas = game.usesCanvas !== false;
  let g = null, raf = null, lastResult = null, current = null, cancelCd = null;

  document.getElementById('app').innerHTML = TEMPLATE;
  $('shName').textContent = game.name.toUpperCase();
  $('shRules').textContent = game.rules || '';
  document.title = `${game.name} — GoApps Lab`;

  /* ---------------------------------------------------------- screens */
  function go(name) {
    qsa('.screen').forEach(s => s.classList.toggle('active', s.dataset.screen === name));
    if (name === 'home') renderHome();
  }

  function renderHome() {
    const best = store.best();
    $('shBest').textContent = best;
    const r = rankFor(best), n = nextRank(best);
    $('shRank').textContent = r.name;
    $('shNext').textContent = n ? `${n.min - best} to ${n.name[0]}${n.name.slice(1).toLowerCase()}`
                                : 'Top rank reached';
    const st = store.streak();
    $('shStreak').textContent = st === 1 ? '1 day streak' : `${st} day streak`;
    const last = store.last();
    $('shLast').textContent = last ? last.score : '—';
    $('shLastSub').textContent = last ? (game.metricLabelShort || 'score') : 'no runs yet';
    $('shWeek').textContent = store.since(7 * 864e5).length;
    Charts.trend($('shTrendHome'), store.runs.slice(-20).map(x => x.score), 110);
    const d = dailySeed(), done = store.dailyResult(d.key);
    $('shDaily').disabled = !!done;
    $('shDailyStatus').textContent = done ? `Done today · ${done.score}` : 'One attempt · resets at midnight';
  }

  /* ------------------------------------------------------------- run */
  function startRun(daily) {
    const seed = daily ? dailySeed().seed : (Math.random() * 2 ** 32) >>> 0;
    current = { daily, seed };
    go('run');
    Snd.unlock();
    Snd.setEnabled(store.settings.sound !== false);
    $('runHint').textContent = game.hint || game.rules || '';
    $('hudProgress').style.width = '0%';
    $('overlay').innerHTML = '';

    const cv = $('stage');
    cv.style.display = usesCanvas ? 'block' : 'none';

    g = {
      cv, c: cv.getContext('2d'), w: 0, h: 0,
      rng: mulberry32(seed), seed, daily,
      t0: 0, now: 0, elapsed: 0, started: false,
      custom: {}, pointer: { x: -999, y: -999, down: false },
      overlay: $('overlay'), snd: Snd, store,
      haptics: store.settings.haptics !== false,
      buzz(p) { if (this.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } },
      finish() { endRun(); }
    };
    resize();
    if (game.init) game.init(g);

    const begin = () => {
      g.t0 = performance.now(); g.now = g.t0; g.started = true;
      lastFrame = g.t0;
      raf = requestAnimationFrame(loop);
    };
    if (game.countdown === false) begin(); else countdown(3, begin);
  }

  function countdown(n, done) {
    const el = $('countdown'), num = $('countdownNum');
    el.hidden = false; num.textContent = n; Snd.tick();
    let i = n;
    const iv = setInterval(() => {
      i--;
      if (i <= 0) { clearInterval(iv); el.hidden = true; Snd.tick(true); cancelCd = null; done(); return; }
      num.textContent = i; Snd.tick();
    }, 650);
    cancelCd = () => { clearInterval(iv); el.hidden = true; cancelCd = null; };
  }

  let lastFrame = 0;
  function loop(ts) {
    if (!g || !g.started) return;
    const dt = Math.min(ts - lastFrame, 50);
    lastFrame = ts; g.now = ts; g.elapsed = ts - g.t0;

    if (game.update) game.update(g, dt);
    if (usesCanvas && game.draw) { g.c.clearRect(0, 0, g.w, g.h); game.draw(g, g.c); }

    const hud = game.hud ? game.hud(g) : [];
    ['A', 'B', 'C'].forEach((k, i) => {
      $('hud' + k).textContent = hud[i] ? hud[i].v : '';
      $('hud' + k + 'k').textContent = hud[i] ? hud[i].k : '';
    });
    $('hudProgress').style.width =
      Math.min(100, (game.progress ? game.progress(g) : 0) * 100).toFixed(1) + '%';

    if (game.done && game.done(g)) { endRun(); return; }
    raf = requestAnimationFrame(loop);
  }

  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = null; if (g) g.started = false; }

  function endRun() {
    if (!g) return;
    stopLoop();
    const metric = game.metric ? game.metric(g) : 0;
    const accuracy = game.useAccuracy && game.accuracy ? game.accuracy(g) : null;
    const prevBest = store.best();
    const score = applyAccuracy(curveScore(game.curve, metric), accuracy);
    const run = store.addRun({
      score, metric, accuracy, ms: Math.round(g.elapsed),
      seed: g.seed, daily: !!g.daily
    });
    if (g.daily) store.setDaily(dailySeed().key, score);
    lastResult = { run, prevBest, isBest: score > prevBest, g };
    Snd.finish(lastResult.isBest);
    go('result');
    renderResult();
  }

  function renderResult() {
    const { run, prevBest, isBest, g: rg } = lastResult;
    $('resTitle').textContent = run.daily ? 'DAILY CHALLENGE' : game.name.toUpperCase();
    $('resScore').textContent = run.score;
    $('resBadge').textContent = isBest && prevBest ? `NEW BEST  +${run.score - prevBest}`
                              : isBest ? 'FIRST RUN' : `BEST ${prevBest}`;
    $('resMetric').textContent = game.metricLabel ? game.metricLabel(rg) : '';
    const bars = game.breakdown ? game.breakdown(rg) : [];
    $('resBars').innerHTML = bars.map(b => `
      <div class="bar-row">
        <div class="bar-top"><span>${b.name}</span><span>${b.value}</span></div>
        <div class="bar-track"><div class="bar-fill" data-f="${b.frac}"></div></div>
      </div>`).join('');
    requestAnimationFrame(() => qsa('.bar-fill').forEach(el => {
      el.style.width = Math.max(0, Math.min(1, +el.dataset.f)) * 100 + '%';
    }));
    Charts.trend($('shTrend'), store.runs.slice(-20).map(x => x.score), 120);
  }

  /* --------------------------------------------------------- pointer */
  function local(e) {
    const r = $('stage').getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top,
             at: (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now() };
  }
  const stage = $('stage');
  stage.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!g || !g.started) return;
    const p = local(e); g.pointer = { ...p, down: true };
    if (game.down) game.down(g, p);
  }, { passive: false });
  stage.addEventListener('pointermove', e => {
    e.preventDefault();
    if (!g) return;
    const p = local(e); g.pointer.x = p.x; g.pointer.y = p.y;
    if (g.started && game.move) game.move(g, p);
  }, { passive: false });
  const upHandler = e => {
    if (!g) return;
    g.pointer.down = false;
    if (g.started && game.up) game.up(g, local(e));
  };
  window.addEventListener('pointerup', upHandler);
  window.addEventListener('pointercancel', upHandler);

  /* ---------------------------------------------------------- resize */
  function resize() {
    if (!g) return;
    const cv = $('stage'), wrap = cv.parentElement;
    const r = usesCanvas ? cv.getBoundingClientRect() : wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    g.w = r.width; g.h = r.height; g.dpr = dpr;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    g.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (game.resized) game.resized(g);
  }
  new ResizeObserver(() => resize()).observe($('stage').parentElement);

  /* ------------------------------------------------------------ bind */
  $('shPlay').onclick = () => startRun(false);
  $('shDaily').onclick = () => startRun(true);
  $('retryBtn').onclick = () => startRun(false);
  $('quitBtn').onclick = () => { if (cancelCd) cancelCd(); stopLoop(); go('home'); };
  $('shareBtn').onclick = () => {
    const t = `${game.name} · ${lastResult.run.score}` +
      (game.metricLabel ? `\n${game.metricLabel(lastResult.g)}` : '');
    if (navigator.share) navigator.share({ text: t }).catch(() => {});
    else navigator.clipboard?.writeText(t);
  };
  $('resetBtn').onclick = () => {
    if (confirm('Delete all runs?')) { store.reset(); go('home'); }
  };
  qsa('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && g && g.started) { stopLoop(); go('home'); }
  });
  window.addEventListener('pointerdown', () => Snd.unlock(), { once: true });

  go('home');
  window.__goapps = { game, store, go, startRun, get g() { return g; }, endRun };
}
