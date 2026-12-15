// The 24 challenges, in four chapters of six.
//
// A challenge is a glass, a capacity, a target and a flow seed — so it is the
// same pour for every player. Star thresholds are in millilitres, and they are
// not the same everywhere: hitting 180 ml in a cone is harder than in a
// tumbler, and the thresholds say so.

export const CHAPTERS = [
  { id: 1, name: 'Straight',  note: 'Glasses whose level rises evenly. Learn the tail.',      needs: 0 },
  { id: 2, name: 'Tapered',   note: 'Cones. The same millilitre is a different height.',      needs: 6 },
  { id: 3, name: 'Curved',    note: 'Bowls and bulbs, where the level races and then crawls.', needs: 16 },
  { id: 4, name: 'Difficult', note: 'Narrow necks, fast flow, awkward numbers.',              needs: 30 }
];

/** id, name, chapter, glass, capacity in ml, target in ml, flow seed, 3-star error in ml. */
export const CHALLENGES = [
  { id: 'p1',  n: 'First Glass', ch: 1, v: 'tumbler', cap: 330, target: 150, seed: 611, star: 3.0 },
  { id: 'p2',  n: 'Half Pint',   ch: 1, v: 'tumbler', cap: 480, target: 240, seed: 612, star: 3.5 },
  { id: 'p3',  n: 'Short One',   ch: 1, v: 'shot',    cap: 60,  target: 40,  seed: 613, star: 1.6 },
  { id: 'p4',  n: 'Tall Water',  ch: 1, v: 'flute',   cap: 220, target: 165, seed: 614, star: 2.6 },
  { id: 'p5',  n: 'Two Thirds',  ch: 1, v: 'tumbler', cap: 300, target: 200, seed: 615, star: 3.0 },
  { id: 'p6',  n: 'Brim',        ch: 1, v: 'tumbler', cap: 250, target: 235, seed: 616, star: 3.2 },

  { id: 'p7',  n: 'Cone',        ch: 2, v: 'taper',   cap: 320, target: 180, seed: 621, star: 3.4 },
  { id: 'p8',  n: 'Upside Down', ch: 2, v: 'vase',    cap: 300, target: 120, seed: 622, star: 3.4 },
  { id: 'p9',  n: 'Wide Mouth',  ch: 2, v: 'taper',   cap: 400, target: 310, seed: 623, star: 4.0 },
  { id: 'p10', n: 'Narrow Neck', ch: 2, v: 'vase',    cap: 350, target: 290, seed: 624, star: 4.2 },
  { id: 'p11', n: 'Quarter',     ch: 2, v: 'taper',   cap: 440, target: 110, seed: 625, star: 3.6 },
  { id: 'p12', n: 'Nearly Full', ch: 2, v: 'vase',    cap: 280, target: 265, seed: 626, star: 3.8 },

  { id: 'p13', n: 'Coupe',       ch: 3, v: 'coupe',   cap: 240, target: 140, seed: 631, star: 4.0 },
  { id: 'p14', n: 'Round Base',  ch: 3, v: 'bulb',    cap: 360, target: 200, seed: 632, star: 4.4 },
  { id: 'p15', n: 'Shallow',     ch: 3, v: 'coupe',   cap: 200, target: 60,  seed: 633, star: 3.2 },
  { id: 'p16', n: 'Belly',       ch: 3, v: 'bulb',    cap: 420, target: 330, seed: 634, star: 4.8 },
  { id: 'p17', n: 'Waist',       ch: 3, v: 'hourglass', cap: 330, target: 165, seed: 635, star: 4.6 },
  { id: 'p18', n: 'Decanter',    ch: 3, v: 'carafe',  cap: 500, target: 300, seed: 636, star: 5.0 },

  { id: 'p19', n: 'Fast Pour',   ch: 4, v: 'tumbler', cap: 400, target: 175, seed: 641, star: 4.6 },
  { id: 'p20', n: 'Thin Column', ch: 4, v: 'flute',   cap: 260, target: 95,  seed: 642, star: 3.2 },
  { id: 'p21', n: 'Odd Number',  ch: 4, v: 'taper',   cap: 380, target: 237, seed: 643, star: 4.8 },
  { id: 'p22', n: 'Long Neck',   ch: 4, v: 'carafe',  cap: 620, target: 540, seed: 644, star: 6.0 },
  { id: 'p23', n: 'Pinch',       ch: 4, v: 'hourglass', cap: 300, target: 150, seed: 645, star: 4.4 },
  { id: 'p24', n: 'Last Call',   ch: 4, v: 'bulb',    cap: 480, target: 455, seed: 646, star: 6.5 }
];

export const challengeById = id => CHALLENGES.find(c => c.id === id);
export const challengesIn = ch => CHALLENGES.filter(c => c.ch === ch);

/** [three, two, one] in millilitres. */
export const starTargets = ch => [ch.star, ch.star * 2.6, ch.star * 6];

export function starsFor(err, t) {
  if (!isFinite(err)) return 0;
  if (err <= t[0]) return 3;
  if (err <= t[1]) return 2;
  if (err <= t[2]) return 1;
  return 0;
}
