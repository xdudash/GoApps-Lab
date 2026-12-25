// Keepfall — sound. All synthesised: the creak and thwack of the catapult,
// a different knock for wood, stone and iron, a deep boom for a blast, the
// rumble of a falling wall, and a little fanfare or a sad horn at the end.
let ctx = null, master = null, enabled = true, nb = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); } catch (e) { return null; }
  master = ctx.createGain(); master.gain.value = 0.55;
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
function tone(f, type, a, d, peak, at = 0, glide = null) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  env(g, t, a, d, peak); o.connect(g).connect(master); o.start(t); o.stop(t + a + d + 0.05);
}
function noise(ms, peak, f0, f1, q = 1, at = 0, type = 'bandpass') {
  const c = enabled && ensure(); if (!c) return;
  if (!nb) { nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
  s.buffer = nb; bp.type = type; bp.Q.value = q;
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + ms / 1000);
  env(g, t, 0.004, ms / 1000, peak); s.connect(bp).connect(g).connect(master);
  s.start(t, Math.random()); s.stop(t + ms / 1000 + 0.05);
}

export function pull(p) { tone(180 + p * 220, 'triangle', 0.002, 0.04, 0.05); }
export function launch(kind) {
  noise(220, 0.2, 1800, 300, 0.8);          // whoosh
  tone(140, 'square', 0.002, 0.07, 0.12, 0, 70);   // the arm hits its stop
  if (kind === 'volley') for (let i = 0; i < 4; i++) noise(90, 0.08, 3000, 1200, 2, 0.03 * i);
}
export function knock(m) {
  if (m === 'wood') { tone(240, 'triangle', 0.002, 0.09, 0.22, 0, 160); noise(80, 0.12, 1200, 600, 2); }
  else if (m === 'iron') { tone(880, 'square', 0.002, 0.16, 0.08, 0, 820); tone(1320, 'sine', 0.002, 0.3, 0.06); }
  else if (m === 'keep') { tone(110, 'sine', 0.004, 0.3, 0.3, 0, 70); noise(200, 0.16, 600, 200, 1); }
  else { tone(150, 'sine', 0.002, 0.12, 0.25, 0, 90); noise(110, 0.15, 900, 300, 1.4); }
}
export function boom(size = 1) {
  noise(500 + size * 250, 0.3 + size * 0.06, 700, 60, 0.7, 0, 'lowpass');
  tone(70, 'sine', 0.005, 0.45 + size * 0.1, 0.35, 0, 38);
}
export function crumble(n) { for (let i = 0; i < Math.min(4, 1 + (n >> 2)); i++) noise(160, 0.12, 500 + i * 120, 180, 1.2, i * 0.06); }
export function thud(n) { tone(60 + Math.min(n, 20), 'sine', 0.004, 0.25, 0.3, 0, 40); noise(250, 0.14, 300, 90, 0.8); }
export function fire() { for (let i = 0; i < 5; i++) noise(60, 0.06, 2400, 1400, 3, i * 0.05); }
export function build() { [330, 392, 494].forEach((f, i) => tone(f, 'triangle', 0.003, 0.09, 0.14, i * 0.06)); }
export function bounce() { tone(300, 'sine', 0.002, 0.08, 0.18, 0, 200); }
export function split() { tone(900, 'triangle', 0.002, 0.08, 0.1, 0, 600); }
export function tap() { tone(700, 'triangle', 0.002, 0.05, 0.09); }
export function select() { tone(520, 'triangle', 0.002, 0.06, 0.1); tone(780, 'triangle', 0.002, 0.06, 0.08, 0.04); }
export function deny() { tone(180, 'square', 0.003, 0.1, 0.07); }
export function turn(mine) { mine ? [523, 659].forEach((f, i) => tone(f, 'triangle', 0.004, 0.12, 0.1, i * 0.08)) : tone(330, 'triangle', 0.004, 0.16, 0.08); }
export function win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 'square', 0.006, 0.22, 0.07, i * 0.12)); [523, 659, 784].forEach(f => tone(f, 'triangle', 0.01, 0.8, 0.08, 0.7)); }
export function lose() { [392, 370, 330, 262].forEach((f, i) => tone(f, 'sawtooth', 0.01, 0.34, 0.06, i * 0.22)); }
export function coin(i = 0) { tone(1250 + i * 80, 'triangle', 0.002, 0.11, 0.09, i * 0.06); }
export function star(i) { tone([659, 880, 1175][i] || 660, 'triangle', 0.004, 0.3, 0.14); }
export function buy() { [659, 988, 1319].forEach((f, i) => tone(f, 'sine', 0.003, 0.16, 0.11, i * 0.07)); }
