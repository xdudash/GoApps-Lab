// Weave — sound design.
// One continuous voice: an engine whose pitch follows the speed, so the player
// hears the difficulty rising before they see it. A near miss adds a doppler
// whoosh — the reward for cutting it fine has to be audible or nobody will.
let ctx = null, master = null, enabled = true;
let engine = null;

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
export function setEnabled(v) { enabled = v; if (!v) stopEngine(); }

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function noiseBuf(seconds, loopable = false) {
  const c = ensure();
  const n = Math.floor(c.sampleRate * seconds);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (loopable ? 1 : (1 - i / n));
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

export function startEngine() {
  const c = enabled && ensure(); if (!c || engine) return;
  const saw = c.createOscillator();
  const sub = c.createOscillator();
  const src = c.createBufferSource();
  const lp = c.createBiquadFilter();
  const g = c.createGain();

  saw.type = 'sawtooth'; saw.frequency.value = 68;
  sub.type = 'square';   sub.frequency.value = 34;
  src.buffer = noiseBuf(2, true); src.loop = true;

  const noiseGain = c.createGain(); noiseGain.gain.value = 0.06;
  lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 1.1;
  g.gain.value = 0.0001;

  saw.connect(lp); sub.connect(lp); src.connect(noiseGain).connect(lp);
  lp.connect(g).connect(master);
  saw.start(); sub.start(); src.start();
  g.gain.exponentialRampToValueAtTime(0.1, c.currentTime + 0.3);
  engine = { saw, sub, src, lp, g };
}

/** speed: metres per second, as the game reports it. */
export function setSpeed(speed) {
  if (!engine || !ctx) return;
  const t = ctx.currentTime;
  const k = Math.max(0, Math.min(1, (speed - 7.4) / 6.2));
  engine.saw.frequency.setTargetAtTime(68 + k * 72, t, 0.12);
  engine.sub.frequency.setTargetAtTime(34 + k * 36, t, 0.12);
  engine.lp.frequency.setTargetAtTime(420 + k * 900, t, 0.15);
  engine.g.gain.setTargetAtTime(0.09 + k * 0.06, t, 0.2);
}

export function stopEngine() {
  if (!engine || !ctx) return;
  const t = ctx.currentTime;
  engine.g.gain.setTargetAtTime(0.0001, t, 0.1);
  const e = engine; engine = null;
  setTimeout(() => { try { e.saw.stop(); e.sub.stop(); e.src.stop(); } catch (x) {} }, 600);
}

/** Doppler whoosh past the ear. */
export function whoosh() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noiseBuf(0.4);
  bp.type = 'bandpass'; bp.Q.value = 2.4;
  bp.frequency.setValueAtTime(1600, t);
  bp.frequency.exponentialRampToValueAtTime(420, t + 0.3);
  env(g, t, 0.02, 0.28, 0.2);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
}

export function crash() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
  src.buffer = noiseBuf(0.6);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t);
  lp.frequency.exponentialRampToValueAtTime(260, t + 0.5);
  env(g, t, 0.002, 0.5, 0.45);
  src.connect(lp).connect(g).connect(master);
  src.start(t);
  tone(90, 'sine', 0.003, 0.4, 0.3, 0, 36);
  stopEngine();
}

export function good(step = 0) { whoosh(); }
export function bad() { crash(); }
export function warn() { tone(260, 'square', 0.003, 0.1, 0.2); }
export function tick(last = false) { tone(last ? 840 : 520, 'sine', 0.003, last ? 0.2 : 0.08, 0.28); }
export function finish(best) {
  stopEngine();
  const notes = best ? [440, 554, 698, 880] : [392, 494, 622];
  notes.forEach((f, i) => tone(f, 'triangle', 0.008, 0.34, 0.2, 0.15 + i * 0.1));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
