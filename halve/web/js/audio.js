// Halve — sound design.
// One swipe, one sound. The cut is a short noise sweep with a metallic ring on
// top; the ring's pitch rises the closer the cut was to perfect, so a good cut
// is audible before the percentage appears.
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

function noise(ms) {
  const c = ensure();
  const n = Math.floor(c.sampleRate * ms / 1000);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  return b;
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

/** The blade passing through the shape. */
export function swipe() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  src.buffer = noise(180);
  bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(700, t);
  bp.frequency.exponentialRampToValueAtTime(4200, t + 0.13);
  env(g, t, 0.006, 0.14, 0.3);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
}

/** error: 0 = perfect. The ring rises as the cut gets closer to true. */
export function verdict(error) {
  const c = enabled && ensure(); if (!c) return;
  const k = Math.max(0, 1 - Math.min(error, 0.12) / 0.12);
  const base = 330 + k * 530;
  [0, 0.06].forEach((at, i) => {
    tone(base * (i ? 1.5 : 1), 'sine', 0.004, 0.42 + k * 0.5, 0.18 + k * 0.16, at);
  });
  if (k > 0.86) tone(base * 3, 'sine', 0.004, 0.8, 0.09, 0.1);
}

export function good(step = 0) { tone(620 * Math.pow(2, Math.min(step, 12) / 24), 'triangle', 0.003, 0.09, 0.35); }
export function bad() { tone(160, 'sine', 0.005, 0.15, 0.28); }
export function warn() { tone(300, 'square', 0.003, 0.09, 0.2); }
export function tick(last = false) { tone(last ? 880 : 520, 'sine', 0.003, last ? 0.2 : 0.08, 0.28); }
export function finish(best) {
  const notes = best ? [523, 659, 880, 1046] : [466, 587, 698];
  notes.forEach((f, i) => tone(f, 'sine', 0.006, 0.4, 0.2, i * 0.1));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
