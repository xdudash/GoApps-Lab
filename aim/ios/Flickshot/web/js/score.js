// Scoring curves and ranks. Values mirror aim/docs/SPEC.md §4.
export const CURVES = {
  gridshot: { key: 'tps',  floor: 0.40, ceil: 2.60, unit: '/s'  },
  flick:    { key: 'ms',   floor: 1400, ceil: 420,  unit: 'ms'  },
  track:    { key: 'pct',  floor: 20,   ceil: 92,   unit: '%'   },
  switch:   { key: 'sps',  floor: 0.35, ceil: 2.20, unit: '/s'  },
  filter:   { key: 'ms',   floor: 900,  ceil: 340,  unit: 'ms'  }
};

export const RANKS = [
  { name: 'BRONZE',      min: 0   },
  { name: 'SILVER',      min: 200 },
  { name: 'GOLD',        min: 350 },
  { name: 'PLATINUM',    min: 500 },
  { name: 'DIAMOND',     min: 650 },
  { name: 'MASTER',      min: 780 },
  { name: 'GRANDMASTER', min: 890 }
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Maps a mode's primary metric onto 0..1000. Works for inverted (ms) curves too. */
export function rawScore(modeId, metric) {
  const c = CURVES[modeId];
  if (!c || !isFinite(metric)) return 0;
  return clamp(Math.round(1000 * (metric - c.floor) / (c.ceil - c.floor)), 0, 1000);
}

/** Accuracy is a multiplier, never a separate score: fast and sloppy loses. */
export function finalScore(modeId, metric, accuracy) {
  const acc = clamp(accuracy || 0, 0, 1);
  return Math.round(rawScore(modeId, metric) * (0.55 + 0.45 * acc));
}

export function rankFor(rating) {
  let r = RANKS[0];
  for (const x of RANKS) if (rating >= x.min) r = x;
  return r;
}

export function nextRank(rating) {
  return RANKS.find(x => x.min > rating) || null;
}

/** Mean of the best score in each mode; an untrained mode counts as zero. */
export function ratingFrom(bests) {
  const ids = Object.keys(CURVES);
  const sum = ids.reduce((a, id) => a + (bests[id] || 0), 0);
  return Math.round(sum / ids.length);
}

export function median(list) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}

export function stdev(list) {
  if (list.length < 2) return 0;
  const m = list.reduce((a, b) => a + b, 0) / list.length;
  return Math.round(Math.sqrt(list.reduce((a, b) => a + (b - m) ** 2, 0) / (list.length - 1)));
}
