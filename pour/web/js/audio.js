// Pour — sound design.
// The pour is the product. Liquid filling a vessel is brown-ish noise through a
// bandpass whose centre frequency climbs as the air column above the liquid
// shortens; that climb is what makes a recording of pouring recognisable, and
// it is what tells the player how full the glass is without any marking on it.
let ctx = null, master = null, enabled = true;
let stream = null;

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
export function setEnabled(v) { enabled = v; if (!v) stopPour(); }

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
  o.start(t); o.stop(t + a + d + 0.06);
}

function brownBuffer(c, seconds) {
  const n = Math.floor(c.sampleRate * seconds);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.021 * white) / 1.021;
    d[i] = last * 3.2;
  }
  return b;
}

export function startPour() {
  const c = enabled && ensure(); if (!c || stream) return;
  const src = c.createBufferSource();
  src.buffer = brownBuffer(c, 2.5);
  src.loop = true;

  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 3.4;

  const hp = c.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 220;

  const g = c.createGain();
  g.gain.value = 0.0001;

  src.connect(hp).connect(bp).connect(g).connect(master);
  src.start();
  g.gain.exponentialRampToValueAtTime(0.22, c.currentTime + 0.05);
  stream = { src, g, bp };
}

/** fill: 0..1 how full the glass is. rate: ml/s, drives the body of the sound. */
export function updatePour(fill, rate) {
  if (!stream || !ctx) return;
  const t = ctx.currentTime;
  const f = Math.max(0, Math.min(1, fill));
  stream.bp.frequency.setTargetAtTime(400 + f * 1500, t, 0.05);
  stream.bp.Q.setTargetAtTime(3.2 + f * 5, t, 0.08);
  stream.g.gain.setTargetAtTime(0.1 + Math.min(0.2, rate / 180), t, 0.05);
}

export function stopPour() {
  if (!stream || !ctx) return;
  const t = ctx.currentTime;
  stream.g.gain.setTargetAtTime(0.0001, t, 0.07);
  const s = stream; stream = null;
  setTimeout(() => { try { s.src.stop(); } catch (e) {} }, 500);
}

/** The last drops after the stream is cut. */
export function drip(n = 3) {
  for (let i = 0; i < n; i++) {
    const f = 900 + Math.random() * 900;
    tone(f, 'sine', 0.002, 0.06, 0.1, 0.05 + i * (0.07 + Math.random() * 0.06));
  }
}

export function good(step = 0) { tone(500 * Math.pow(2, Math.min(step, 12) / 24), 'sine', 0.003, 0.12, 0.3); }
export function bad() { tone(150, 'sine', 0.005, 0.16, 0.26); }
export function warn() { tone(290, 'square', 0.003, 0.1, 0.2); }
export function tick(last = false) { tone(last ? 840 : 520, 'sine', 0.003, last ? 0.2 : 0.08, 0.26); }
export function finish(best) {
  stopPour();
  const notes = best ? [440, 554, 659, 880] : [392, 494, 587];
  notes.forEach((f, i) => tone(f, 'sine', 0.008, 0.38, 0.2, i * 0.1));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
