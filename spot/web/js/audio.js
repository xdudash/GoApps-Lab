// Spot — sound design.
// A penalty has a fixed soundtrack: the strike, then either the net or the
// glove, then the crowd. Keeping those three separate is what makes the result
// readable in the half-second before the word appears on screen.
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

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function noiseBuf(ms, decay = 1) {
  const c = ensure();
  const n = Math.floor(c.sampleRate * ms / 1000);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  return b;
}

function tone(freq, type, a, d, peak, at = 0, glideTo = null) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + a + d);
  env(g, t, a, d, peak);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + a + d + 0.06);
}

/** Boot on ball: a low thud with a leather snap over it. */
export function strike(power = 0.7) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  tone(120 - power * 34, 'sine', 0.002, 0.14, 0.34 + power * 0.1, 0, 54);
  const src = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter();
  src.buffer = noiseBuf(70, 3);
  hp.type = 'highpass'; hp.frequency.value = 1400;
  env(g, t, 0.001, 0.05, 0.2 + power * 0.14);
  src.connect(hp).connect(g).connect(master);
  src.start(t);
}

/** The net: a soft, slightly rattling swell. */
export function net() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noiseBuf(320, 1.1);
  bp.type = 'bandpass'; bp.frequency.value = 820; bp.Q.value = 0.8;
  env(g, t, 0.01, 0.3, 0.16);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
}

/** The glove: a flat slap, clearly not the net. */
export function glove() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noiseBuf(110, 3.4);
  bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 1.1;
  env(g, t, 0.001, 0.09, 0.3);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
  tone(190, 'sine', 0.002, 0.1, 0.18);
}

/** A short crowd swell; up for your goal, down for one against you. */
export function crowd(up = true) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noiseBuf(900, 0.6);
  bp.type = 'bandpass'; bp.Q.value = 0.5;
  bp.frequency.setValueAtTime(up ? 420 : 700, t);
  bp.frequency.exponentialRampToValueAtTime(up ? 1100 : 300, t + 0.7);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(up ? 0.2 : 0.12, t + (up ? 0.22 : 0.08));
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
}

export function whistle() { tone(1900, 'square', 0.01, 0.3, 0.1, 0, 2300); }

export function good(step = 0) { net(); crowd(true); }
export function bad() { glove(); crowd(false); }
export function warn() { tone(260, 'square', 0.003, 0.11, 0.2); }
export function tick(last = false) { tone(last ? 820 : 500, 'sine', 0.003, last ? 0.2 : 0.08, 0.26); }
export function finish(best) {
  whistle();
  const notes = best ? [392, 494, 587, 784] : [349, 440, 523];
  notes.forEach((f, i) => tone(f, 'triangle', 0.008, 0.36, 0.2, 0.25 + i * 0.1));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
