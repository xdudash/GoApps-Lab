// Tally — sound. The counting is the game, so the tick is the main sound: a
// short pluck whose pitch climbs while a block is being paid off, then a
// crunch when it breaks. Balls chime, the finish rings, a loss thuds.
let ctx = null, master = null, enabled = true;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setEnabled(v) { enabled = v; }

function tone(freq, type, a, d, peak, at = 0, glide = null) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + a + d + 0.05);
}
let nb = null;
function noise(ms, peak, freq, q = 1, type = 'bandpass') {
  const c = enabled && ensure(); if (!c) return;
  if (!nb) { const n = c.sampleRate; nb = c.createBuffer(1, n, n); const d = nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = nb; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + ms / 1000 + 0.05);
}

let lastTick = 0;
/** One ball paid into a block: `k` of `of`. Pitch climbs as the block drains. */
export function tick(k, of) {
  const c = enabled && ensure(); if (!c) return;
  if (c.currentTime - lastTick < 0.022) return;   // very fast counts merge into a buzz, not a pile-up
  lastTick = c.currentTime;
  const f = 330 * Math.pow(2, Math.min(2.2, (k / Math.max(1, of)) * 1.6 + Math.min(of, 40) / 60));
  tone(f, 'triangle', 0.002, 0.05, 0.12);
  tone(f * 2, 'sine', 0.001, 0.025, 0.04);
}
export function smash(v) {
  noise(220 + Math.min(200, v * 6), 0.32, 900, 0.7);
  tone(110, 'sine', 0.003, 0.22, 0.32, 0, 45);
  tone(660 + Math.min(600, v * 12), 'square', 0.002, 0.08, 0.05);
}
export function pickup(n) { [0, 1].forEach(i => tone(880 * Math.pow(1.335, i) * (1 + Math.min(n, 9) * 0.02), 'sine', 0.003, 0.12, 0.13, i * 0.05)); }
export function die() { tone(180, 'sawtooth', 0.005, 0.5, 0.18, 0, 50); noise(400, 0.2, 300, 0.6, 'lowpass'); }
export function finish() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 'triangle', 0.004, 0.32, 0.14, i * 0.07)); }
export function star(i) { tone(988 * Math.pow(1.26, i), 'sine', 0.004, 0.3, 0.14); }
export function tap() { tone(700, 'sine', 0.002, 0.05, 0.07); }
export function nope() { tone(200, 'triangle', 0.004, 0.14, 0.12); }
export function coin(i = 0) { tone(1300 + i * 30, 'square', 0.002, 0.04, 0.03); }
export function buy() { [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 'triangle', 0.004, 0.18, 0.1, i * 0.06)); }
