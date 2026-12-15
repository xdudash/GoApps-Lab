// Trace — sound design.
// The run has one continuous voice: a hum that stays pure while the finger is
// on the line and goes rough the moment it drifts. The player hears the mistake
// before the number tells them, which is the whole point of having sound here.
let ctx = null, master = null, enabled = true;
let hum = null;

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
export function setEnabled(v) {
  enabled = v;
  if (!v) stopHum();
}

function env(gain, t, attack, decay, peak) {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(freq, type, attack, decay, peak, at = 0) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  env(g, t, attack, decay, peak);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + attack + decay + 0.06);
}

/* ------------------------------------------------------------------- hum */
export function startHum() {
  const c = enabled && ensure(); if (!c || hum) return;
  const osc = c.createOscillator();
  const sub = c.createOscillator();
  const g = c.createGain();
  const filt = c.createBiquadFilter();
  const shaper = c.createWaveShaper();

  // A gentle saturation curve: pushing the hum into it is what makes drifting
  // sound rough rather than merely louder.
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = i / 512 - 1;
    curve[i] = Math.tanh(x * 2.2);
  }
  shaper.curve = curve;

  osc.type = 'sine';   osc.frequency.value = 174;
  sub.type = 'sine';   sub.frequency.value = 87;
  filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 2;
  g.gain.value = 0.0001;

  osc.connect(shaper); sub.connect(shaper);
  shaper.connect(filt).connect(g).connect(master);
  osc.start(); sub.start();
  g.gain.exponentialRampToValueAtTime(0.11, c.currentTime + 0.25);
  hum = { osc, sub, g, filt, shaper };
}

/** off: 0 while on the line, 1 while fully adrift. */
export function setHum(off, speed = 0) {
  if (!hum || !ctx) return;
  const t = ctx.currentTime;
  const k = Math.max(0, Math.min(1, off));
  hum.osc.frequency.setTargetAtTime(174 + k * 52 + speed * 20, t, 0.05);
  hum.filt.frequency.setTargetAtTime(900 + k * 2600, t, 0.08);
  hum.filt.Q.setTargetAtTime(2 + k * 7, t, 0.08);
  hum.g.gain.setTargetAtTime(0.09 + k * 0.1, t, 0.06);
}

export function stopHum() {
  if (!hum || !ctx) return;
  const t = ctx.currentTime;
  hum.g.gain.setTargetAtTime(0.0001, t, 0.08);
  const h = hum; hum = null;
  setTimeout(() => { try { h.osc.stop(); h.sub.stop(); } catch (e) {} }, 400);
}

/* ------------------------------------------------------------ one-shots */
export function checkpoint() { tone(660, 'sine', 0.004, 0.09, 0.16); }
export function good(step = 0) { tone(560 * Math.pow(2, Math.min(step, 16) / 24), 'triangle', 0.003, 0.08, 0.4); }
export function bad() { tone(150, 'sine', 0.005, 0.16, 0.3); }
export function warn() { tone(300, 'square', 0.003, 0.09, 0.2); tone(210, 'square', 0.003, 0.09, 0.18, 0.07); }
export function tick(last = false) { tone(last ? 880 : 520, 'sine', 0.003, last ? 0.2 : 0.08, 0.3); }
export function finish(best) {
  stopHum();
  const notes = best ? [392, 523, 659, 784] : [392, 523, 622];
  notes.forEach((f, i) => tone(f, 'triangle', 0.008, 0.34, 0.24, i * 0.1));
}

export const hit = good;
export const miss = bad;
export const penalty = warn;
