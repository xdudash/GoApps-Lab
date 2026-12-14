# Halve — specification

## 1. What this is
A judgement trainer. One interaction: a single straight cut that should split a
shape into equal areas.

## 2. Core loop
1. A shape is drawn, centred, filling about 60% of the play area.
2. The player drags; a live line follows the drag and the shape previews split.
3. On release the line is fixed, the two areas are computed, the error is shown
   with the perfect line revealed only if the player pays for it.
4. Ten shapes per run.

## 3. Shape generation
Deterministic from the seed. Four families, difficulty rising through the run:
- **Convex** — 5–9 vertices on a jittered circle
- **Concave** — the same with 1–3 vertices pulled inward past the hull
- **Compound** — two overlapping convex shapes unioned
- **Pierced** — a convex shape with one convex hole

All shapes are stored as polygon rings (outer ring plus optional hole rings),
so every later computation is polygon maths with no curves.

## 4. The maths
Area of a ring by the shoelace formula; a hole contributes negative area.
A cut is a line `(p, dir)`; each ring is clipped against the two half-planes by
Sutherland–Hodgman, giving two polygon sets. Then:
```
error = |A_left - A_right| / (A_left + A_right)      // 0 .. 1
```
For a pierced shape the hole is clipped alongside the outer ring and subtracted
from whichever side it falls in — a cut through a hole is the interesting case
and must be handled exactly, not approximated.

The perfect line is not unique: for any convex shape there is a line through
the centroid in every direction that bisects it. The reference line used for
the reveal is the bisector nearest in angle to the player's cut, found by
bisection on the offset at the player's angle — so the reveal shows how far
the line was from being right, not a different line entirely.

## 5. Scoring
Per shape:
```
shapeScore = clamp(1000 * (1 - error / 0.12), 0, 1000)
```
An error of 12% or worse scores zero; 0% scores 1000. Run score is the mean of
the ten, with no accuracy multiplier — the error already is the accuracy.

## 6. Daily challenge
`seed = YYYYMMDD`, one attempt, the same ten shapes for everyone. Result card:
mean error, best single cut, and a strip of ten bars sized by error.

## 7. Screens
Home · Run · Result (ten errors, mean, best) · Stats · Settings

## 8. Monetization
Rewarded: reveal the reference line on all ten shapes. Interstitial: one per
four runs. Pro: shape archive, full history, free reveals.

## 9. Analytics
`run_start {seed}`, `shape_cut {family, error, angle}`, `run_complete {mean}`,
`pb_achieved`, `daily_complete`

## 10. Technical notes
- All geometry in a normalised unit box, scaled at draw time; the score must not
  depend on screen size.
- Clip with doubles; a float32 path loses precision exactly where the score is
  decided.
- The live preview re-clips on every pointer move — cheap at these vertex counts,
  and the instant feedback is most of the feel.

## 11. Out of scope for v1
Curved cuts, multiple cuts, multiplayer.
