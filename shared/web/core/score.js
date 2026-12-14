// Shared scoring: a metric maps linearly onto 0..1000 between a floor and a
// ceiling. Inverted curves (where lower is better, such as milliseconds or
// error) work with the same formula by passing floor > ceil.
export const RANKS = [
  { name: 'BRONZE', min: 0 }, { name: 'SILVER', min: 200 },
  { name: 'GOLD', min: 350 }, { name: 'PLATINUM', min: 500 },
  { name: 'DIAMOND', min: 650 }, { name: 'MASTER', min: 780 },
  { name: 'GRANDMASTER', min: 890 }
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function curveScore(curve, metric) {
  if (!curve || !isFinite(metric)) return 0;
  return clamp(Math.round(1000 * (metric - curve.floor) / (curve.ceil - curve.floor)), 0, 1000);
}

export function applyAccuracy(score, accuracy) {
  if (accuracy == null) return Math.round(score);
  return Math.round(score * (0.55 + 0.45 * clamp(accuracy, 0, 1)));
}

export function rankFor(v) { let r = RANKS[0]; for (const x of RANKS) if (v >= x.min) r = x; return r; }
export function nextRank(v) { return RANKS.find(x => x.min > v) || null; }

export function median(list) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}
export function mean(list) {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
}
export function stdev(list) {
  if (list.length < 2) return 0;
  const m = mean(list);
  return Math.round(Math.sqrt(list.reduce((a, b) => a + (b - m) ** 2, 0) / (list.length - 1)));
}
export const clamp01 = v => clamp(v, 0, 1);
