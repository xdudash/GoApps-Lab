// Spiral — sound. The bounce is a soft marimba note that climbs while you keep
// falling; a ring breaking is glassy and bright; a hazard is a dull crack.
let ctx = null, master = null, enabled = true, verb = null;
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch (e) { return null; }
  master = ctx.createGain(); master.gain.value = 0.45;
  const comp = ctx.createDynamicsCompressor();
  // a short feedback echo gives the tower a sense of height
  verb = ctx.createDelay(0.5); verb.delayTime.value = 0.13;
  const fb = ctx.createGain(); fb.gain.value = 0.22;
  const wet = ctx.createGain(); wet.gain.value = 0.25;
  verb.connect(fb).connect(verb); verb.connect(wet).connect(comp);
  master.connect(comp).connect(ctx.destination);
  master.connect(verb);
  return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setEnabled(v) { enabled = v; }
function env(g, t, a, d, p) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, type, a, d, p, at = 0, glide = null) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  env(g, t, a, d, p); o.connect(g).connect(master); o.start(t); o.stop(t + a + d + 0.05);
}
let nb = null;
function noise(filt, freq, q, a, d, p, at = 0) {
  const c = enabled && ensure(); if (!c) return;
  if (!nb) { nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const ch = nb.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
  const t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  s.buffer = nb; f.type = filt; f.frequency.value = freq; f.Q.value = q; env(g, t, a, d, p);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
}
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
export function bounce() { tone(196, 'sine', 0.002, 0.16, 0.22, 0, 150); noise('lowpass', 600, 0.7, 0.001, 0.05, 0.12); }
/** k: how many rings in a row this fall */
export function pass(k) {
  const f = 392 * Math.pow(2, PENTA[Math.min(PENTA.length - 1, k - 1)] / 12);
  tone(f, 'triangle', 0.003, 0.2, 0.16); tone(f * 2, 'sine', 0.002, 0.1, 0.05);
}
export function fire() { tone(523, 'sawtooth', 0.01, 0.25, 0.07, 0, 1046); noise('bandpass', 2200, 0.6, 0.01, 0.25, 0.08); }
export function smash() {
  noise('highpass', 2600, 0.5, 0.001, 0.32, 0.3);
  [1568, 2093, 2637].forEach((f, i) => tone(f, 'sine', 0.001, 0.3, 0.09, i * 0.03));
  tone(110, 'sine', 0.002, 0.25, 0.3, 0, 55);
}
export function crack() { noise('lowpass', 900, 0.6, 0.002, 0.4, 0.45); tone(150, 'square', 0.004, 0.4, 0.12, 0, 50); }
export function clear() { [523, 659, 784, 988, 1175, 1568].forEach((f, i) => { tone(f, 'triangle', 0.005, 0.42, 0.15, i * 0.07); }); }
export function tap() { tone(660, 'sine', 0.002, 0.05, 0.08, 0, 880); }
export function coin() { tone(1318, 'triangle', 0.002, 0.08, 0.1); tone(1760, 'triangle', 0.002, 0.12, 0.09, 0.05); }
export function warn() { tone(300, 'square', 0.002, 0.08, 0.07); }
