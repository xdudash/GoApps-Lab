// Grain — sound, synthesised with WebAudio: a soft hiss of pouring sand,
// wooden chimes for full buckets, a pentatonic bell when a picture is done.
let ctx = null, master = null, enabled = true, hissAt = 0;

export function unlock() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    } catch (e) { ctx = null; return; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export function setEnabled(v) { enabled = !!v; }
const ok = () => enabled && ctx && ctx.state === 'running';
function tone(f, t0, dur, { type = 'sine', vol = 0.2, attack = 0.005 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, vol, freq, q = 0.8, type = 'bandpass') {
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}
/** Marimba-ish wooden bar. */
function bar(f, t0, vol = 0.16) { tone(f, t0, 0.5, { vol }); tone(f * 4, t0, 0.08, { vol: vol * 0.25 }); }
const PENTA = [392, 440, 523, 587, 659, 784, 880, 1046];

/** Sand pouring; called often, sounds at most every 80 ms. */
export function hiss(amount = 1) {
  if (!ok()) return; const t = ctx.currentTime;
  if (t < hissAt) return; hissAt = t + 0.08;
  noise(t, 0.14, 0.03 + 0.02 * Math.min(1, amount / 3), 5200 + Math.random() * 1500, 0.6);
}
export function load() {
  if (!ok()) return; const t = ctx.currentTime;
  noise(t, 0.18, 0.05, 900, 0.5); bar(330, t + 0.06, 0.12);
}
export function tap() { if (!ok()) return; bar(660, ctx.currentTime, 0.07); }
export function full(combo = 0) {
  if (!ok()) return; const t = ctx.currentTime;
  const k = Math.min(combo, 3);
  bar(PENTA[2 + k], t); bar(PENTA[4 + k], t + 0.09, 0.12);
}
export function uncover() { if (!ok()) return; noise(ctx.currentTime, 0.25, 0.05, 2500, 0.4); }
export function warn() { if (!ok()) return; bar(220, ctx.currentTime, 0.1); }
export function win() {
  if (!ok()) return; const t = ctx.currentTime;
  [0, 2, 4, 5, 7, 4, 7].forEach((k, i) => bar(PENTA[k] * (i > 4 ? 1 : 1), t + i * 0.12, 0.13));
  tone(1568, t + 0.9, 1.6, { vol: 0.06 });
}
export function jam() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(146, t, 1.4, { vol: 0.16 }); tone(219, t, 1.0, { vol: 0.06 }); noise(t, 0.4, 0.03, 300, 0.7);
}
export function coin() { if (!ok()) return; const t = ctx.currentTime; bar(1318, t, 0.06); bar(1760, t + 0.06, 0.06); }
