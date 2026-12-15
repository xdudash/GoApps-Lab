// The glasses.
//
// A glass is a profile: its radius at every height. That one idea is what
// makes this game more than a timer — in a cone or a coupe the level does not
// rise evenly, so the same 180 ml sits at a different height in every glass
// and the player has to read the shape, not count seconds.
//
// Volume is computed by slicing the solid of revolution, which is exact
// enough at 240 slices that the level and the volume never disagree on screen.

const SLICES = 240;

/** radius(y) for y from 0 (base) to 1 (rim), in units of the widest radius. */
const PROFILES = {
  tumbler:  y => 0.93 + 0.07 * y,                       // a touch narrower at the base
  taper:    y => 0.62 + 0.38 * y,                       // narrow base, wide rim
  vase:     y => 1.00 - 0.34 * y,                       // wide base, narrow rim
  flute:    y => 0.42 + 0.20 * y,                       // tall and thin throughout
  coupe:    y => Math.sqrt(Math.max(0.02, 1 - (1 - y) * (1 - y) * 0.96)),
  bulb:     y => 0.52 + 0.48 * Math.sin(Math.PI * Math.min(1, y * 1.05)),
  hourglass: y => 0.55 + 0.45 * Math.abs(Math.cos(Math.PI * y)),
  carafe:   y => y < 0.68 ? 1 : 1 - 0.58 * ((y - 0.68) / 0.32),
  shot:     y => 0.88 + 0.12 * y
};

export const VESSEL_NAMES = Object.keys(PROFILES);

/**
 * Builds a glass: its profile, its capacity in millilitres, and the tables
 * that turn a volume into a level and back.
 */
export function makeVessel(kind, capacity) {
  const f = PROFILES[kind] || PROFILES.tumbler;
  const r = [], cum = [0];
  let total = 0;
  for (let i = 0; i < SLICES; i++) {
    const y = (i + 0.5) / SLICES;
    const rad = Math.max(0.02, f(y));
    r.push(rad);
    total += rad * rad;                       // π and the slice height cancel below
    cum.push(total);
  }
  // cum is now proportional to volume; normalise it to the capacity
  const k = capacity / total;
  for (let i = 0; i < cum.length; i++) cum[i] *= k;

  return {
    kind, capacity,
    /** radius at height y, 0..1 */
    radius: y => Math.max(0.02, f(Math.max(0, Math.min(1, y)))),
    /** the height 0..1 at which `volume` millilitres sit */
    levelFor(volume) {
      if (volume <= 0) return 0;
      if (volume >= capacity) return 1;
      let lo = 0, hi = SLICES;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < volume) lo = mid; else hi = mid;
      }
      const span = cum[hi] - cum[lo] || 1;
      return (lo + (volume - cum[lo]) / span) / SLICES;
    },
    /** the millilitres below height y */
    volumeAt(y) {
      const t = Math.max(0, Math.min(1, y)) * SLICES;
      const i = Math.min(SLICES - 1, Math.floor(t));
      const span = cum[i + 1] - cum[i];
      return cum[i] + span * (t - i);
    }
  };
}

/**
 * Traces the glass's outline into a canvas path, bottom-left round the rim and
 * back. `box` is where the glass is drawn: x, y (top), w, h.
 */
export function glassPath(c, v, box, inset = 0) {
  const steps = 60;
  const halfW = box.w / 2 - inset;
  const cx = box.x + box.w / 2;
  const Y = y => box.y + box.h - y * (box.h - inset * 2) - inset;
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const y = i / steps;
    const x = cx - v.radius(y) * halfW;
    i ? c.lineTo(x, Y(y)) : c.moveTo(x, Y(y));
  }
  for (let i = steps; i >= 0; i--) {
    const y = i / steps;
    c.lineTo(cx + v.radius(y) * halfW, Y(y));
  }
  c.closePath();
}

/** The y pixel of a level, for drawing the surface and the target line. */
export const levelY = (v, box, level) => box.y + box.h - level * box.h;

/** Half-width in pixels at a level. */
export const halfWidthAt = (v, box, level) => v.radius(level) * box.w / 2;
