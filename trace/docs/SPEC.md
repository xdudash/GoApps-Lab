# Trace — specification

## 1. What this is
A precision-of-movement trainer. One interaction: drag along a path without
leaving it, as fast as you can.

## 2. Core loop
1. A path appears with a start ring and an end ring.
2. The clock starts on the first touch inside the start ring.
3. The finger's distance to the path centreline is measured every frame.
4. The run ends when the finger reaches the end. Lifting the finger pauses for
   300 ms and then voids the run — except in Time Attack and Endless, where it
   only ends the current path and costs 400 ms.

## 3. Path generation
Eleven shapes — serpentine, spiral, wave, zigzag, stair, arcs, orbit, and four
Lissajous figures (eight, knot, ribbon). Each is written in a unit square and
mapped into the play area, so the same seed is the same path on any screen.

The points are smoothed with Catmull-Rom and then **resampled to equal
spacing**, which is what makes progress, drift and ghost replay comparable: one
step along the path is the same distance everywhere.

Length is capped at `(2.4 + d × 1.8)` screen heights. Without the cap the
looping shapes ran six times longer than the straight ones and no single star
target could fairly cover both.

## 4. Scoring
Sampled every frame at `dt` ms:
```
offset   = distance(finger, centreline)
outside  = offset > lane / 2
offTime += outside ? dt : 0
drift   += outside ? (offset - lane/2) * dt : 0
```
Effective time is the metric:
```
effective = totalTime + offTime * 2 + drift * 0.5
```
In Precision the clock is dropped and only the penalty counts. In Time Attack
and Endless the metric is paths cleared, with partial credit for the one in
progress.

Mode scores use a per-mode curve. **Course runs are scored against their own
star targets instead**, so finishing a short course at a stroll cannot hand out
the same 1000 as a hard one.

## 5. Star targets
```
speed  = (0.11 + lane × 0.0115) / pace     px per millisecond
three  = length / speed
two    = three × 1.50
one    = three × 2.40
```
A wider lane allows a faster comfortable pace; `pace` tightens the target on
the later courses in a chapter. Because both length and lane are measured at
the size the path is actually drawn, the target follows the screen.

**These numbers are a judgement, not data.** They were set against what a hand
can reasonably do and need re-calibrating from real runs once the game has
players. That is the first thing to revisit after launch.

## 6. Progression
- 24 courses, four chapters, 72 stars. Chapters open at 6, 16 and 30 stars.
- Classic difficulty follows the player's rank: the lane narrows and the path
  lengthens as the best score rises.
- Endless narrows the lane by 2 px and the drift allowance by 110 ms per path,
  and stops at 25 — a mode a perfect player could play forever is a screensaver.

## 7. Ghosts
A run that beats your time on a course is stored as `{t, f}` samples — the
millisecond and how far along the path the finger was, taken every 50 ms. It is
replayed as a dot. Fractions rather than coordinates, so a ghost recorded on
one screen replays correctly on another.

## 8. Daily challenge
`seed = YYYYMMDD`, one attempt, the same path for everyone.

## 9. Screens
Home · Modes · Run · Result · Courses · Records · More

## 10. Advertising
Rewarded: where the run lost time. Interstitial: one per three runs, never
after a personal best. Off in this build.

## 11. Analytics
`run_start {mode, course, d}`, `run_complete {effective, offTime, drift, stars}`,
`run_void {elapsed}`, `course_star {course, stars}`, `pb_achieved`, `daily_complete`

## 12. Technical notes
- Sample the pointer with `getCoalescedEvents()` where available: a 120 Hz
  display reports several positions per frame and dropping them understates drift.
- Nearest-point search is windowed around the current position, so the finger
  cannot skip a loop by cutting across it.
- The path is one polyline, not Béziers: equal spacing is worth more here than
  an analytic curve.

## 13. Out of scope for v1
Multiplayer, a path editor, replay sharing as video, online leaderboards.
