# Halve — specification

## 1. What this is
A judgement trainer. One interaction: a single straight swipe that should split
a shape into two equal areas.

## 2. Core loop
1. A shape appears, centred, scaled to a fixed radius.
2. The player swipes. The swipe defines an infinite line, drawn live so the
   angle is readable before release. A swipe shorter than 26 px is a tap and is
   ignored.
3. The two areas are measured and the error is shown, with the halves shaded
   along the cut so the number has a picture beside it.
4. After 950 ms the next shape arrives.

## 3. Geometry
All polygons. Shoelace for area, Sutherland-Hodgman for clipping against the
half-planes of the cut. Holes are rings wound the other way and are subtracted
from whichever side they fall on.

```
error = |left/(left+right) - ratio| / max(ratio, 1-ratio)
```
`ratio` is 0.5 everywhere except Thirds, where it is 1/3. Dividing by the larger
share keeps the error on a 0..1 scale in both cases.

Every figure's outline is scaled so its bounding radius is the same, so no
shape is harder merely for being drawn small.

## 4. The perfect cut
For any direction there is exactly one line that splits a shape in the required
ratio. `perfectParallel` finds it by 40 halvings of the offset along the cut's
normal — exact to about 1e-12 — and the game draws it beside the player's cut.

This is the single most instructive thing in the game, and it is honest: it
compares the player against the best line *at the angle they chose*, not
against an unrelated ideal.

## 5. Shape families
Fifteen: convex, blob, egg, drop, bar, lobed, star, fan, hook, pierced, ring,
twin, crescent, sieve, dumbbell. Each takes its parameters from the seed, so
two figures of the same family are not the same figure.

In the endless modes the family pool widens with the shape index: the first
three are from the plain six, then eleven, then all fifteen.

## 6. Scoring
Mode scores use a per-mode curve over the metric — mean error in Open, Blind
and Thirds, shapes cleared in Survival and Time Attack.

**Figures are scored against their own star thresholds**, because a plain disc
and a pierced crescent are not the same task and should not pay the same.

```
three = fig.star %          (0.8% on Disc, 3.0% on Last Cut)
two   = three × 2.6
one   = three × 6
```

## 7. Progression
- 24 figures, four chapters, 72 stars. Chapters open at 6, 16 and 30.
- Survival starts with 12% allowed and tightens by 0.7 points a shape, to a
  floor of 1%.

## 8. Daily set
`seed = YYYYMMDD`, ten shapes, one attempt, the same ten for everyone.

## 9. Screens
Home · Modes · Run · Result · Figures · Records · More

## 10. Advertising
Rewarded: every cut ranked worst first. Interstitial: one per three runs, never
after a personal best. Off in this build.

## 11. Analytics
`run_start {mode, figure}`, `cut {error, ratio, family}`,
`run_complete {metric, mean, best, worst}`, `figure_star {figure, stars}`,
`pb_achieved`, `daily_complete`

## 12. Technical notes
- The aiming line is drawn 2400 px past both ends so the angle, not the swipe
  length, is what the player reads.
- The verdict shading is clipped to the shape with `evenodd`, so holes stay
  holes while the halves are tinted.
- There is no per-frame state: the game has no `update` step at all, and the
  shell treats that hook as optional rather than being handed an empty one.

## 13. Out of scope for v1
Curved cuts, multiple cuts per shape, multiplayer, online boards.
