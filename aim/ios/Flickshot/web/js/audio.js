// Synthesised feedback. No asset loading, no latency on first hit.
let ctx = null;
let enabled = true;
let master = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  return ctx;
}

export function unlock() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

export function setEnabled(v) { enabled = v; }

function env(node, t, attack, decay, peak) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + attack);
  node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function noiseBuffer(c, ms) {
  const n = Math.floor(c.sampleRate * ms / 1000);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  return buf;
}

/** Crisp hit. Pitch climbs with the combo so a streak is audible. */
export function hit(combo = 0) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const step = Math.min(combo, 16);
  const freq = 520 * Math.pow(2, step / 24);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq * 1.5, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
  env(g, t, 0.003, 0.075, 0.5);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.1);

  const src = c.createBufferSource();
  const ng = c.createGain();
  const hp = c.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 2400;
  src.buffer = noiseBuffer(c, 22);
  env(ng, t, 0.001, 0.02, 0.22);
  src.connect(hp).connect(ng).connect(master);
  src.start(t);
}

/** Dull miss. */
export function miss() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(190, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.1);
  env(g, t, 0.004, 0.1, 0.3);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.14);
}

/** Hitting a target that should have been left alone. */
export function penalty() {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  [340, 226].forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'square';
    osc.frequency.value = f;
    env(g, t + i * 0.07, 0.003, 0.08, 0.2);
    osc.connect(g).connect(master);
    osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.12);
  });
}

export function tick(last = false) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = last ? 880 : 520;
  env(g, t, 0.003, last ? 0.22 : 0.09, 0.35);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.3);
}

export function finish(isBest) {
  const c = enabled && ensure(); if (!c) return;
  const t = c.currentTime;
  const notes = isBest ? [523, 659, 784, 1046] : [523, 659, 784];
  notes.forEach((f, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    env(g, t + i * 0.09, 0.006, 0.3, 0.3);
    osc.connect(g).connect(master);
    osc.start(t + i * 0.09); osc.stop(t + i * 0.09 + 0.4);
  });
}
