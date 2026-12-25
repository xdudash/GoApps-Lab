// Claim — sound. Every event on the island has its own voice: a soft tock for
// a turn, a rising pluck for a claim that grows with the size of the grab, a
// crunch for a cut trail, a falling sigh when you are cut down.
let ctx = null, master = null, enabled = true;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch (e) { return null; }
  master = ctx.createGain();
  master.gain.value = 0.42;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setEnabled(v) { enabled = v; }

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(f, type, a, d, peak, at = 0, glide = null) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  env(g, t, a, d, peak);
  o.connect(g).connect(master); o.start(t); o.stop(t + a + d + 0.05);
}
let nb = null;
function noise(ms, filt, freq, q, a, d, peak, at = 0) {
  const c = enabled && ensure(); if (!c) return;
  if (!nb) {
    nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const ch = nb.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + at;
  const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  src.buffer = nb; f.type = filt; f.frequency.value = freq; f.Q.value = q;
  env(g, t, a, d, peak);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.5); src.stop(t + ms / 1000);
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export function turn() { tone(520, 'sine', 0.002, 0.05, 0.09, 0, 430); }
export function leave() { tone(300, 'triangle', 0.004, 0.08, 0.07, 0, 360); }
/** size: fraction of the island gained by this claim. */
export function claim(size) {
  const steps = Math.min(6, 2 + Math.round(size * 90));
  for (let i = 0; i < steps; i++) {
    const f = 330 * Math.pow(2, SCALE[i] / 12);
    tone(f, 'triangle', 0.004, 0.22, 0.17, i * 0.045);
    tone(f * 2, 'sine', 0.002, 0.12, 0.05, i * 0.045);
  }
  noise(160, 'bandpass', 2400, 0.8, 0.005, 0.14, 0.05);
}
export function gem() { tone(1568, 'sine', 0.002, 0.12, 0.12); tone(2093, 'sine', 0.002, 0.16, 0.1, 0.06); }
export function cut() {
  noise(260, 'lowpass', 1400, 0.7, 0.002, 0.22, 0.4);
  tone(180, 'square', 0.002, 0.16, 0.1, 0, 70);
}
export function death() {
  noise(500, 'lowpass', 900, 0.5, 0.004, 0.45, 0.34);
  tone(440, 'sawtooth', 0.01, 0.6, 0.12, 0.02, 110);
}
export function warn() { tone(880, 'square', 0.002, 0.06, 0.05); }
export function tick() { tone(1200, 'sine', 0.002, 0.04, 0.07); }
export function tap() { tone(700, 'sine', 0.002, 0.05, 0.08, 0, 900); }
export function coin() { tone(1318, 'triangle', 0.002, 0.08, 0.1); tone(1760, 'triangle', 0.002, 0.12, 0.09, 0.05); }
export function win() {
  [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, 'triangle', 0.006, 0.4, 0.17, i * 0.09); tone(f / 2, 'sine', 0.01, 0.4, 0.08, i * 0.09); });
}
export function lose() { [392, 330, 262].forEach((f, i) => tone(f, 'triangle', 0.01, 0.38, 0.14, i * 0.13)); }
