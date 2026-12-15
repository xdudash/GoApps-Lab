// The 24 courses, in four chapters of six.
//
// A course is a shape, a difficulty, a lane width and a seed. Because the path
// is built from the seed, a course is the same course for every player on
// every screen — which is what makes a time on it worth comparing.
//
// Star targets are not fixed times. A path drawn on a tall phone is longer in
// pixels than the same path on a short one, so the target is derived from the
// path's own length and lane width at the size it is actually played at.
// `pace` tightens or loosens that target per course.

export const CHAPTERS = [
  { id: 1, name: 'First Steps', note: 'Wide lanes. Learn what drifting costs.', needs: 0 },
  { id: 2, name: 'Curves',      note: 'The line stops going straight.',          needs: 6 },
  { id: 3, name: 'Narrow',      note: 'Half the room, same speed expected.',     needs: 16 },
  { id: 4, name: 'Knots',       note: 'Paths that cross themselves.',            needs: 30 }
];

/** id, name, chapter, shape, difficulty, lane width in px, seed, pace. */
export const COURSES = [
  // 1 — First Steps
  { id: 'c1',  n: 'Opening',     ch: 1, shape: 'serpentine', d: 0.15, lane: 38, seed: 1011, pace: 1.00 },
  { id: 'c2',  n: 'Long Way Up', ch: 1, shape: 'wave',       d: 0.20, lane: 36, seed: 1021, pace: 1.00 },
  { id: 'c3',  n: 'Switchback',  ch: 1, shape: 'zigzag',     d: 0.22, lane: 36, seed: 1031, pace: 1.02 },
  { id: 'c4',  n: 'Step Ladder', ch: 1, shape: 'stair',      d: 0.20, lane: 34, seed: 1041, pace: 1.02 },
  { id: 'c5',  n: 'Half Moons',  ch: 1, shape: 'arcs',       d: 0.25, lane: 34, seed: 1051, pace: 1.04 },
  { id: 'c6',  n: 'Wide Orbit',  ch: 1, shape: 'orbit',      d: 0.22, lane: 34, seed: 1061, pace: 1.04 },

  // 2 — Curves
  { id: 'c7',  n: 'Figure Eight', ch: 2, shape: 'eight',      d: 0.35, lane: 30, seed: 2011, pace: 1.00 },
  { id: 'c8',  n: 'Inward',       ch: 2, shape: 'spiral',     d: 0.35, lane: 30, seed: 2021, pace: 1.02 },
  { id: 'c9',  n: 'Rolling',      ch: 2, shape: 'wave',       d: 0.45, lane: 29, seed: 2031, pace: 1.02 },
  { id: 'c10', n: 'Wobble',       ch: 2, shape: 'orbit',      d: 0.45, lane: 28, seed: 2041, pace: 1.04 },
  { id: 'c11', n: 'Serpent',      ch: 2, shape: 'serpentine', d: 0.50, lane: 28, seed: 2051, pace: 1.04 },
  { id: 'c12', n: 'Crescents',    ch: 2, shape: 'arcs',       d: 0.50, lane: 27, seed: 2061, pace: 1.06 },

  // 3 — Narrow
  { id: 'c13', n: 'Thin Ice',    ch: 3, shape: 'wave',       d: 0.60, lane: 22, seed: 3011, pace: 1.00 },
  { id: 'c14', n: 'Needle',      ch: 3, shape: 'zigzag',     d: 0.62, lane: 21, seed: 3021, pace: 1.02 },
  { id: 'c15', n: 'Tight Spiral',ch: 3, shape: 'spiral',     d: 0.65, lane: 20, seed: 3031, pace: 1.04 },
  { id: 'c16', n: 'Staircase',   ch: 3, shape: 'stair',      d: 0.65, lane: 20, seed: 3041, pace: 1.04 },
  { id: 'c17', n: 'Hairline',    ch: 3, shape: 'serpentine', d: 0.70, lane: 19, seed: 3051, pace: 1.06 },
  { id: 'c18', n: 'Small Orbit', ch: 3, shape: 'orbit',      d: 0.70, lane: 18, seed: 3061, pace: 1.06 },

  // 4 — Knots
  { id: 'c19', n: 'First Knot',  ch: 4, shape: 'knot',       d: 0.75, lane: 18, seed: 4011, pace: 1.00 },
  { id: 'c20', n: 'Ribbon',      ch: 4, shape: 'ribbon',     d: 0.78, lane: 17, seed: 4021, pace: 1.02 },
  { id: 'c21', n: 'Crossing',    ch: 4, shape: 'eight',      d: 0.82, lane: 16, seed: 4031, pace: 1.04 },
  { id: 'c22', n: 'Tangle',      ch: 4, shape: 'knot',       d: 0.88, lane: 15, seed: 4041, pace: 1.06 },
  { id: 'c23', n: 'Silk',        ch: 4, shape: 'ribbon',     d: 0.92, lane: 14, seed: 4051, pace: 1.08 },
  { id: 'c24', n: 'Last Thread', ch: 4, shape: 'spiral',     d: 0.95, lane: 13, seed: 4061, pace: 1.10 },
];

export const courseById = id => COURSES.find(c => c.id === id);
export const coursesIn = ch => COURSES.filter(c => c.ch === ch);

/**
 * Star targets in milliseconds of effective time, derived from the path as it
 * is actually drawn. A wider lane allows a faster comfortable pace.
 * Returns [three, two, one] — three stars is the hardest, so the smallest.
 */
export function starTargets(course, lengthPx, lanePx) {
  const speed = (0.11 + lanePx * 0.0115) / course.pace;   // px per millisecond
  const three = lengthPx / speed;
  return [three, three * 1.50, three * 2.40];
}

/** How many stars an effective time is worth: 0 to 3. */
export function starsFor(effectiveMs, targets) {
  if (!isFinite(effectiveMs)) return 0;
  if (effectiveMs <= targets[0]) return 3;
  if (effectiveMs <= targets[1]) return 2;
  if (effectiveMs <= targets[2]) return 1;
  return 0;
}
