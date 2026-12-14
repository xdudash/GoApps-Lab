// Flags — synthesised feedback. No assets, no loading, no first-hit latency.
let ctx = null, master = null, enabled = true;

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

function env(gain, t, attack, decay, peak) {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(freq, type, attack, decay, peak, at = 0) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  env(g, t, attack, decay, peak);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + attack + decay + 0.05);
  return { o, g, t };
}

export function good(step = 0) { tone(600 * Math.pow(2, Math.min(step, 16) / 24), 'triangle', 0.003, 0.08, 0.45); }
export function bad() { tone(170, 'sine', 0.004, 0.12, 0.3); }
export function warn() { tone(300, 'square', 0.003, 0.09, 0.22); tone(210, 'square', 0.003, 0.09, 0.2, 0.07); }
export function tick(last = false) { tone(last ? 860 : 520, 'sine', 0.003, last ? 0.2 : 0.08, 0.3); }
export function finish(best) {
  const notes = best ? [523, 659, 784, 1046] : [466, 587, 698];
  notes.forEach((f, i) => tone(f, 'triangle', 0.006, 0.28, 0.26, i * 0.09));
}

// Names the game code uses.
export const hit = good;
export const miss = bad;
export const penalty = warn;
