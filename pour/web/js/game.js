const mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
// Pour — hold to pour, release to stop, hit the target volume.
// The flow ramps and surges, and a tail keeps dripping after release: a player
// who releases exactly on the number overshoots. That tail is the skill.

const ACC = '#5FE3C0', RED = '#FF6B6B';
const POURS = 8;

function makePour(rng, i) {
  const d = i / (POURS - 1);
  return {
    target: Math.round((70 + rng() * 210) / 5) * 5,
    base: 18 + rng() * 26,
    tau: 260 - 140 * d + rng() * 120,
    amp: 0.10 + 0.25 * d * rng(),
    period: 600 + rng() * 1200,
    phase: rng() * 7,
    tail: 90 + rng() * 70
  };
}

const rateAt = (p, t) =>
  p.base * (1 - Math.exp(-t / p.tau)) * (1 + p.amp * Math.sin(2 * Math.PI * t / p.period + p.phase));

export const GAME = {
  id: 'pour', name: 'Pour',

  modes: [
    { id: 'classic', name: 'Classic',
      tagline: 'Fill to the amount asked for. The flow is never the same twice.' },
    { id: 'blind', name: 'Blind',
      tagline: 'The glass is covered. Only the stream and the sound tell you how full it is.',
      curve: { floor: 34, ceil: 0 } }
  ],

  missions: [
    { id: 'pour-exact', text: 'Land a pour within 1 ml of the target',
      test: (run, g) => Math.min(...g.custom.errors) < 1 },
    { id: 'pour-steady', text: 'Finish Classic with a mean error under 8 ml',
      test: (run, g) => g.mode === 'classic' && run.metric < 8 },
    { id: 'pour-blind', text: 'Finish Blind with a mean error under 18 ml',
      test: (run, g) => g.mode === 'blind' && run.metric < 18 },
    { id: 'pour-four', text: 'Get four pours within 5 ml in one run',
      test: (run, g) => g.custom.errors.filter(e => e < 5).length >= 4 }
  ],

  rules: 'Fill to exactly the amount asked for. The glass has no markings and the flow is never the same twice.',
  hint: 'Hold to pour, release to stop',
  metricLabelShort: 'mean error',
  curve: { floor: 24, ceil: 0 },             // inverted: fewer millilitres of error is better
  useAccuracy: false,
  countdown: false,

  init(g) {
    g.custom.i = 0;
    g.custom.errors = [];
    g.custom.pours = Array.from({ length: POURS }, (_, i) => makePour(g.rng, i));
    g.custom.poured = 0;
    g.custom.state = 'ready';                // ready | pouring | tail | shown
  },

  down(g) {
    const C = g.custom;
    if (C.state !== 'ready') return;
    C.state = 'pouring';
    C.holdStart = g.now;
    C.poured = 0;
    g.snd.startPour();
  },
  up(g) {
    const C = g.custom;
    if (C.state !== 'pouring') return;
    C.state = 'tail';
    C.tailStart = g.now;
    C.rateAtRelease = rateAt(C.pours[C.i], g.now - C.holdStart);
    g.snd.stopPour();
    g.snd.drip(3);
  },

  update(g, dt) {
    const C = g.custom;
    const p = C.pours[C.i];
    if (!p) return;
    if (C.state === 'pouring') {
      const rate = rateAt(p, g.now - C.holdStart);
      C.poured += rate * dt / 1000;
      g.snd.updatePour(Math.min(1, C.poured / 340), rate);
      if (g.now - (C.lastDrop || 0) > 55) {
        C.lastDrop = g.now;
        const gw = Math.min(g.w * 0.46, 190), gh = Math.min(g.h * 0.46, 290);
        const gy = g.h - gh - 60;
        const lh = gh * Math.min(1, C.poured / 340);
        g.fx.spray(g.w / 2, gy + gh - lh, 0, -1, 2, ACC);
      }
      if (C.poured > p.target * 3) { C.state = 'tail'; C.tailStart = g.now; C.rateAtRelease = 0; }
    } else if (C.state === 'tail') {
      const k = (g.now - C.tailStart) / p.tail;
      if (k >= 1) {
        const err = Math.abs(C.poured - p.target);
        C.errors.push(err);
        C.lastErr = C.poured - p.target;
        C.state = 'shown';
        C.shownAt = g.now;
        g.snd.good(err < 4 ? 8 : 0);
        g.buzz(err < 4 ? [8, 30, 8] : 12);
        const gw = Math.min(g.w * 0.46, 190), gh = Math.min(g.h * 0.46, 290);
        const gy = g.h - gh - 60;
        if (err < 4) {
          g.fx.burst(g.w / 2, gy + gh / 2, 22, ACC, 0.3);
          g.fx.float(g.w / 2, gy - 10, 'PERFECT', ACC);
        } else if (err > 18) {
          g.fx.shake(6, 200);
        }
      } else {
        C.poured += C.rateAtRelease * Math.max(0, 1 - k) * dt / 1000;
      }
    } else if (C.state === 'shown' && g.now - C.shownAt > 1000) {
      C.i++; C.poured = 0; C.state = 'ready';
    }
  },

  draw(g, c) {
    const C = g.custom;
    const p = C.pours[Math.min(C.i, POURS - 1)];
    if (!p) return;
    const gw = Math.min(g.w * 0.46, 190), gh = Math.min(g.h * 0.46, 290);
    const gx = (g.w - gw) / 2, gy = g.h - gh - 60;
    const maxV = 340;
    const fill = Math.min(1, C.poured / maxV);

    c.fillStyle = '#fff'; c.font = '800 54px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(`${p.target}`, g.w / 2, gy - 72);
    c.fillStyle = '#8A8F98'; c.font = '700 13px Inter, sans-serif';
    c.fillText('MILLILITRES', g.w / 2, gy - 48);

    // liquid
    const lh = gh * fill;
    const blind = g.mode === 'blind' && C.state !== 'shown';
    c.save();
    c.beginPath();
    c.roundRect(gx, gy, gw, gh, [10, 10, 22, 22]);
    c.clip();
    if (!blind) {
      c.fillStyle = 'rgba(95,227,192,.9)';
      c.fillRect(gx, gy + gh - lh, gw, lh);
    }
    if (lh > 2 && !blind) {
      // A surface that settles rather than snapping to its new level.
      const wob = (C.state === 'pouring' ? Math.sin(g.now / 90) * 2.2 : 0);
      c.fillStyle = 'rgba(255,255,255,.4)';
      c.beginPath();
      c.ellipse(gx + gw / 2, gy + gh - lh + wob, gw / 2, 5, 0, 0, 7);
      c.fill();
      const grd = c.createLinearGradient(gx, 0, gx + gw, 0);
      grd.addColorStop(0, 'rgba(255,255,255,.18)');
      grd.addColorStop(0.18, 'rgba(255,255,255,0)');
      grd.addColorStop(0.82, 'rgba(0,0,0,.14)');
      c.fillStyle = grd;
      c.fillRect(gx, gy + gh - lh, gw, lh);
    }
    c.restore();

    c.strokeStyle = '#274034'; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(gx, gy, gw, gh, [10, 10, 22, 22]); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(gx + 12, gy + 16); c.lineTo(gx + 12, gy + gh - 28);
    c.stroke();

    if (blind) {
      // A cover over the glass: the stream and the sound are all you get.
      c.fillStyle = '#0D1A15';
      c.beginPath(); c.roundRect(gx - 6, gy + 8, gw + 12, gh - 4, 14); c.fill();
      c.strokeStyle = '#274034'; c.lineWidth = 2; c.stroke();

      // a band of slats, so the cover reads as a lid rather than a hole
      c.strokeStyle = 'rgba(95,227,192,.09)'; c.lineWidth = 1;
      for (let y = gy + 26; y < gy + gh - 16; y += 14) {
        c.beginPath(); c.moveTo(gx + 2, y); c.lineTo(gx + gw - 2, y); c.stroke();
      }
      c.fillStyle = '#4A6B60';
      c.font = '800 10px Inter, sans-serif';
      c.textAlign = 'center';
      c.letterSpacing = '2px';
      c.fillText('COVERED', gx + gw / 2, gy + gh / 2 + 3);
      c.letterSpacing = '0px';
    }

    if (C.state === 'pouring' || C.state === 'tail') {
      const t = C.state === 'pouring' ? g.now - C.holdStart : 1e9;
      const r = C.state === 'pouring' ? rateAt(p, t) : C.rateAtRelease * 0.4;
      const wdt = Math.max(2, Math.min(11, r / 4));
      // The stream narrows as it falls, the way a real one does.
      c.fillStyle = 'rgba(95,227,192,.9)';
      c.beginPath();
      c.moveTo(g.w / 2 - wdt / 2, gy - 38);
      c.lineTo(g.w / 2 + wdt / 2, gy - 38);
      c.lineTo(g.w / 2 + wdt * 0.32, gy + 6);
      c.lineTo(g.w / 2 - wdt * 0.32, gy + 6);
      c.closePath(); c.fill();
    }

    if (C.state === 'shown') {
      const e = C.lastErr;
      c.fillStyle = Math.abs(e) < 4 ? ACC : (Math.abs(e) < 12 ? '#fff' : RED);
      c.font = '800 30px Inter, sans-serif';
      c.fillText(`${e > 0 ? '+' : ''}${e.toFixed(1)} ml`, g.w / 2, gy + gh + 42);
    } else if (C.state === 'ready') {
      c.fillStyle = '#8A8F98'; c.font = '600 13px Inter, sans-serif';
      c.fillText('Hold anywhere to pour', g.w / 2, gy + gh + 40);
    }
  },

  hud(g) {
    const C = g.custom;
    return [
      { v: `${Math.min(C.i + 1, POURS)}/${POURS}`, k: 'POUR' },
      { v: C.lastErr != null ? `${C.lastErr > 0 ? '+' : ''}${C.lastErr.toFixed(0)}` : '—', k: 'LAST ML' },
      { v: C.errors.length ? mean(C.errors).toFixed(1) : '—', k: 'MEAN ERR' }
    ];
  },
  progress(g) { return g.custom.errors.length / POURS; },
  done(g) { return g.custom.errors.length >= POURS && g.custom.state === 'ready'; },
  metric(g) { return mean(g.custom.errors); },
  metricLabel(g) { return `${mean(g.custom.errors).toFixed(1)} ml mean error`; },
  breakdown(g) {
    const e = g.custom.errors;
    const best = Math.min(...e);
    const under5 = e.filter(x => x < 5).length;
    const over = e.length ? e.filter((x, i) => true).length : 0;
    return [
      { name: 'Closest pour', value: `${best.toFixed(1)} ml`, frac: Math.max(0, 1 - best / 24) },
      { name: 'Within 5 ml', value: `${under5}/${POURS}`, frac: under5 / POURS },
      { name: 'Worst pour', value: `${Math.max(...e).toFixed(1)} ml`,
        frac: Math.max(0, 1 - Math.max(...e) / 60) }
    ];
  },

  /** Rewarded: the flow behind each pour, and whether you were over or under. */
  rewardDetail(g) {
    const C = g.custom;
    const rows = C.pours.slice(0, C.errors.length).map((p, i) => {
      const e = C.errors[i];
      return `<div class="bar-t"><span>${p.target} ml · flow ${p.base.toFixed(0)} ml/s</span>
              <span>${e.toFixed(1)} ml off</span></div>`;
    }).join('');
    const over = C.errors.length ? 'tail' : '';
    return `<div class="label">FLOW CURVE PER POUR</div>
            <div style="margin-top:12px">${rows}</div>
            <p class="small muted" style="margin-top:12px">A faster base flow needs an
            earlier release: the ${over} keeps running for up to 160 ms after you let go.</p>`;
  },

  /** A glass filling and emptying. */
  homeArt(c, w, h, t) {
    const gw = 54, gh = h * 0.62;
    const gx = w / 2 - gw / 2, gy = h - gh - 14;
    const cycle = (t / 3200) % 1;
    const fill = cycle < 0.7 ? cycle / 0.7 : 1 - (cycle - 0.7) / 0.3;
    const lh = gh * Math.max(0, Math.min(1, fill));

    if (cycle < 0.7) {
      c.fillStyle = 'rgba(95,227,192,.85)';
      c.beginPath();
      c.moveTo(w / 2 - 4, gy - 44); c.lineTo(w / 2 + 4, gy - 44);
      c.lineTo(w / 2 + 2, gy + 2); c.lineTo(w / 2 - 2, gy + 2);
      c.closePath(); c.fill();
    }
    c.save();
    c.beginPath(); c.roundRect(gx, gy, gw, gh, [5, 5, 12, 12]); c.clip();
    c.fillStyle = 'rgba(95,227,192,.9)';
    c.fillRect(gx, gy + gh - lh, gw, lh);
    if (lh > 2) {
      c.fillStyle = 'rgba(255,255,255,.4)';
      c.beginPath();
      c.ellipse(gx + gw / 2, gy + gh - lh + Math.sin(t / 110) * 1.8, gw / 2, 3.4, 0, 0, 7);
      c.fill();
    }
    c.restore();
    c.strokeStyle = '#274034'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(gx, gy, gw, gh, [5, 5, 12, 12]); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(gx + 8, gy + 10); c.lineTo(gx + 8, gy + gh - 18); c.stroke();
  },
};
