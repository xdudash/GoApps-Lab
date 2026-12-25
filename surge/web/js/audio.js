// Surge — sound. The cannon is a soft, quick "thup" so holding it for a
// minute never grates; gates chime higher the more they multiply; the fort
// answers every hit with a low knock.
let ctx = null, master = null, enabled = true;
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.4;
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
  o.connect(g).connect(master); o.start(t); o.stop(t + a + d + 0.05);
}
let nbuf = null;
function noise(ms, freq, q, peak, at = 0, type = 'bandpass') {
  const c = enabled && ensure(); if (!c) return;
  if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = c.currentTime + at;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = nbuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.5); src.stop(t + ms / 1000 + 0.02);
}
const gate = {};
function every(key, s) { const c = ctx; if (!c) return true; const now = c.currentTime; if (gate[key] && now - gate[key] < s) return false; gate[key] = now; return true; }

export function fire() { if (!every('fire', 0.07)) return; tone(190, 'sine', 0.002, 0.06, 0.14, 0, 120); noise(40, 2400, 0.8, 0.04); }
export function mul(v) { if (!every('mul' + v, 0.05)) return; const f = v >= 3 ? 1046 : 784; tone(f, 'triangle', 0.003, 0.08, 0.12); tone(f * 1.5, 'sine', 0.003, 0.06, 0.05); }
export function add() { tone(523, 'triangle', 0.004, 0.1, 0.16); tone(784, 'triangle', 0.004, 0.14, 0.14, 0.06); tone(1046, 'triangle', 0.004, 0.18, 0.12, 0.12); }
export function sub() { if (!every('sub', 0.06)) return; noise(60, 500, 1.4, 0.12); tone(150, 'square', 0.002, 0.05, 0.05); }
export function gateBreak() { noise(260, 700, 0.6, 0.25); tone(330, 'sawtooth', 0.004, 0.25, 0.06, 0, 120); }
export function kill() { if (!every('kill', 0.04)) return; tone(620 + Math.random() * 120, 'sine', 0.002, 0.05, 0.08); }
export function bruteDown() { noise(300, 300, 0.7, 0.3); tone(140, 'sine', 0.004, 0.3, 0.25, 0, 60); }
export function fortHit() { if (!every('fort', 0.06)) return; tone(95, 'sine', 0.002, 0.09, 0.2, 0, 60); noise(50, 1200, 1, 0.05); }
export function wallHit() { noise(220, 220, 0.8, 0.32); tone(80, 'sawtooth', 0.004, 0.22, 0.12, 0, 50); }
export function champReady() { tone(659, 'triangle', 0.004, 0.12, 0.15); tone(988, 'triangle', 0.004, 0.2, 0.15, 0.09); }
export function champ() { tone(196, 'sawtooth', 0.01, 0.4, 0.14, 0, 392); tone(294, 'square', 0.01, 0.35, 0.06, 0.05, 587); noise(300, 900, 0.5, 0.15); }
export function wave() { tone(330, 'square', 0.004, 0.12, 0.06); tone(311, 'square', 0.004, 0.16, 0.06, 0.13); }
export function tap() { tone(700, 'sine', 0.002, 0.05, 0.1); }
export function buy() { [784, 988, 1319].forEach((f, i) => tone(f, 'triangle', 0.004, 0.14, 0.14, i * 0.06)); }
export function nope() { tone(220, 'square', 0.004, 0.12, 0.08); }
export function coin(i = 0) { tone(1318 + i * 40, 'square', 0.002, 0.04, 0.045); }
export function win() { noise(600, 500, 0.5, 0.3); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 'triangle', 0.008, 0.34, 0.17, 0.15 + i * 0.09)); }
export function lose() { [392, 349, 294, 233].forEach((f, i) => tone(f, 'triangle', 0.01, 0.34, 0.15, i * 0.15)); }
export function go() { tone(440, 'square', 0.004, 0.1, 0.08); tone(880, 'square', 0.004, 0.2, 0.08, 0.1); }
