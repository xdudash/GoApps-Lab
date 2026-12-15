// Flags — twenty questions, one clock. A wrong answer costs five seconds
// rather than ending the run, so knowing every flag is not the ceiling:
// knowing them quickly is.
import { COUNTRIES, similar, flagSVG } from './data.js';

const QUESTIONS = 20;
const PENALTY = 5000;

function buildQuiz(rng, count = QUESTIONS) {
  let pool = [...COUNTRIES];
  const quiz = [];
  const used = new Set();
  while (quiz.length < count) {
    // Survival runs longer than the country list, so the pool refills.
    if (!pool.length) { pool = [...COUNTRIES]; used.clear(); }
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

  modes: [
    { id: 'sprint', name: 'Sprint',
      tagline: 'Twenty questions, one clock. A wrong answer adds five seconds.' },
    { id: 'survival', name: 'Survival',
      tagline: 'Three lives, no clock, and the questions keep coming. How far can you go?',
      curve: { floor: 4, ceil: 60 } }
  ],

  missions: [
    { id: 'flags-fast', text: 'Finish Sprint in under 60 seconds',
      test: (run, g) => g.mode === 'sprint' && run.metric < 60000 },
    { id: 'flags-perfect', text: 'Answer all twenty correctly in Sprint',
      test: (run, g) => g.mode === 'sprint' && g.custom.wrong === 0 },
    { id: 'flags-30', text: 'Reach 30 answers in Survival',
      test: (run, g) => g.mode === 'survival' && g.custom.i >= 30 },
    { id: 'flags-streak', text: 'Build a streak of 15 correct answers',
      test: (run, g) => (g.custom.bestStreak || 0) >= 15 }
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
    g.custom.lives = 3;
    g.custom.bestStreak = 0;
    g.custom.quiz = buildQuiz(g.rng, g.custom.survival ? 200 : QUESTIONS);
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
         <div class="ov-note" style="margin-top:12px">${C.survival
             ? `${'&#9679;'.repeat(Math.max(0, C.lives))}&nbsp; ${C.i} answered`
             : `${C.i + 1} of ${QUESTIONS}`}</div>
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
          if (C.survival) C.lives--;
          b.classList.add('wrong');
          const right = q.options.findIndex(o => o.n === q.country.n);
          g.overlay.querySelector(`[data-i="${right}"]`).classList.add('right');
          g.snd.wrong(); g.buzz(25);
        } else {
          b.classList.add('right');
          C.streak = (C.streak || 0) + 1;
          C.bestStreak = Math.max(C.bestStreak || 0, C.streak);
          g.snd.correct(C.streak); g.buzz(8);
        }
        setTimeout(() => {
          C.i++; C.locked = false; C.qStart = g.now;
          const over = C.survival ? (C.lives <= 0 || C.i >= C.quiz.length) : C.i >= QUESTIONS;
          if (over) g.finish(); else this._render(g);
        }, correct ? 120 : 420);
      };
    });
  },

  hud(g) {
    const C = g.custom;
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
    return C.survival ? Math.min(1, C.i / 40) : C.i / QUESTIONS;
  },
  done(g) {
    const C = g.custom;
    return C.survival ? (C.lives <= 0 || C.i >= C.quiz.length) : C.i >= QUESTIONS;
  },
  metric(g) {
    const C = g.custom;
    if (C.survival) return C.i;                 // answers given before the lives ran out
    return g.elapsed + C.wrong * PENALTY;
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.survival) return `${C.i} answered · best streak ${C.bestStreak}`;
    return `${((g.elapsed + C.wrong * PENALTY) / 1000).toFixed(1)} s · ${C.wrong} wrong`;
  },
  breakdown(g) {
    const C = g.custom;
    const sorted = [...C.times].sort((a, b) => a - b);
    const med = sorted.length ? sorted[sorted.length >> 1] : 0;
    const slowest = Math.max(...C.times, 0);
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

  /** A strip of flags scrolling past. */
  homeArt(c, w, h, t) {
    const fw = 72, fh = 48, gap = 14;
    const span = fw + gap;
    const off = (t / 26) % span;
    const y = (h - fh) / 2;
    for (let i = -1; i < Math.ceil(w / span) + 1; i++) {
      const idx = (i + Math.floor(t / 26 / span)) % COUNTRIES.length;
      const country = COUNTRIES[(idx + COUNTRIES.length) % COUNTRIES.length];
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
    fade.addColorStop(0, '#0C0F18'); fade.addColorStop(0.12, 'rgba(12,15,24,0)');
    fade.addColorStop(0.88, 'rgba(12,15,24,0)'); fade.addColorStop(1, '#0C0F18');
    c.fillStyle = fade; c.fillRect(0, 0, w, h);
  },
};
