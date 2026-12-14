// Canvas charts: radar, trend line, histogram. Drawn at device resolution.
const LIME = '#D8FA3A';
const GRID = '#2A2F37';
const MUTED = '#8A8F98';

function prep(cv, cssH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  // A hidden screen reports zero width; drawing then would silently produce an
  // empty chart, so callers must render after the screen is shown.
  const w = cv.clientWidth || cv.getBoundingClientRect().width
            || (cv.parentElement ? cv.parentElement.clientWidth - 36 : 0);
  if (!w) return null;
  const h = cssH;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  cv.style.height = h + 'px';
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}

export function radar(cv, values, labels) {
  const p = prep(cv, 240); if (!p) return; const { c, w, h } = p;
  const cx = w / 2, cy = h / 2 + 4, r = Math.min(w, h) / 2 - 36;
  const n = values.length;
  const pt = (i, k) => {
    const a = -Math.PI / 2 + i * 2 * Math.PI / n;
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  };
  c.strokeStyle = GRID; c.lineWidth = 1;
  for (const ring of [0.25, 0.5, 0.75, 1]) {
    c.beginPath();
    for (let i = 0; i < n; i++) { const [x, y] = pt(i, ring); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.closePath(); c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, Math.max(0.03, values[i]));
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.closePath();
  c.fillStyle = 'rgba(216,250,58,0.18)'; c.fill();
  c.strokeStyle = LIME; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = LIME;
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, Math.max(0.03, values[i]));
    c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
  }
  c.fillStyle = MUTED; c.font = '700 10px Inter, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / n;
    c.fillText(labels[i], cx + Math.cos(a) * (r + 22), cy + Math.sin(a) * (r + 20));
  }
}

export function trend(cv, values, height = 120) {
  const p = prep(cv, height); if (!p) return; const { c, w, h } = p;
  if (values.length < 2) {
    c.fillStyle = MUTED; c.font = '500 12px Inter, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Not enough runs yet', w / 2, h / 2);
    return;
  }
  const pad = 10;
  const max = Math.max(...values), min = Math.min(...values);
  const span = Math.max(1, max - min);
  const x = i => pad + i * (w - pad * 2) / (values.length - 1);
  const y = v => h - pad - (v - min) / span * (h - pad * 2);

  c.beginPath();
  values.forEach((v, i) => (i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v))));
  c.strokeStyle = LIME; c.lineWidth = 2.4; c.lineJoin = 'round'; c.lineCap = 'round';
  c.stroke();

  c.lineTo(x(values.length - 1), h); c.lineTo(x(0), h); c.closePath();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(216,250,58,0.22)');
  g.addColorStop(1, 'rgba(216,250,58,0)');
  c.fillStyle = g; c.fill();

  c.fillStyle = LIME;
  c.beginPath(); c.arc(x(values.length - 1), y(values[values.length - 1]), 4, 0, 7); c.fill();
}

export function histogram(cv, samples, height = 120) {
  const p = prep(cv, height); if (!p) return; const { c, w, h } = p;
  if (samples.length < 5) {
    c.fillStyle = MUTED; c.font = '500 12px Inter, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Not enough data yet', w / 2, h / 2);
    return;
  }
  const lo = Math.max(100, Math.min(...samples));
  const hi = Math.min(1500, Math.max(...samples));
  const bins = 13;
  const step = Math.max(1, (hi - lo) / bins);
  const counts = new Array(bins).fill(0);
  for (const s of samples) {
    const i = Math.min(bins - 1, Math.max(0, Math.floor((s - lo) / step)));
    counts[i]++;
  }
  const peak = Math.max(...counts, 1);
  const bw = w / bins;
  const sorted = [...samples].sort((a, b) => a - b);
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  counts.forEach((v, i) => {
    const bh = v / peak * (h - 18);
    const mid = lo + (i + 0.5) * step;
    c.fillStyle = (mid >= q1 && mid <= q3) ? LIME : '#2F3540';
    const x = i * bw;
    const r = 2;
    c.beginPath();
    c.roundRect ? c.roundRect(x + 1.5, h - bh, bw - 3, bh, r)
                : c.rect(x + 1.5, h - bh, bw - 3, bh);
    c.fill();
  });
  c.fillStyle = MUTED; c.font = '600 9px Inter, sans-serif';
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillText(`${Math.round(lo)} ms`, 0, h - 2);
  c.textAlign = 'right';
  c.fillText(`${Math.round(hi)} ms`, w, h - 2);
}
