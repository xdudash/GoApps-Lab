import { Store } from './store.js';
import { makeVessel, glassPath, VESSEL_NAMES } from './vessels.js';
import { challengeById, starTargets, starsFor } from './challenges.js';
import { mulberry32 } from './rng.js';

// Pour — hold to pour, release to stop, hit the target volume.
//
// Two things make it a game rather than a timer. The flow ramps and surges, so
// seconds cannot be counted; and the stream keeps running after release, so a
// player who lets go exactly on the number always overshoots. The glass shape
// is the third: in a cone or a bowl the level does not rise evenly.

const VIOLET = '#9B6CFF', TEAL = '#5FE3C0', RED = '#FF6B8B', DIM = '#2A2550';
export const ACCENT = VIOLET;

const POURS = 8;
const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;

/**
 * A flow curve: base rate, ramp, surge, and the tail after release.
 *
 * The base rate follows the target, so a pour takes two or three seconds
 * whether it is 40 ml into a shot glass or 540 into a carafe. A fixed rate
 * made the big glasses a nine-second hold, which is not a casual game, it is
 * a chore.
 */
function makeFlow(rng, hard = 0, target = 150) {
  const base = Math.max(26, Math.min(170, target / 2.6)) * (0.85 + rng() * 0.3);
  return {
    base,
    tau: 280 - 140 * hard + rng() * 110,
    amp: 0.08 + 0.26 * hard * rng(),
    period: 600 + rng() * 1200,
    phase: rng() * 7,
    tail: 90 + rng() * 70 + hard * 40
  };
}

const rateAt = (f, t) =>
  f.base * (1 - Math.exp(-t / f.tau)) * (1 + f.amp * Math.sin(2 * Math.PI * t / f.period + f.phase));

/** How much more arrives after letting go at time t: the tail, integrated. */
const tailVolume = (f, t) => rateAt(f, t) * f.tail / 2000;

/**
 * The moment the player should have released to land exactly on the target.
 * Stepping the same curve the game uses, so the number it reports afterwards
 * is the game's own arithmetic rather than an estimate.
 */
function idealRelease(f, target, startVolume = 0) {
  let v = startVolume, t = 0;
  const dt = 4;
  for (; t < 60000; t += dt) {
    const next = v + rateAt(f, t) * dt / 1000;
    if (next + tailVolume(f, t) >= target) break;
    v = next;
  }
  return t;
}

export const GAME = {
  id: 'pour', name: 'Pour',

  modes: [
    { id: 'classic', name: 'Classic',
      tagline: 'Eight pours into eight different glasses. The flow is never the same twice.' },
    { id: 'blind', name: 'Blind',
      tagline: 'The glass is covered. Only the stream and the sound are left.',
      curve: { floor: 34, ceil: 0 } },
    { id: 'topup', name: 'Top Up',
      tagline: 'The glass already has something in it. The target is the total.',
      curve: { floor: 28, ceil: 0 } },
    { id: 'survival', name: 'Survival',
      tagline: 'The margin tightens with every pour. One miss and it is over.',
      curve: { floor: 0, ceil: 14 } },
    { id: 'attack', name: 'Time Attack',
      tagline: 'Sixty seconds. Every pour within eight millilitres counts.',
      curve: { floor: 0, ceil: 16 } }
  ],

  missions: [
    { id: 'pour-exact', text: 'Land a pour within 1 ml of the target',
      test: (run, g) => g.custom.errors.length > 0 && Math.min(...g.custom.errors) < 1 },
    { id: 'pour-steady', text: 'Finish Classic with a mean error under 8 ml',
      test: (run, g) => g.mode === 'classic' && run.metric < 8 },
    { id: 'pour-blind', text: 'Finish Blind with a mean error under 18 ml',
      test: (run, g) => g.mode === 'blind' && run.metric < 18 },
    { id: 'pour-four', text: 'Get four pours within 5 ml in one run',
      test: (run, g) => g.custom.errors.filter(e => e < 5).length >= 4 },
    { id: 'pour-survive', text: 'Survive ten pours',
      test: (run, g) => g.mode === 'survival' && g.custom.cleared >= 10 },
    { id: 'pour-topup', text: 'Finish Top Up with a mean error under 10 ml',
      test: (run, g) => g.mode === 'topup' && run.metric < 10 },
    { id: 'pour-stars', text: 'Collect 18 stars across the challenges',
      test: () => Store.totalStars() >= 18 },
    { id: 'pour-daily', text: 'Complete a daily set', test: run => !!run.daily }
  ],

  rules: 'Fill to exactly the amount asked for. The glass has no markings, the flow is never the same twice, and it keeps running after you let go.',
  hint: 'Hold to pour, release to stop',
  metricLabelShort: 'mean error',
  curve: { floor: 24, ceil: 0 },           // inverted: fewer millilitres of error is better
  countdown: false,

  /* ------------------------------------------------------------- set-up */
  init(g) {
    const C = g.custom;
    C.mode = g.challengeId ? 'challenge' : g.mode;
    C.i = 0;
    C.errors = [];
    C.cleared = 0;
    C.poured = 0;
    C.state = 'ready';                     // ready | pouring | tail | shown
    C.margin = 14;                         // Survival: millilitres allowed
    C.showTarget = Store.settings.showTarget !== false;

    if (C.mode === 'challenge') {
      C.challenge = challengeById(g.challengeId);
      C.targets = starTargets(C.challenge);
      C.best = Store.bestOn(C.challenge.id);
      C.pours = [this._fromChallenge(C.challenge)];
      return;
    }
    C.pours = [this._pour(g, 0)];
  },

  _fromChallenge(ch) {
    const rng = mulberry32(ch.seed);
    return {
      target: ch.target, start: 0,
      vessel: makeVessel(ch.v, ch.cap),
      flow: makeFlow(rng, 0.5, ch.target)
    };
  },

  /** A pour for the endless modes: the glass gets odder as the run goes on. */
  _pour(g, i) {
    const hard = Math.min(1, i / 9);
    const pool = i < 2 ? ['tumbler', 'flute', 'shot']
               : i < 5 ? ['tumbler', 'flute', 'taper', 'vase']
               : VESSEL_NAMES;
    const kind = pool[Math.floor(g.rng() * pool.length)];
    const cap = Math.round((180 + g.rng() * 380) / 10) * 10;
    const target = Math.round(cap * (0.25 + g.rng() * 0.65) / 5) * 5;
    const start = g.custom.mode === 'topup'
      ? Math.round(target * (0.15 + g.rng() * 0.35) / 5) * 5 : 0;
    return { target, start, vessel: makeVessel(kind, cap),
             flow: makeFlow(g.rng, hard, target - start) };
  },

  _current(g) { return g.custom.pours[g.custom.pours.length - 1]; },

  /* -------------------------------------------------------------- input */
  down(g) {
    const C = g.custom;
    if (C.state !== 'ready') return;
    C.state = 'pouring';
    C.holdStart = g.now;
    C.poured = this._current(g).start;
    g.snd.startPour();
  },
  up(g) {
    const C = g.custom;
    if (C.state !== 'pouring') return;
    const p = this._current(g);
    C.state = 'tail';
    C.tailStart = g.now;
    C.heldFor = g.now - C.holdStart;
    C.rateAtRelease = rateAt(p.flow, C.heldFor);
    g.snd.stopPour();
    g.snd.drip(3);
  },

  /* ------------------------------------------------------------- the run */
  update(g, dt) {
    const C = g.custom;
    const p = this._current(g);
    if (!p) return;

    if (C.state === 'pouring') {
      const rate = rateAt(p.flow, g.now - C.holdStart);
      C.poured += rate * dt / 1000;
      g.snd.updatePour(Math.min(1, C.poured / p.vessel.capacity), rate);
      if (g.now - (C.lastDrop || 0) > 55) {
        C.lastDrop = g.now;
        const box = this._box(g);
        const y = box.y + box.h - p.vessel.levelFor(C.poured) * box.h;
        g.fx.spray(g.w / 2, y, 0, -1, 2, VIOLET);
      }
      // a glass that is already overflowing has answered the question
      if (C.poured > p.vessel.capacity * 1.08) {
        C.state = 'tail'; C.tailStart = g.now;
        C.heldFor = g.now - C.holdStart; C.rateAtRelease = 0;
      }
      return;
    }

    if (C.state === 'tail') {
      const k = (g.now - C.tailStart) / p.flow.tail;
      if (k < 1) { C.poured += C.rateAtRelease * Math.max(0, 1 - k) * dt / 1000; return; }
      this._settle(g, p);
      return;
    }

    if (C.state === 'shown' && g.now - C.shownAt > (C.mode === 'attack' ? 620 : 1150)) {
      if (C.mode === 'challenge' || C.dead) { C.finished = true; return; }
      C.i++;
      if ((C.mode === 'classic' || C.mode === 'blind' || C.mode === 'topup')
          && C.errors.length >= POURS) { C.finished = true; return; }
      C.pours.push(this._pour(g, C.i));
      C.poured = 0;
      C.state = 'ready';
    }
  },

  /** The pour has finished running: measure it, and work out the better moment. */
  _settle(g, p) {
    const C = g.custom;
    const err = Math.abs(C.poured - p.target);
    C.errors.push(err);
    C.lastErr = C.poured - p.target;
    C.lastLevel = p.vessel.levelFor(C.poured);
    C.ideal = idealRelease(p.flow, p.target, p.start);
    C.offBy = Math.round(C.heldFor - C.ideal);
    C.state = 'shown';
    C.shownAt = g.now;

    if (C.mode === 'survival') {
      if (err <= C.margin) { C.cleared++; C.margin = Math.max(2, C.margin - 1); }
      else C.dead = true;
    }
    if (C.mode === 'attack' && err <= 8) C.cleared++;

    g.snd.good(err < 4 ? 8 : 0);
    g.buzz(err < 4 ? [8, 30, 8] : 12);
    const box = this._box(g);
    if (err < 4) {
      g.fx.burst(g.w / 2, box.y + box.h / 2, 22, VIOLET, 0.3);
      g.fx.float(g.w / 2, box.y - 10, 'PERFECT', VIOLET);
    } else if (err > 18) {
      g.fx.shake(6, 200);
    }
  },

  /* ------------------------------------------------------------- render */
  _box(g) {
    const w = Math.min(g.w * 0.46, 196);
    const h = Math.min(g.h * 0.46, 300);
    return { x: (g.w - w) / 2, y: g.h - h - 76, w, h };
  },

  draw(g, c) {
    const C = g.custom;
    const p = this._current(g);
    if (!p) return;
    const box = this._box(g);
    const v = p.vessel;
    const covered = C.mode === 'blind' && C.state !== 'shown';

    // the target
    c.fillStyle = '#fff'; c.font = '800 54px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(`${p.target}`, g.w / 2, box.y - 74);
    c.fillStyle = '#A9B4DC'; c.font = '700 12px Inter, sans-serif';
    c.fillText(p.start ? `MILLILITRES IN TOTAL` : 'MILLILITRES', g.w / 2, box.y - 50);

    const level = v.levelFor(C.poured);
    const surfaceY = box.y + box.h - level * box.h;

    // the liquid, clipped to the glass
    c.save();
    glassPath(c, v, box);
    c.clip();
    if (!covered) {
      const grd = c.createLinearGradient(0, surfaceY, 0, box.y + box.h);
      grd.addColorStop(0, 'rgba(155,108,255,.95)');
      grd.addColorStop(1, 'rgba(95,227,192,.80)');
      c.fillStyle = grd;
      c.fillRect(box.x - 4, surfaceY, box.w + 8, box.h);
      if (level > 0.004) {
        const wob = C.state === 'pouring' ? Math.sin(g.now / 90) * 2.0 : 0;
        c.fillStyle = 'rgba(255,255,255,.45)';
        c.beginPath();
        c.ellipse(g.w / 2, surfaceY + wob, v.radius(level) * box.w / 2, 4.5, 0, 0, 7);
        c.fill();
      }
      // what was already in the glass before this pour
      if (p.start) {
        const sy = box.y + box.h - v.levelFor(p.start) * box.h;
        c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1.4;
        c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(box.x - 4, sy); c.lineTo(box.x + box.w + 4, sy); c.stroke();
        c.setLineDash([]);
      }
    } else {
      c.fillStyle = '#121033';
      c.fillRect(box.x - 4, box.y - 4, box.w + 8, box.h + 8);
      c.strokeStyle = 'rgba(155,108,255,.10)'; c.lineWidth = 1;
      for (let y = box.y + 16; y < box.y + box.h - 10; y += 14) {
        c.beginPath(); c.moveTo(box.x, y); c.lineTo(box.x + box.w, y); c.stroke();
      }
      c.fillStyle = '#6B77A6'; c.font = '800 11px Inter, sans-serif';
      c.letterSpacing = '2px';
      c.fillText('COVERED', g.w / 2, box.y + box.h / 2);
      c.letterSpacing = '0px';
    }

    // where the target was — shown afterwards, never during the pour
    if (C.state === 'shown' && C.showTarget) {
      const ty = box.y + box.h - v.levelFor(p.target) * box.h;
      c.strokeStyle = TEAL; c.lineWidth = 2; c.setLineDash([7, 5]);
      c.beginPath(); c.moveTo(box.x - 6, ty); c.lineTo(box.x + box.w + 6, ty); c.stroke();
      c.setLineDash([]);
    }
    c.restore();

    // the glass itself
    glassPath(c, v, box);
    c.strokeStyle = covered ? DIM : 'rgba(255,255,255,.45)';
    c.lineWidth = 2.5;
    c.stroke();
    glassPath(c, v, box, 7);
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 2; c.stroke();

    // the stream
    if (C.state === 'pouring' || C.state === 'tail') {
      const r = C.state === 'pouring'
        ? rateAt(p.flow, g.now - C.holdStart)
        : C.rateAtRelease * Math.max(0, 1 - (g.now - C.tailStart) / p.flow.tail);
      const wdt = Math.max(1.5, Math.min(12, r / 4));
      const top = box.y - 40;
      const grd = c.createLinearGradient(0, top, 0, box.y + 8);
      grd.addColorStop(0, 'rgba(155,108,255,.95)');
      grd.addColorStop(1, 'rgba(95,227,192,.95)');
      c.fillStyle = grd;
      c.beginPath();
      c.moveTo(g.w / 2 - wdt / 2, top);
      c.lineTo(g.w / 2 + wdt / 2, top);
      c.lineTo(g.w / 2 + wdt * 0.3, box.y + 8);
      c.lineTo(g.w / 2 - wdt * 0.3, box.y + 8);
      c.closePath(); c.fill();
    }

    // the verdict
    const bottom = box.y + box.h;
    if (C.state === 'shown') {
      const e = C.lastErr;
      c.fillStyle = Math.abs(e) < 4 ? TEAL : (Math.abs(e) < 12 ? '#fff' : RED);
      c.font = '800 30px Inter, sans-serif';
      c.fillText(`${e > 0 ? '+' : ''}${e.toFixed(1)} ml`, g.w / 2, bottom + 42);
      if (C.offBy != null && Math.abs(C.offBy) >= 8) {
        c.fillStyle = '#A9B4DC'; c.font = '600 13px Inter, sans-serif';
        c.fillText(C.offBy > 0 ? `${C.offBy} ms too late` : `${-C.offBy} ms too early`,
                   g.w / 2, bottom + 66);
      }
    } else if (C.state === 'ready') {
      c.fillStyle = '#A9B4DC'; c.font = '600 13px Inter, sans-serif';
      c.fillText('Hold anywhere to pour', g.w / 2, bottom + 42);
    }
  },

  /* ---------------------------------------------------------------- HUD */
  hud(g) {
    const C = g.custom;
    const last = C.lastErr != null ? `${C.lastErr > 0 ? '+' : ''}${C.lastErr.toFixed(0)}` : '—';
    if (C.mode === 'survival') {
      return [{ v: C.cleared, k: 'CLEARED' }, { v: last, k: 'LAST ML' },
              { v: `${C.margin}`, k: 'ALLOWED ML' }];
    }
    if (C.mode === 'attack') {
      return [{ v: Math.max(0, Math.ceil((60000 - (g.now - g.t0)) / 1000)), k: 'SECONDS LEFT' },
              { v: C.cleared, k: 'COUNTED' }, { v: last, k: 'LAST ML' }];
    }
    if (C.mode === 'challenge') {
      return [{ v: C.challenge.n, k: 'CHALLENGE' }, { v: last, k: 'YOUR POUR' },
              { v: C.best != null ? `${C.best.toFixed(1)}` : '—', k: 'BEST ML' }];
    }
    return [{ v: `${Math.min(C.errors.length + 1, POURS)}/${POURS}`, k: 'POUR' },
            { v: last, k: 'LAST ML' },
            { v: C.errors.length ? mean(C.errors).toFixed(1) : '—', k: 'MEAN ERR' }];
  },
  progress(g) {
    const C = g.custom;
    if (C.mode === 'attack') return (g.now - g.t0) / 60000;
    if (C.mode === 'survival') return Math.min(1, C.cleared / 14);
    if (C.mode === 'challenge') return C.errors.length;
    return C.errors.length / POURS;
  },
  done(g) {
    const C = g.custom;
    if (C.mode === 'attack') return (g.now - g.t0) >= 60000 && C.state === 'ready';
    return !!C.finished;
  },

  /* ------------------------------------------------------------ scoring */
  metric(g) {
    const C = g.custom;
    if (C.mode === 'survival' || C.mode === 'attack') return C.cleared;
    return mean(C.errors);
  },
  metricLabel(g) {
    const C = g.custom;
    if (C.mode === 'survival') return `${C.cleared} pour${C.cleared === 1 ? '' : 's'} survived`;
    if (C.mode === 'attack') return `${C.cleared} pour${C.cleared === 1 ? '' : 's'} counted`;
    if (C.mode === 'challenge') return `${(C.errors[0] || 0).toFixed(1)} ml off the target`;
    return `${mean(C.errors).toFixed(1)} ml mean error`;
  },
  breakdown(g) {
    const C = g.custom, e = C.errors;
    if (!e.length) return [];
    if (C.mode === 'survival' || C.mode === 'attack') {
      return [
        { name: C.mode === 'survival' ? 'Pours survived' : 'Pours counted',
          value: C.cleared, frac: Math.min(1, C.cleared / 14) },
        { name: 'Mean error', value: `${mean(e).toFixed(1)} ml`, frac: Math.max(0, 1 - mean(e) / 24) },
        { name: 'Closest', value: `${Math.min(...e).toFixed(1)} ml`,
          frac: Math.max(0, 1 - Math.min(...e) / 24) }
      ];
    }
    const under5 = e.filter(x => x < 5).length;
    return [
      { name: 'Closest pour', value: `${Math.min(...e).toFixed(1)} ml`,
        frac: Math.max(0, 1 - Math.min(...e) / 24) },
      { name: 'Within 5 ml', value: `${under5}/${e.length}`, frac: under5 / e.length },
      { name: 'Worst pour', value: `${Math.max(...e).toFixed(1)} ml`,
        frac: Math.max(0, 1 - Math.max(...e) / 60) }
    ];
  },

  /** Stars for a challenge, saved once the run is scored. */
  finishChallenge(g) {
    const C = g.custom;
    if (C.mode !== 'challenge' || !C.errors.length) return null;
    const err = C.errors[0];
    const stars = starsFor(err, C.targets);
    const res = Store.recordChallenge(C.challenge.id, err, stars);
    return { ...res, stars, error: err, targets: C.targets, challenge: C.challenge,
             offBy: C.offBy };
  },

  /** Rewarded: the flow behind every pour, and how late the release was. */
  rewardDetail(g) {
    const C = g.custom;
    const rows = C.pours.slice(0, C.errors.length).map((p, i) => {
      const e = C.errors[i];
      return `<div class="bar-t"><span>${p.target} ml · ${p.vessel.kind} · ${
               p.flow.base.toFixed(0)} ml/s</span><span>${e.toFixed(1)} ml off</span></div>`;
    }).join('');
    return `<div class="card-h">Every pour</div>
            <div style="margin-top:10px">${rows}</div>
            <p class="hint-line" style="margin-top:12px">The stream keeps running for
            up to ${Math.round(Math.max(...C.pours.map(p => p.flow.tail)))} ms after you
            let go, and a faster flow means a bigger tail. Releasing on the number is
            always too late.</p>`;
  },

  /** A glass filling and emptying, in the shape of a real vessel. */
  homeArt(c, w, h, t) {
    const v = makeVessel('taper', 300);
    const bw = Math.min(w * 0.3, 96), bh = h * 0.68;
    const box = { x: w / 2 - bw / 2, y: h - bh - 10, w: bw, h: bh };
    const cycle = (t / 3400) % 1;
    const vol = 300 * (cycle < 0.72 ? cycle / 0.72 : Math.max(0, 1 - (cycle - 0.72) / 0.28));
    const level = v.levelFor(vol);
    const sy = box.y + box.h - level * box.h;

    if (cycle < 0.72) {
      const grd = c.createLinearGradient(0, box.y - 44, 0, box.y + 6);
      grd.addColorStop(0, 'rgba(155,108,255,.95)'); grd.addColorStop(1, 'rgba(95,227,192,.95)');
      c.fillStyle = grd;
      c.beginPath();
      c.moveTo(w / 2 - 4, box.y - 44); c.lineTo(w / 2 + 4, box.y - 44);
      c.lineTo(w / 2 + 2, box.y + 6); c.lineTo(w / 2 - 2, box.y + 6);
      c.closePath(); c.fill();
    }
    c.save();
    glassPath(c, v, box);
    c.clip();
    const grd = c.createLinearGradient(0, sy, 0, box.y + box.h);
    grd.addColorStop(0, 'rgba(155,108,255,.95)'); grd.addColorStop(1, 'rgba(95,227,192,.8)');
    c.fillStyle = grd;
    c.fillRect(box.x - 4, sy, box.w + 8, box.h);
    if (level > 0.01) {
      c.fillStyle = 'rgba(255,255,255,.45)';
      c.beginPath();
      c.ellipse(w / 2, sy + Math.sin(t / 110) * 1.6, v.radius(level) * box.w / 2, 3.4, 0, 0, 7);
      c.fill();
    }
    c.restore();
    glassPath(c, v, box);
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.4; c.stroke();
  }
};
