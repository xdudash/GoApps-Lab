// Rally — sound. Every person who joins is a soft pop, and the pops climb a
// scale while a streak lasts, so a good sweep through a crowd sounds like one.
let ctx = null, master = null, enabled = true;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.42;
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
function noise(ms, freq, q, peak, at = 0, type = 'bandpass') {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const n = Math.floor(c.sampleRate * ms / 1000);
  const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  src.connect(f).connect(g).connect(master); src.start(t);
}

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let lastPop = 0;
/** A person joins. streak = how many joined in a row just now. */
export function pop(streak = 0) {
  const c = ensure(); if (!c) return;
  if (c.currentTime - lastPop < 0.035) return;      // a sweep is a run of pops, not a buzz
  lastPop = c.currentTime;
  const st = SCALE[Math.min(SCALE.length - 1, streak)];
  const f = 440 * Math.pow(2, st / 12);
  tone(f, 'triangle', 0.003, 0.09, 0.22);
  tone(f * 2, 'sine', 0.002, 0.05, 0.06);
}
export function steal() { tone(300, 'square', 0.004, 0.07, 0.07, 0, 420); }
export function lost() { tone(240, 'sawtooth', 0.004, 0.09, 0.06, 0, 160); }
export function bump() { noise(90, 260, 1.2, 0.25); tone(110, 'sine', 0.002, 0.12, 0.2); }
export function absorb() {
  noise(380, 900, 0.6, 0.22);
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 'triangle', 0.006, 0.22, 0.16, i * 0.06));
}
export function power() { [784, 988, 1319].forEach((f, i) => tone(f, 'sine', 0.004, 0.16, 0.16, i * 0.05)); }
export function rush() { tone(1175, 'sine', 0.003, 0.5, 0.18); tone(880, 'sine', 0.003, 0.6, 0.16, 0.22); }
export function tick(last = false) { tone(last ? 1000 : 720, 'sine', 0.002, 0.07, 0.14); }
export function go() { tone(523, 'triangle', 0.004, 0.12, 0.2); tone(784, 'triangle', 0.004, 0.22, 0.2, 0.1); }
export function tap() { tone(660, 'sine', 0.002, 0.05, 0.1); }
export function coin(i = 0) { tone(1318 + i * 30, 'square', 0.002, 0.05, 0.05); }
export function win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 'triangle', 0.008, 0.34, 0.18, i * 0.09)); }
export function lose() { [392, 330, 262].forEach((f, i) => tone(f, 'triangle', 0.01, 0.34, 0.16, i * 0.14)); }
export function caught() { noise(500, 400, 0.7, 0.3); tone(200, 'sawtooth', 0.01, 0.5, 0.12, 0, 70); }
