// Glaze — sound. Ceramic, not arcade: a soft glassy swish while the bead
// slides, a clay "tok" when it meets a wall, a bell-like rise as tiles glaze,
// and a small chime run when a board is fired.
let ctx = null, master = null, enabled = true, verb = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  // a short feedback delay gives the chimes a room without a reverb file
  verb = ctx.createDelay(0.3); verb.delayTime.value = 0.11;
  const fb = ctx.createGain(); fb.gain.value = 0.28;
  const wet = ctx.createGain(); wet.gain.value = 0.22;
  verb.connect(fb).connect(verb); verb.connect(wet).connect(master);
  return ctx;
}

export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setEnabled(v) { enabled = v; }

function tone(freq, type, a, d, peak, at = 0, glide = null, wet = false) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(g).connect(master);
  if (wet) g.connect(verb);
  o.start(t); o.stop(t + a + d + 0.05);
}

let noise = null;
function noiseBuf() {
  const c = ensure();
  if (noise) return noise;
  const n = Math.floor(c.sampleRate * 0.6);
  noise = c.createBuffer(1, n, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** The slide itself: filtered noise sweeping up, longer for longer slides. */
export function swish(ms) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime, dur = Math.max(0.08, ms / 1000);
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noiseBuf();
  bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(700, t);
  bp.frequency.exponentialRampToValueAtTime(2600, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  src.connect(bp).connect(g).connect(master);
  src.start(t); src.stop(t + dur + 0.1);
}

/** Bead meets a wall: a short low knock. */
export function tok(strength = 1) {
  tone(170, 'sine', 0.002, 0.09, 0.22 * strength, 0, 90);
  tone(900, 'triangle', 0.001, 0.03, 0.05 * strength);
}

/** Bead rolls onto a pin: brighter, metallic. */
export function pin() { tone(1320, 'sine', 0.001, 0.16, 0.12, 0, null, true); tone(660, 'sine', 0.002, 0.1, 0.1); }

/** A newly glazed tile; `i` climbs a pentatonic scale through a slide. */
const PENTA = [0, 2, 4, 7, 9];
export function glaze(i, base = 0) {
  const step = (base + i);
  const semis = PENTA[step % 5] + 12 * Math.floor(step / 5);
  const f = 523.25 * Math.pow(2, Math.min(semis, 30) / 12);
  tone(f, 'sine', 0.003, 0.12, 0.045, i * 0.028, null, true);
}

export function undo() { tone(500, 'sine', 0.004, 0.12, 0.1, 0, 300); }
export function nope() { tone(220, 'triangle', 0.004, 0.14, 0.12); }
export function coin(i = 0) { tone(1046 + i * 40, 'square', 0.002, 0.05, 0.035, 0); }
export function tap() { tone(740, 'sine', 0.002, 0.05, 0.07); }
export function buy() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 'triangle', 0.004, 0.2, 0.1, i * 0.06, null, true)); }

/** The board is fired: a rising chime run, a fuller one for three stars. */
export function fired(stars) {
  const notes = stars === 3 ? [523, 659, 784, 1047, 1319, 1568] : stars === 2 ? [523, 659, 784, 1047] : [523, 659, 784];
  notes.forEach((f, i) => tone(f, 'sine', 0.005, 0.5, 0.12, i * 0.085, null, true));
  notes.forEach((f, i) => tone(f * 2, 'triangle', 0.003, 0.2, 0.025, i * 0.085));
}
export function star(i) { tone(880 * Math.pow(1.26, i), 'sine', 0.004, 0.35, 0.14, 0, null, true); }
