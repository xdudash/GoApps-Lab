// Flags — sound design.
// A speed quiz lives on a tight, dry click and an instant verdict. Anything
// with a tail makes the next question feel delayed, and the clock is the game.
let ctx = null, master = null, enabled = true;
let streakStep = 0;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setEnabled(v) { enabled = v; }

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq, type, a, d, peak, at = 0) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  env(g, t, a, d, peak);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + a + d + 0.05);
}

/** A correct answer, pitched up through a streak so speed is audible. */
export function correct(streak = 0) {
  streakStep = Math.min(streak, 12);
  const f = 620 * Math.pow(2, streakStep / 19);
  tone(f, 'triangle', 0.002, 0.07, 0.34);
  tone(f * 2, 'sine', 0.002, 0.04, 0.1, 0.012);
}

export function wrong() {
  streakStep = 0;
  tone(220, 'square', 0.003, 0.1, 0.22);
  tone(165, 'square', 0.003, 0.14, 0.2, 0.06);
}

export function reveal() { tone(440, 'sine', 0.004, 0.18, 0.12); }

export function good(step = 0) { correct(step); }
export function bad() { wrong(); }
export function warn() { tone(290, 'square', 0.003, 0.1, 0.2); }
export function tick(last = false) { tone(last ? 880 : 540, 'sine', 0.003, last ? 0.18 : 0.07, 0.28); }
export function finish(best) {
  const notes = best ? [523, 659, 784, 1046] : [494, 587, 740];
  notes.forEach((f, i) => tone(f, 'triangle', 0.005, 0.3, 0.2, i * 0.09));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
