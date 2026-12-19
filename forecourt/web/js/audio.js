// Forecourt's sound. Synthesised, so the app ships no audio files.
//
// A dealership is not an arcade: the sounds are small and dry — a bid blip, a
// gavel, notes counted, a door shutting on the day. Anything louder would be
// lying about what the game is.

let ctx = null, on = true;

export function unlock() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export const setEnabled = v => { on = v; };

function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, gain = 0.1) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq; f.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

/** Someone else has bid. */
export const bidAgainst = () => tone(330, 0.09, 'triangle', 0.07);
/** You have bid. */
export const bidYours = () => { tone(520, 0.07, 'square', 0.06); tone(780, 0.09, 'triangle', 0.05); };
/** The gavel. */
export function hammer(won) {
  noise(0.09, 900, 0.16);
  tone(won ? 180 : 140, 0.16, 'sine', 0.12, 0.55);
  if (won) setTimeout(() => tone(620, 0.12, 'triangle', 0.08), 110);
}
/** Notes counted onto a desk. */
export function cash() {
  [0, 70, 140].forEach((d, i) => setTimeout(() => noise(0.05, 2600 - i * 300, 0.07), d));
  setTimeout(() => tone(660, 0.1, 'triangle', 0.07), 160);
}
/** A deal lost. */
export const walk = () => tone(220, 0.18, 'sine', 0.07, 0.6);
/** The workshop. */
export const spanner = () => { noise(0.06, 1800, 0.08); setTimeout(() => noise(0.05, 1400, 0.06), 90); };
/** Shutters down. */
export function shutter() {
  noise(0.3, 420, 0.10);
  tone(120, 0.26, 'sine', 0.07, 0.7);
}
/** Something good enough to look up from the desk for. */
export function chime() {
  [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 90));
}
/** A small tap for buttons that move money. */
export const tap = () => tone(440, 0.04, 'triangle', 0.04);
