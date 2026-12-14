# Trace — specification

## 1. What this is
A precision-of-movement trainer. One interaction: drag along a path without
leaving it, as fast as possible.

## 2. Core loop
1. A path appears with a marked start and end.
2. The clock starts on first touch inside the start zone.
3. The player drags. The finger's distance to the path centreline is sampled
   every frame.
4. The run ends when the finger reaches the end zone. Lifting the finger early
   pauses the clock for 300 ms, then voids the run.

## 3. Path generation
Deterministic from the seed. A chain of 6–14 cubic Bézier segments with
C1 continuity at the joins, fitted inside the safe area with a margin of
`width * 1.5`. Rejection rules: no self-intersection, no turn tighter than
`width * 2` radius, total length between 2.5 and 6 screen heights.

Difficulty is a single number `d` from 0 to 1 that drives:
- lane width: `34 - 20d` px at reference scale
- length: `2.5 + 3.5d` screen heights
- curvature: maximum turn rate scales with `d`

## 4. Scoring
Sampled every frame at `dt` ms:
```
offset   = distance(finger, centreline)
outside  = offset > width / 2
offTime += outside ? dt : 0
drift   += outside ? (offset - width/2) * dt : 0
```
Effective time is the metric:
```
effective = totalTime + offTime * 2 + drift * 0.5
score     = clamp(1000 * (ceil - effective) / (ceil - floor), 0, 1000)
```
with `floor` and `ceil` per difficulty band, re-calibrated from real data after
launch. Accuracy for the multiplier is `1 - offTime / totalTime`.

Leaving the line never ends the run. This is the central design decision and
the difference from every buzz-wire clone.

## 5. Progression
Difficulty `d` rises with the player's rank. A run is offered at the band the
rank sits in, with the band above available as a challenge.

## 6. Daily challenge
`seed = YYYYMMDD`, fixed difficulty 0.6, one attempt. Result card: effective
time, percentage of the path kept clean, and a thumbnail of the path with the
drift drawn on it.

## 7. Screens
Home · Run · Result (effective time, clean %, drift replay) · Stats · Settings

## 8. Monetization
Rewarded: drift replay. Interstitial: one per four runs, never after a personal
best. Pro: full history, custom generator.

## 9. Analytics
`run_start {seed, d}`, `run_complete {effective, offTime, drift, d}`,
`run_void {elapsed}`, `pb_achieved`, `daily_complete`

## 10. Technical notes
- Sample the pointer with `getCoalescedEvents()` where available: a 120 Hz
  display reports several positions per frame and dropping them understates drift.
- Distance to a cubic Bézier has no closed form; precompute each segment as a
  polyline of ~200 points at load and measure against segments.
- Render the path once to an offscreen canvas; only the finger trail redraws.

## 11. Out of scope for v1
Multiplayer, path editor, replay sharing as video.
