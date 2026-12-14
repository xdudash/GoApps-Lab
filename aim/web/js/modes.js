// The five training modes. Each one measures a different component of aim.
import { median, stdev } from './score.js';

const pct = v => Math.round(v * 100);

function commonBreakdown(e, extra = []) {
  const react = median(e.reactions);
  const sd = stdev(e.reactions);
  return [
    { name: 'Reaction',    value: react ? `${react} ms` : '—',
      frac: react ? Math.max(0, Math.min(1, (900 - react) / 620)) : 0 },
    ...extra,
    { name: 'Accuracy',    value: `${pct(e.accuracy)}%`, frac: e.accuracy },
    { name: 'Consistency', value: sd ? `±${sd} ms` : '—',
      frac: sd ? Math.max(0, Math.min(1, (120 - sd) / 100)) : 0 }
  ];
}

/* ------------------------------------------------------------------ GRIDSHOT */
export const gridshot = {
  id: 'gridshot', name: 'GRIDSHOT', component: 'Speed',
  tagline: 'Speed · 60s', lengthLabel: '60 s',
  rules: 'Three targets at once. Hit them as fast as you can.', hint: 'Tap the lime targets',
  hitKey: 'HITS', duration: 60000, concurrent: 3,

  init(e) { for (let i = 0; i < this.concurrent; i++) e.spawn(); },

  onDown(e, p) {
    const t = e.topAt(p.x, p.y);
    if (t) { e.registerHit(t, p.at); e.spawn(); }
    else e.registerMiss(p.x, p.y);
  },

  update(e) {
    while (e.targets.length < this.concurrent) e.spawn();
  },

  progress(e) { return e.elapsed / this.duration; },
  done(e) { return e.elapsed >= this.duration; },
  metric(e) { return e.hits / (this.duration / 1000); },
  metricLabel(e) { return `${this.metric(e).toFixed(2)} targets/s`; },
  breakdown(e) { return commonBreakdown(e); }
};

/* --------------------------------------------------------------------- FLICK */
export const flick = {
  id: 'flick', name: 'FLICK', component: 'Travel',
  tagline: 'Travel · 30 targets', lengthLabel: '30 targets',
  rules: 'One target at a time. Get to it and hit it.', hint: 'One target at a time',
  hitKey: 'TARGET', count: 30,

  init(e) { e.custom.next = e.now + 350; e.custom.done = 0; },

  onDown(e, p) {
    const t = e.topAt(p.x, p.y);
    if (t) {
      e.registerHit(t, p.at);
      e.custom.done++;
      e.custom.next = e.now + 200 + e.rng() * 400;
    } else e.registerMiss(p.x, p.y);
  },

  update(e) {
    if (!e.targets.length && e.now >= e.custom.next && e.custom.done < this.count) {
      e.spawn({ r: e.radius(23) });
    }
  },

  progress(e) { return e.custom.done / this.count; },
  done(e) { return e.custom.done >= this.count; },
  metric(e) { return median(e.reactions); },
  metricLabel(e) { return `${this.metric(e)} ms median`; },
  breakdown(e) {
    const d = e.distances.length
      ? Math.round(e.distances.reduce((a, b) => a + b, 0) / e.distances.length) : 0;
    const react = median(e.reactions) || 1;
    const speed = d ? d / react * 1000 : 0;          // px per second of travel
    return commonBreakdown(e, [{
      name: 'Travel speed', value: d ? `${Math.round(speed)} px/s` : '—',
      frac: Math.max(0, Math.min(1, speed / 900))
    }]);
  }
};

/* --------------------------------------------------------------------- TRACK */
export const track = {
  id: 'track', name: 'TRACK', component: 'Stability',
  tagline: 'Stability · 45s', lengthLabel: '45 s',
  rules: 'Hold your finger on the moving target.', hint: 'Hold on the target',
  hitKey: 'ON TARGET', duration: 45000,

  init(e) {
    const t = e.spawn({ x: e.w / 2, y: e.h / 2, r: e.radius(32) });
    e.custom.t = t;
    e.custom.ph = [e.rng() * 7, e.rng() * 7, e.rng() * 7, e.rng() * 7];
    e.custom.onMs = 0;
    e.custom.lastOn = false;
    e.custom.streak = 0;
  },

  onDown(e) { /* holding, not tapping */ },

  update(e, dt) {
    const t = e.custom.t;
    if (!t) return;
    // Two summed sines per axis: smooth, bounded, fully determined by the seed.
    const s = e.elapsed / 1000;
    const ramp = 1 + e.elapsed / this.duration * 0.6;          // speeds up over the run
    const ax = (e.w / 2 - t.r - 14), ay = (e.h / 2 - t.r - 14);
    const [p0, p1, p2, p3] = e.custom.ph;
    t.x = e.w / 2 + ax * 0.62 * Math.sin(s * 0.75 * ramp + p0)
                  + ax * 0.33 * Math.sin(s * 1.63 * ramp + p1);
    t.y = e.h / 2 + ay * 0.60 * Math.sin(s * 0.91 * ramp + p2)
                  + ay * 0.32 * Math.sin(s * 1.37 * ramp + p3);

    const on = e.pointer.down &&
      Math.hypot(e.pointer.x - t.x, e.pointer.y - t.y) <= t.r;
    t.active = on;
    if (on) {
      e.custom.onMs += dt;
      e.custom.streak += dt;
      if (!e.custom.lastOn) e.combo++;
      if (e.custom.streak > 800) { e.custom.streak = 0; e.combo++; e.maxCombo = Math.max(e.maxCombo, e.combo); }
    } else {
      if (e.custom.lastOn) e.combo = 0;
      e.custom.streak = 0;
    }
    e.custom.lastOn = on;
    e.maxCombo = Math.max(e.maxCombo, e.combo);
  },

  progress(e) { return e.elapsed / this.duration; },
  done(e) { return e.elapsed >= this.duration; },
  metric(e) { return e.custom.onMs / this.duration * 100; },
  metricLabel(e) { return `${this.metric(e).toFixed(1)}% on target`; },
  liveValue(e) { return `${Math.round(e.custom.onMs / Math.max(1, e.elapsed) * 100)}%`; },
  accuracyOf(e) { return e.custom.onMs / Math.max(1, e.elapsed); },
  breakdown(e) {
    const on = this.metric(e) / 100;
    return [
      { name: 'Time on target', value: `${(on * 100).toFixed(1)}%`, frac: on },
      { name: 'Longest hold', value: `${(e.maxCombo * 0.8).toFixed(1)} s`,
        frac: Math.min(1, e.maxCombo * 0.8 / 20) },
      { name: 'Drift recoveries', value: String(Math.max(0, e.maxCombo)),
        frac: Math.min(1, e.maxCombo / 30) }
    ];
  }
};

/* -------------------------------------------------------------------- SWITCH */
export const switchMode = {
  id: 'switch', name: 'SWITCH', component: 'Switching',
  tagline: 'Switching · 60s', lengthLabel: '60 s',
  rules: 'Two targets. Only the bright one counts — alternate between them.', hint: 'Only the bright one counts',
  hitKey: 'SWITCHES', duration: 60000,

  init(e) {
    const a = e.spawn({ r: e.radius(25) });
    const b = e.spawn({ r: e.radius(25) });
    e.custom.pair = [a, b];
    e.custom.active = 0;
    b.active = false;
  },

  onDown(e, p) {
    const t = e.topAt(p.x, p.y);
    if (!t) { e.registerMiss(p.x, p.y); return; }
    const pair = e.custom.pair;
    const idx = pair.indexOf(t);
    if (idx !== e.custom.active) { e.registerMiss(p.x, p.y); return; }

    e.registerHit(t, p.at);
    const other = pair[1 - idx];
    const fresh = e.spawn({ r: e.radius(25) });
    fresh.active = false;
    pair[idx] = fresh;
    e.custom.active = 1 - idx;
    other.active = true;
    fresh.born = e.now;
    // the newly activated target starts its clock now: that is the switch
    other.born = e.now;
  },

  update(e) {
    const pair = e.custom.pair;
    pair.forEach((t, i) => { if (t) t.active = (i === e.custom.active); });
  },

  progress(e) { return e.elapsed / this.duration; },
  done(e) { return e.elapsed >= this.duration; },
  metric(e) { return e.hits / (this.duration / 1000); },
  metricLabel(e) { return `${this.metric(e).toFixed(2)} switches/s`; },
  breakdown(e) { return commonBreakdown(e); }
};

/* -------------------------------------------------------------------- FILTER */
export const filter = {
  id: 'filter', name: 'FILTER', component: 'Discrimination',
  tagline: 'Discrimination · 60s', lengthLabel: '60 s',
  rules: 'Hit lime. Never hit red.', hint: 'Lime yes, red no',
  hitKey: 'HITS', duration: 60000, concurrent: 3,

  init(e) { e.custom.expired = 0; for (let i = 0; i < this.concurrent; i++) this._spawn(e); },

  _spawn(e) {
    const bad = e.rng() < 0.38;
    e.spawn({ r: e.radius(25), kind: bad ? 'bad' : 'good', life: bad ? 1500 : 2000 });
  },

  onDown(e, p) {
    const t = e.topAt(p.x, p.y);
    if (!t) { e.registerMiss(p.x, p.y); return; }
    if (t.kind === 'bad') { e.registerPenalty(t); this._spawn(e); return; }
    e.registerHit(t, p.at);
    this._spawn(e);
  },

  update(e) {
    for (let i = e.targets.length - 1; i >= 0; i--) {
      const t = e.targets[i];
      if (t.life && e.now - t.born > t.life) {
        if (t.kind === 'good') { e.custom.expired++; e.combo = 0; e.shots++; e.misses++; }
        e.remove(t);
        this._spawn(e);
      }
    }
    while (e.targets.length < this.concurrent) this._spawn(e);
  },

  progress(e) { return e.elapsed / this.duration; },
  done(e) { return e.elapsed >= this.duration; },
  metric(e) {
    const base = median(e.reactions) || 900;
    const errors = e.penalties / Math.max(1, e.hits + e.penalties);
    return base * (1 + errors * 2);            // penalties push the metric up (worse)
  },
  metricLabel(e) { return `${Math.round(this.metric(e))} ms adjusted`; },
  breakdown(e) {
    const errors = e.penalties;
    return commonBreakdown(e, [{
      name: 'Wrong targets', value: String(errors),
      frac: Math.max(0, 1 - errors / 8)
    }]);
  }
};

export const MODES = [gridshot, flick, track, switchMode, filter];
export const byId = id => MODES.find(m => m.id === id);
