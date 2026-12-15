// Flags — twenty questions, one clock. A wrong answer costs five seconds
// rather than ending the run, so knowing every flag is not the ceiling:
// knowing them quickly is.
import { COUNTRIES, similar, flagSVG } from './data.js';

const QUESTIONS = 20;
const PENALTY = 5000;

function buildQuiz(rng) {
  const pool = [...COUNTRIES];
  const quiz = [];
  const used = new Set();
  while (quiz.length < QUESTIONS && pool.length) {
    const idx = Math.floor(rng() * pool.length);
    const country = pool.splice(idx, 1)[0];
    if (used.has(country.n)) continue;
    used.add(country.n);

    const kind = quiz.length % 3 === 2 ? 'capital' : 'flag';
    const near = similar(country, COUNTRIES);
    const distractors = [];
    if (kind === 'flag') {
      distractors.push(near[0]);                                   // looks alike
      distractors.push(near[1 + Math.floor(rng() * 3)]);           // also close
    } else {
      distractors.push(near[Math.floor(rng() * 4)]);
    }
    while (distractors.length < 3) {
      const c = COUNTRIES[Math.floor(rng() * COUNTRIES.length)];
      if (c.n !== country.n && !distractors.some(d => d && d.n === c.n)) distractors.push(c);
    }
    const options = [country, ...distractors.slice(0, 3)];
    for (let i = options.length - 1; i > 0; i--) {              // seeded shuffle
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    quiz.push({ kind, country, options });
  }
  return quiz;
}

export const GAME = {
  id: 'flags', name: 'Flags',
  rules: 'Twenty questions, one clock. A wrong answer adds five seconds — it does not stop the run.',
  hint: 'Answer as fast as you can',
  metricLabelShort: 'total time',
  curve: { floor: 150000, ceil: 38000 },      // inverted: a lower total is better
  useAccuracy: false,
  usesCanvas: false,
  countdown: true,

  init(g) {
    g.custom.quiz = buildQuiz(g.rng);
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

    const head = q.kind === 'flag'
      ? `<div class="ov-flag">${flagSVG(q.country.f)}</div>
         <div class="ov-q">Which country?</div>`
      : `<div class="ov-q">Capital of<br>${q.country.n}?</div>`;

    const labels = q.options.map(o => q.kind === 'flag' ? o.n : o.cap);
    g.overlay.innerHTML =
      `<div class="ov-wrap">
         ${head}
         <div class="ov-grid">
           ${labels.map((l, i) => `<button class="ov-opt" data-i="${i}">${l}</button>`).join('')}
         </div>
         <div class="ov-note" style="margin-top:12px">${C.i + 1} of ${QUESTIONS}</div>
       </div>`;

    g.overlay.querySelectorAll('[data-i]').forEach(b => {
      b.onclick = ev => {
        if (C.locked) return;
        const i = +b.dataset.i;
        const correct = q.options[i].n === q.country.n;
        C.locked = true;
        C.times.push(g.now - C.qStart);
        if (!correct) {
          C.wrong++;
          C.streak = 0;
          b.classList.add('wrong');
          const right = q.options.findIndex(o => o.n === q.country.n);
          g.overlay.querySelector(`[data-i="${right}"]`).classList.add('right');
          g.snd.wrong(); g.buzz(25);
        } else {
          b.classList.add('right');
          C.streak = (C.streak || 0) + 1;
          g.snd.correct(C.streak); g.buzz(8);
        }
        setTimeout(() => {
          C.i++; C.locked = false; C.qStart = g.now;
          if (C.i >= QUESTIONS) g.finish(); else this._render(g);
        }, correct ? 120 : 420);
      };
    });
  },

  hud(g) {
    const C = g.custom;
    const t = (g.elapsed + C.wrong * PENALTY) / 1000;
    return [
      { v: t.toFixed(1), k: 'SECONDS' },
      { v: C.streak > 1 ? `x${C.streak}` : String(C.wrong), k: C.streak > 1 ? 'STREAK' : 'WRONG' },
      { v: `${Math.min(C.i + 1, QUESTIONS)}/${QUESTIONS}`, k: 'QUESTION' }
    ];
  },
  progress(g) { return g.custom.i / QUESTIONS; },
  done(g) { return g.custom.i >= QUESTIONS; },
  metric(g) { return g.elapsed + g.custom.wrong * PENALTY; },
  metricLabel(g) {
    const C = g.custom;
    return `${((g.elapsed + C.wrong * PENALTY) / 1000).toFixed(1)} s · ${C.wrong} wrong`;
  },
  breakdown(g) {
    const C = g.custom;
    const sorted = [...C.times].sort((a, b) => a - b);
    const med = sorted.length ? sorted[sorted.length >> 1] : 0;
    const slowest = Math.max(...C.times, 0);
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

  /** Rewarded: the questions that actually cost you the clock. */
  rewardDetail(g) {
    const C = g.custom;
    const rows = C.times.map((t, i) => ({ t, q: C.quiz[i] }))
      .filter(r => r.q)
      .sort((a, b) => b.t - a.t)
      .slice(0, 6)
      .map(r => `<div class="bar-t"><span>${r.q.country.n}${r.q.kind === 'capital' ? ' · capital' : ''}</span>
                 <span>${(r.t / 1000).toFixed(2)} s</span></div>`).join('');
    return `<div class="label">YOUR SLOWEST SIX</div>
            <div style="margin-top:12px">${rows}</div>`;
  },
};
