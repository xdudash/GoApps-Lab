// Tumble — sound, synthesised with WebAudio so the game ships no audio files.
// Glass clinks for marbles, a wooden tock for jars, a toy xylophone for wins.
let ctx = null, master = null, enabled = true;

export function unlock() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    } catch (e) { ctx = null; return; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export function setEnabled(v) { enabled = !!v; }
const ok = () => enabled && ctx && ctx.state === 'running';

function tone(freq, t0, dur, { type = 'sine', vol = 0.3, attack = 0.004, bend = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * bend), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, vol, freq = 3000, q = 1.2) {
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}

/** Two marbles touching: a short bright glass tick. */
export function clack(v = 1) {
  if (!ok()) return; const t = ctx.currentTime;
  const f = 2600 + Math.random() * 1400;
  tone(f, t, 0.05, { vol: 0.06 * v }); tone(f * 1.51, t, 0.035, { vol: 0.035 * v });
}
/** A marble landing on the rubber belt. */
export function plop() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(320 + Math.random() * 60, t, 0.09, { type: 'triangle', vol: 0.12, bend: 0.6 });
  noise(t, 0.03, 0.05, 1800);
}
/** A marble dropping into a jar; pitch climbs with how full the jar is. */
export function plink(n) {
  if (!ok()) return; const t = ctx.currentTime;
  const f = [1046, 1318, 1568, 2093][Math.min(n, 3)];
  tone(f, t, 0.22, { vol: 0.14 }); tone(f * 2.76, t, 0.08, { vol: 0.04 });
}
/** Tap on a jar: a wooden tock plus a small whoosh. */
export function tock() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(520, t, 0.07, { type: 'square', vol: 0.05, bend: 0.7 });
  tone(260, t, 0.09, { type: 'sine', vol: 0.16, bend: 0.8 });
  noise(t + 0.02, 0.12, 0.05, 900, 0.7);
}
export function tap() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(700, t, 0.05, { type: 'triangle', vol: 0.1, bend: 0.8 });
}
/** Jar lid on, jar off the shelf. */
export function jarDone(combo = 0) {
  if (!ok()) return; const t = ctx.currentTime;
  tone(180, t, 0.08, { type: 'square', vol: 0.05, bend: 0.5 });
  const base = [523, 587, 659, 784, 880][Math.min(combo, 4)];
  [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, t + 0.05 + i * 0.055, 0.25, { type: 'triangle', vol: 0.11 }));
}
export function reveal() {
  if (!ok()) return; const t = ctx.currentTime;
  noise(t, 0.12, 0.06, 4000, 0.6); tone(1400, t + 0.03, 0.12, { vol: 0.06, bend: 1.5 });
}
export function coin() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(1975, t, 0.09, { type: 'square', vol: 0.035 }); tone(2637, t + 0.07, 0.16, { type: 'square', vol: 0.035 });
}
export function win() {
  if (!ok()) return; const t = ctx.currentTime;
  [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
    tone(f, t + i * 0.09, 0.35, { type: 'triangle', vol: 0.13 }));
}
export function jam() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(330, t, 0.35, { type: 'sawtooth', vol: 0.05, bend: 0.45 });
  tone(220, t + 0.18, 0.45, { type: 'triangle', vol: 0.12, bend: 0.5 });
}
export function warn() {
  if (!ok()) return; const t = ctx.currentTime;
  tone(880, t, 0.08, { type: 'triangle', vol: 0.06 });
}
