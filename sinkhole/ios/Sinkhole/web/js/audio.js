// Sinkhole — sound. Everything is synthesised: a gulp whose pitch falls with
// the size of what went in, a rising chime for a combo, a low swell when the
// hole grows a tier, and a soft clock in the last ten seconds.
let ctx = null, master = null, enabled = true, lastGulp = 0;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch (e) { return null; }
  master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }
export function setEnabled(v) { enabled = v; }

function env(g, t, a, d, peak) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(freq, type, a, d, peak, at = 0, glide = null) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  env(g, t, a, d, peak);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + a + d + 0.05);
}
let nb = null;
function noise(ms, peak, f0, f1, q = 1, at = 0) {
  const c = enabled && ensure(); if (!c) return;
  if (!nb) {
    nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + at;
  const s = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  s.buffer = nb; bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + ms / 1000);
  env(g, t, 0.005, ms / 1000, peak);
  s.connect(bp).connect(g).connect(master);
  s.start(t, Math.random() * 0.5); s.stop(t + ms / 1000 + 0.05);
}

/** size: the swallowed object's footprint radius. combo: chain count. */
export function gulp(size, combo = 0) {
  const c = enabled && ensure(); if (!c) return;
  const now = c.currentTime;
  if (now - lastGulp < 0.035 && size < 20) return;   // don't machine-gun on a crowd
  lastGulp = now;
  const f = Math.max(70, 520 - size * 6.5);
  tone(f, 'sine', 0.004, 0.16 + Math.min(0.3, size / 120), 0.22, 0, f * 0.45);
  if (size > 18) noise(260 + size * 3, 0.12, 400, 90, 0.7);
  if (combo >= 3) tone(660 * Math.pow(1.059, Math.min(combo, 24)), 'triangle', 0.004, 0.09, 0.07, 0.02);
}
export function rumble() { noise(700, 0.18, 220, 60, 0.6); tone(60, 'sine', 0.02, 0.6, 0.25, 0, 38); }
export function tier() {
  [392, 523, 659, 784].forEach((f, i) => tone(f, 'triangle', 0.01, 0.32, 0.16, i * 0.07));
  tone(98, 'sine', 0.02, 0.7, 0.2, 0, 70);
}
export function eatHole() { tone(300, 'sawtooth', 0.01, 0.45, 0.12, 0, 60); noise(500, 0.16, 900, 120, 0.8); }
export function eaten() { tone(420, 'square', 0.01, 0.6, 0.1, 0, 80); }
export function tick(last) { tone(last ? 990 : 740, 'sine', 0.002, 0.07, 0.12); }
export function tap() { tone(880, 'sine', 0.002, 0.05, 0.08); }
export function coin(i = 0) { tone(1180 + i * 90, 'triangle', 0.002, 0.12, 0.1, i * 0.05); }
export function star(i) { tone([660, 880, 1175][i] || 660, 'triangle', 0.004, 0.3, 0.16); }
export function finish(good) {
  const notes = good ? [523, 659, 784, 1047] : [440, 392, 330];
  notes.forEach((f, i) => tone(f, 'triangle', 0.008, 0.34, 0.15, i * 0.11));
}
export function buy() { [660, 990, 1320].forEach((f, i) => tone(f, 'sine', 0.003, 0.16, 0.12, i * 0.06)); }
export function deny() { tone(200, 'square', 0.003, 0.12, 0.08); }
