// Trap — sound design.
// Three distinct events: the call, the shot, and the break. The shot is a hard
// transient with a low body; the break is bright and short. They must not sound
// alike or the player cannot tell a hit from a miss without looking.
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

/** The shot: crack on top, thump underneath. */
export function shot() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter();
  src.buffer = noiseBuf(140, 2.6);
  hp.type = 'highpass'; hp.frequency.value = 900;
  env(g, t, 0.001, 0.1, 0.42);
  src.connect(hp).connect(g).connect(master);
  src.start(t);
  tone(110, 'sine', 0.002, 0.16, 0.34, 0, 48);
}

/** The break: bright, short, clearly not the shot. */
export function brk() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noiseBuf(220, 1.4);
  bp.type = 'bandpass'; bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(3200, t);
  bp.frequency.exponentialRampToValueAtTime(1500, t + 0.2);
  env(g, t, 0.002, 0.22, 0.3);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
  tone(1760, 'triangle', 0.002, 0.14, 0.12, 0.01);
}

export function pull() { tone(520, 'square', 0.004, 0.14, 0.16, 0, 760); }

export function good(step = 0) { brk(); }
export function bad() { tone(130, 'sine', 0.004, 0.18, 0.24); }
export function warn() { tone(260, 'square', 0.003, 0.11, 0.2); }
export function tick(last = false) { tone(last ? 820 : 500, 'sine', 0.003, last ? 0.2 : 0.08, 0.26); }
export function finish(best) {
  const notes = best ? [330, 440, 554, 660] : [294, 370, 440];
  notes.forEach((f, i) => tone(f, 'triangle', 0.008, 0.36, 0.2, i * 0.1));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
