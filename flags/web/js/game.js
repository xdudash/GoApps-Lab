// Flags — twenty questions, one clock. A wrong answer costs five seconds
// rather than ending the run, so knowing every flag is not the ceiling:
// knowing them quickly is.
import { COUNTRIES, WITH_FLAG, REGIONS, REGION_COLOUR, EASY_COUNTRIES, EASY_WITH_FLAG,
         similar, sameRegion, flagSVG } from './data.js';
import { Store } from './store.js';
import { mountGlobe } from './globe.js';

const QUESTIONS = 20;
const PENALTY = 5000;

export const QUESTION_TYPES = [
  { id: 'flag',     label: 'Flag to country' },
  { id: 'capital',  label: 'Country to capital' },
  { id: 'where',    label: 'Place on the globe' },
  { id: 'country',  label: 'Capital to country' }
];

/** The palette the globe is drawn in, kept beside the rest of the game's look. */
export const GLOBE_PALETTE = {
  ocean: '#2A6BD4', oceanDeep: '#143A80',
  land: '#5BE87A', landEdge: '#2FA863', pin: '#FFD64F'
};

const shuffle = (arr, rng) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

function buildQuiz(rng, count = QUESTIONS, region = 'All', weakNames = null, easy = false) {
  const inRegion = c => region === 'All' || c.r === region;
  const weakSet = weakNames ? new Set(weakNames) : null;
  const base = easy ? EASY_COUNTRIES : COUNTRIES;
  const baseFlags = easy ? EASY_WITH_FLAG : WITH_FLAG;
  // In the weak-spot drill the questions come from your own history; the
  // distractors still come from the whole pool, or the answers give themselves
  // away.
  const flagPool = baseFlags.filter(c => inRegion(c) && (!weakSet || weakSet.has(c.n)));
  const allPool = base.filter(c => inRegion(c) && (!weakSet || weakSet.has(c.n)));
  const distractorPool = base.filter(inRegion);
  const distractorFlags = baseFlags.filter(inRegion);
  const quiz = [];
  const used = new Set();
  let guard = 0;

  while (quiz.length < count && guard++ < count * 40) {
    // Rotate the three question types; fall back when a region has too few
    // flags to keep asking flag questions.
    let kind = QUESTION_TYPES[quiz.length % QUESTION_TYPES.length].id;
    const pool = kind === 'flag' ? flagPool : allPool;
    if (!pool.length) break;
    if (kind === 'flag' && flagPool.length < 4) kind = 'capital';

    const source = kind === 'flag' ? flagPool : allPool;
    const country = source[Math.floor(rng() * source.length)];
    const key = kind + ':' + country.n;
    if (used.has(key)) continue;
    if (used.size >= source.length * 2) used.clear();
    used.add(key);

    const near = kind === 'flag' ? similar(country, distractorFlags)
                                 : sameRegion(country, distractorPool);
    const distractors = [];
    const push = c => {
      if (c && c.n !== country.n && !distractors.some(d => d.n === c.n)) distractors.push(c);
    };
    // Keep every distractor close: the nearest lookalike, then two from the
    // next few. A random distractor makes the question answerable by exclusion.
    push(near[0]);
    push(near[1 + Math.floor(rng() * 2)]);
    push(near[3 + Math.floor(rng() * 4)]);
    let tries = 0;
    while (distractors.length < 3 && tries++ < 60) {
      push(distractorPool[Math.floor(rng() * distractorPool.length)]);
    }
    if (distractors.length < 3) continue;

    quiz.push({
      kind, country,
      options: shuffle([country, ...distractors.slice(0, 3)], rng)
    });
  }
  return quiz;
}

export const GAME = {
  id: 'flags', name: 'Flags',

  regions: ['All', ...REGIONS],

  modes: [
    { id: 'sprint', name: 'Sprint',
      tagline: 'Twenty questions. A wrong answer adds five seconds — it never ends your run.' },
    { id: 'survival', name: 'Survival',
      tagline: 'Three lives. No clock. Keep going as long as you can.',
      curve: { floor: 4, ceil: 60 } },
    { id: 'attack', name: 'Time Attack',
      tagline: 'Sixty seconds. Right answer: +1. Wrong answer: −2.',
      curve: { floor: 2, ceil: 34 } },
    { id: 'marathon', name: 'Marathon',
      tagline: 'Every country in the region, one by one. No clock.',
      curve: { floor: 0.3, ceil: 1 } },
    { id: 'weak', name: 'Weak Spots',
      tagline: 'The countries you keep getting wrong, and the ones you have never seen.',
      curve: { floor: 150000, ceil: 38000 } }
  ],

  missions: [
    { id: 'flags-fast', text: 'Finish Sprint in under 60 seconds',
      test: (run, g) => g.mode === 'sprint' && run.metric < 60000 },
    { id: 'flags-perfect', text: 'Answer all twenty correctly in Sprint',
      test: (run, g) => g.mode === 'sprint' && g.custom.wrong === 0 },
    { id: 'flags-30', text: 'Reach 30 answers in Survival',
      test: (run, g) => g.mode === 'survival' && g.custom.i >= 30 },
    { id: 'flags-streak', text: 'Build a streak of 15 correct answers',
      test: (run, g) => (g.custom.bestStreak || 0) >= 15 },
    { id: 'flags-region', text: 'Finish a run in every region',
      test: (run, g) => {
        const seen = JSON.parse(localStorage.getItem('goapps.flags.regions') || '[]');
        if (!seen.includes(g.custom.region)) seen.push(g.custom.region);
        localStorage.setItem('goapps.flags.regions', JSON.stringify(seen));
        return REGIONS.every(r => seen.includes(r));
      } },
    { id: 'flags-attack', text: 'Score 20 points in Time Attack',
      test: (run, g) => g.mode === 'attack' && g.custom.points >= 20 },
    { id: 'flags-marathon', text: 'Finish a Marathon of any region above 80%',
      test: (run, g) => g.mode === 'marathon' && run.metric >= 0.8 },
    { id: 'flags-learn50', text: 'Learn 50 countries (three correct in a row each)',
      test: () => Store.learnedCount() >= 50 },
    { id: 'flags-capitals', text: 'Answer 25 capital questions correctly',
      test: (run, g) => {
        const n = +(localStorage.getItem('goapps.flags.caps') || 0) +
          g.custom.log.filter(r => r.correct && r.kind !== 'flag').length;
        localStorage.setItem('goapps.flags.caps', String(n));
        return n >= 25;
      } }
  ],

  rules: 'Twenty questions, one clock. A wrong answer adds five seconds — it does not stop the run.',
  hint: 'Answer as fast as you can',
  metricLabelShort: 'total time',
  curve: { floor: 150000, ceil: 38000 },      // inverted: a lower total is better
  useAccuracy: false,
  usesCanvas: false,
  countdown: true,

  init(g) {
    g.custom.survival = g.mode === 'survival';
    g.custom.attack = g.mode === 'attack';
    g.custom.marathon = g.mode === 'marathon';
    g.custom.lives = 3;
    g.custom.points = 0;
    g.custom.bestStreak = 0;
    g.custom.region = g.region || 'All';
    const weak = g.mode === 'weak'
      ? Store.weakest(COUNTRIES.filter(c => g.custom.region === 'All' || c.r === g.custom.region)
                               .map(c => c.n), 60)
      : null;
    const regionCount = (g.easy ? EASY_COUNTRIES : COUNTRIES).filter(
      c => g.custom.region === 'All' || c.r === g.custom.region).length;
    const count = g.custom.survival ? 200
                : g.custom.attack ? 120
                : g.custom.marathon ? regionCount
                : QUESTIONS;
    g.custom.easy = !!g.easy;
    g.custom.quiz = buildQuiz(g.rng, count, g.custom.region, weak, g.custom.easy);
    g.custom.total = g.custom.quiz.length;
    g.custom.log = [];
    g.custom.i = 0;
    g.custom.wrong = 0;
    g.custom.times = [];
    g.custom.qStart = 0;
    g.custom.locked = false;
    g.custom.render = () => this._render(g);
    this._render(g);
  },

  _render(g) {
    const C = g.custom;
    const q = C.quiz[C.i];
    if (!q) { g.overlay.innerHTML = ''; return; }
    C.qStart = C.qStart || g.now;

    if (C.globeStop) { C.globeStop(); C.globeStop = null; }

    const head = q.kind === 'where'
      ? `<div class="q-globe" id="qGlobe"></div>
         <div class="ov-q">Which country is here?</div>`
      : q.kind === 'flag'
      ? `<div class="ov-flag">${flagSVG(q.country.f)}</div>
         <div class="ov-q">Whose flag is this?</div>`
      : q.kind === 'capital'
        ? `<div class="ov-q">What is the capital<br>of ${q.country.n}?</div>`
        : `<div class="ov-q">${q.country.cap}<br>is the capital of which country?</div>`;

    const labels = q.options.map(o => q.kind === 'capital' ? o.cap : o.n);
    g.overlay.innerHTML =
      `<div class="ov-wrap">
         ${head}
         <div class="ov-grid">
           ${labels.map((l, i) => `<button class="ov-opt" data-i="${i}">${l}</button>`).join('')}
         </div>
         <div class="ov-note">${
             C.survival ? `${'&#9679;'.repeat(Math.max(0, C.lives))}&nbsp; ${C.i} answered`
           : C.attack   ? `${C.points} point${C.points === 1 ? '' : 's'}`
           : C.marathon ? `${C.i + 1} of ${C.total}`
           : `${C.i + 1} of ${QUESTIONS}`}</div>
       </div>`;

    if (q.kind === 'where') {
      const host = g.overlay.querySelector('#qGlobe');
      if (host) C.globeStop = mountGlobe(host, { pin: q.country.ll, palette: GLOBE_PALETTE });
    }

    g.overlay.querySelectorAll('[data-i]').forEach(b => {
      b.onclick = ev => {
        if (C.locked) return;
        const i = +b.dataset.i;
        const correct = q.options[i].n === q.country.n;
        C.locked = true;
        C.times.push(g.now - C.qStart);
        C.log.push({
          kind: q.kind, country: q.country, correct,
          chosen: q.options[i], ms: Math.round(g.now - C.qStart)
        });
        Store.recordAnswer(q.country.n, correct);
        if (!correct) {
          C.wrong++;
          C.streak = 0;
          if (C.survival) C.lives--;
          if (C.attack) C.points = Math.max(0, C.points - 2);
          b.classList.add('wrong');
          const right = q.options.findIndex(o => o.n === q.country.n);
          g.overlay.querySelector(`[data-i="${right}"]`).classList.add('right');
          g.snd.wrong(); g.buzz(25);
          this._reveal(g, q);
        } else {
          b.classList.add('right');
          C.streak = (C.streak || 0) + 1;
          C.bestStreak = Math.max(C.bestStreak || 0, C.streak);
          C.correct = (C.correct || 0) + 1;
          if (C.attack) C.points++;
          g.snd.correct(C.streak); g.buzz(8);
        }
        // The reveal holds long enough to read, but a tap skips it: an adult
        // who already knows the answer should not be made to wait.
        const advance = () => {
          if (C.advanced) return;
          C.advanced = true;
          clearTimeout(C.pending);
          C.i++; C.locked = false; C.qStart = g.now;
          if (GAME._over(g)) g.finish(); else this._render(g);
        };
        C.advanced = false;
        C.advance = advance;
        C.pending = setTimeout(advance, correct ? 140 : 1800);
      };
    });
  },

  /** One place that decides when a run is over, whatever the mode. */
  _over(g) {
    const C = g.custom;
    if (C.i >= C.quiz.length && C.globeStop) { C.globeStop(); C.globeStop = null; }
    if (C.i >= C.quiz.length) return true;
    if (C.survival) return C.lives <= 0;
    if (C.attack) return g.elapsed >= 60000;
    if (C.marathon) return false;                 // ends when the region is done
    return C.i >= QUESTIONS;
  },

  /** A wrong answer is the only moment the player is actually paying attention,
   *  so this is where the right answer gets the whole screen: flag, country,
   *  capital and region, in large type. */
  _reveal(g, q) {
    const colour = REGION_COLOUR[q.country.r] || REGION_COLOUR.All;
    const el = document.createElement('div');
    el.className = 'reveal';
    el.innerHTML = `
      <div class="rv-tag">THE ANSWER IS</div>
      <div class="rv-pair">
        ${q.country.f ? `<div class="rv-flag">${flagSVG(q.country.f)}</div>` : ''}
        <div class="rv-globe" id="rvGlobe"></div>
      </div>
      <div class="rv-name">${q.country.n}</div>
      <div class="rv-sub">Capital: ${q.country.cap}</div>
      <div class="rv-chip" style="background:${colour};color:#0C1428">${q.country.r}</div>`;
    g.overlay.appendChild(el);
    const host = el.querySelector('#rvGlobe');
    const stop = host ? mountGlobe(host, { pin: q.country.ll, spin: false, palette: GLOBE_PALETTE })
                      : null;
    const close = () => { if (stop) stop(); el.remove(); };
    el.onclick = () => { close(); if (g.custom.advance) g.custom.advance(); };
    setTimeout(close, 1900);
  },

  hud(g) {
    const C = g.custom;
    if (C.attack) {
      return [
        { v: Math.max(0, Math.ceil((60000 - g.elapsed) / 1000)).toString(), k: 'SECONDS LEFT' },
        { v: C.streak > 1 ? `x${C.streak}` : '—', k: 'STREAK' },
        { v: String(C.points), k: 'POINTS' }
      ];
    }
    if (C.marathon) {
      return [
        { v: `${C.i}/${C.total}`, k: 'COUNTRY' },
        { v: C.streak > 1 ? `x${C.streak}` : '—', k: 'STREAK' },
        { v: `${Math.round((C.correct || 0) / Math.max(1, C.i) * 100)}%`, k: 'CORRECT' }
      ];
    }
    if (C.survival) {
      return [
        { v: String(C.i), k: 'ANSWERED' },
        { v: C.streak > 1 ? `x${C.streak}` : '—', k: 'STREAK' },
        { v: '&#9679;'.repeat(Math.max(0, C.lives)) || '—', k: 'LIVES' }
      ];
    }
    const t = (g.elapsed + C.wrong * PENALTY) / 1000;
    return [
      { v: t.toFixed(1), k: 'SECONDS' },
      { v: C.streak > 1 ? `x${C.streak}` : String(C.wrong), k: C.streak > 1 ? 'STREAK' : 'WRONG' },
      { v: `${Math.min(C.i + 1, QUESTIONS)}/${QUESTIONS}`, k: 'QUESTION' }
    ];
  },
  progress(g) {
    const C = g.custom;
    if (C.attack) return Math.min(1, g.elapsed / 60000);
    if (C.marathon) return C.i / Math.max(1, C.total);
    return C.survival ? Math.min(1, C.i / 40) : C.i / QUESTIONS;
  },
  done(g) { return GAME._over(g); },
  metric(g) {
    const C = g.custom;
    if (C.survival) return C.i;                 // answers given before the lives ran out
    if (C.attack) return C.points;
    if (C.marathon) return (C.correct || 0) / Math.max(1, C.total);
    return g.elapsed + C.wrong * PENALTY;
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.attack) return `${C.points} points · ${C.correct || 0} correct in 60 s`;
    if (C.marathon) {
      return `${C.correct || 0} of ${C.total} · ${Math.round((C.correct || 0) / Math.max(1, C.total) * 100)}%`;
    }
    if (C.survival) return `${C.i} answered · best streak ${C.bestStreak}`;
    return `${((g.elapsed + C.wrong * PENALTY) / 1000).toFixed(1)} s · ${C.wrong} wrong`;
  },
  breakdown(g) {
    const C = g.custom;
    const sorted = [...C.times].sort((a, b) => a - b);
    const med = sorted.length ? sorted[sorted.length >> 1] : 0;
    const slowest = Math.max(...C.times, 0);
    if (C.attack) {
      return [
        { name: 'Points', value: String(C.points), frac: Math.min(1, C.points / 34) },
        { name: 'Correct', value: String(C.correct || 0), frac: Math.min(1, (C.correct || 0) / 40) },
        { name: 'Best streak', value: String(C.bestStreak), frac: Math.min(1, C.bestStreak / 25) },
        { name: 'Median answer', value: `${(med / 1000).toFixed(2)} s`,
          frac: Math.max(0, Math.min(1, (6000 - med) / 5000)) }
      ];
    }
    if (C.marathon) {
      return [
        { name: 'Correct', value: `${C.correct || 0}/${C.total}`,
          frac: (C.correct || 0) / Math.max(1, C.total) },
        { name: 'Best streak', value: String(C.bestStreak), frac: Math.min(1, C.bestStreak / 40) },
        { name: 'Time taken', value: `${Math.round(g.elapsed / 60000)} min`,
          frac: Math.max(0, 1 - g.elapsed / 1800000) }
      ];
    }
    if (C.survival) {
      return [
        { name: 'Answered', value: String(C.i), frac: Math.min(1, C.i / 60) },
        { name: 'Best streak', value: String(C.bestStreak), frac: Math.min(1, C.bestStreak / 25) },
        { name: 'Median answer', value: `${(med / 1000).toFixed(2)} s`,
          frac: Math.max(0, Math.min(1, (6000 - med) / 5000)) }
      ];
    }
    return [
      { name: 'Raw time', value: `${(g.elapsed / 1000).toFixed(1)} s`,
        frac: Math.max(0, Math.min(1, (120000 - g.elapsed) / 90000)) },
      { name: 'Correct', value: `${QUESTIONS - C.wrong}/${QUESTIONS}`,
        frac: (QUESTIONS - C.wrong) / QUESTIONS },
      { name: 'Median answer', value: `${(med / 1000).toFixed(2)} s`,
        frac: Math.max(0, Math.min(1, (6000 - med) / 5000)) },
      { name: 'Slowest answer', value: `${(slowest / 1000).toFixed(2)} s`,
        frac: Math.max(0, Math.min(1, (12000 - slowest) / 10000)) }
    ];
  },

  /** Every question of the run, wrong ones first: the part that teaches. */
  rewardDetail(g) {
    const C = g.custom;
    const rows = [...C.log]
      .sort((a, b) => (a.correct === b.correct) ? b.ms - a.ms : (a.correct ? 1 : -1))
      .map(r => {
        const asked = r.kind === 'flag' ? 'Flag'
                    : r.kind === 'capital' ? `Capital of ${r.country.n}`
                    : `${r.country.cap} is the capital of`;
        const answer = r.kind === 'capital' ? r.country.cap : r.country.n;
        const mark = r.correct ? '' : ' style="color:var(--bad)"';
        const yours = r.correct ? ''
          : ` <span style="color:var(--muted)">· you said ${
              r.kind === 'capital' ? r.chosen.cap : r.chosen.n}</span>`;
        return `<div class="bar-t"${mark}><span style="flex:1;text-align:left">${asked} → <b>${answer}</b>${yours}</span>
                <span>${(r.ms / 1000).toFixed(1)} s</span></div>`;
      }).join('');
    const byRegion = {};
    for (const r of C.log) {
      const k = r.country.r;
      byRegion[k] = byRegion[k] || { n: 0, ok: 0 };
      byRegion[k].n++; if (r.correct) byRegion[k].ok++;
    }
    const regions = Object.entries(byRegion)
      .map(([k, v]) => `<div class="bar-t"><span>${k}</span>
                        <span>${v.ok}/${v.n}</span></div>`).join('');
    return `<div class="label">BY REGION</div>
            <div style="margin:10px 0 18px">${regions}</div>
            <div class="label">EVERY QUESTION, WRONG ONES FIRST</div>
            <div style="margin-top:10px">${rows}</div>`;
  },

  /** A strip of flags scrolling past. */
  homeArt(c, w, h, t) {
    const fw = 72, fh = 48, gap = 14;
    const span = fw + gap;
    const off = (t / 26) % span;
    const y = (h - fh) / 2;
    for (let i = -1; i < Math.ceil(w / span) + 1; i++) {
      const idx = (i + Math.floor(t / 26 / span)) % WITH_FLAG.length;
      const country = WITH_FLAG[(idx + WITH_FLAG.length) % WITH_FLAG.length];
      if (!country) continue;
      const x = i * span - off;
      const f = country.f;
      c.save();
      c.beginPath(); c.roundRect(x, y, fw, fh, 6); c.clip();
      if (f.t === 'v' || f.t === 'h') {
        const wts = f.w || f.c.map(() => 1);
        const total = wts.reduce((a, b) => a + b, 0);
        let o = 0;
        f.c.forEach((col, k) => {
          const size = (f.t === 'v' ? fw : fh) * wts[k] / total;
          c.fillStyle = col;
          if (f.t === 'v') c.fillRect(x + o, y, size + 0.5, fh);
          else c.fillRect(x, y + o, fw, size + 0.5);
          o += size;
        });
      } else if (f.t === 'circle') {
        c.fillStyle = f.c[0]; c.fillRect(x, y, fw, fh);
        c.fillStyle = f.c[1];
        c.beginPath(); c.arc(x + fw / 2, y + fh / 2, fh * 0.28, 0, 7); c.fill();
      } else if (f.t === 'cross') {
        c.fillStyle = f.c[0]; c.fillRect(x, y, fw, fh);
        c.fillStyle = f.c[1];
        c.fillRect(x + fw * 0.3, y, fh * 0.22, fh);
        c.fillRect(x, y + fh / 2 - fh * 0.11, fw, fh * 0.22);
      } else {
        c.fillStyle = f.c[0]; c.fillRect(x, y, fw, fh);
        c.fillStyle = f.c[1];
        c.fillRect(x + fw / 2 - 5, y + fh * 0.2, 10, fh * 0.6);
        c.fillRect(x + fw * 0.26, y + fh / 2 - 5, fw * 0.48, 10);
      }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1;
      c.beginPath(); c.roundRect(x + 0.5, y + 0.5, fw - 1, fh - 1, 6); c.stroke();
    }
    const fade = c.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, '#101A36'); fade.addColorStop(0.12, 'rgba(16,26,54,0)');
    fade.addColorStop(0.88, 'rgba(16,26,54,0)'); fade.addColorStop(1, '#101A36');
    c.fillStyle = fade; c.fillRect(0, 0, w, h);
  },
};
