# Spot — specification

## 1. What this is
An asynchronous one-on-one football game built from the only football moment
that is genuinely turn-based.

## 2. The shot
Drag from the ball: direction sets placement, length sets power, and the angle
of the final 80 ms of the drag adds curve.
```
target   = (x, y) on the goal plane
power    = 0.45 .. 1.0
curve    = -1 .. 1
```
Power trades against accuracy: above 0.8 a scatter of up to 7% of the goal
width is applied, drawn from the run seed, so the hardest shot is not free.
The ball crosses the line 380–620 ms after the strike depending on power.

## 3. The keeper
The keeper must commit before the strike. Commitment time is `-120 ms` relative
to the strike: the dive direction is locked while the ball is still at the spot.

Against a human keeper the dive is the player's swipe. Against a recorded
keeper it is the recorded swipe. Reach:
```
reach = keeperSpan * (0.52 + 0.48 * min(1, flightTime / 520))
```
A slow shot gives the keeper time to extend; a hard shot does not. A dive in
the right direction is not automatically a save.

## 4. The duel
Five shots and five saves, alternating. Tie goes to sudden death, one each,
until it breaks.

Opponents are recorded runs. For v1 these are generated locally from a seeded
tendency profile — a preferred corner, a committing bias, a reaction spread —
because there is no backend yet. The data shape is identical to what a real
opponent will produce, so switching to real recordings later changes nothing
above the storage layer.

## 5. Scoring
```
metric = goals + saves                      // 0 .. 10
score  = clamp(1000 * (metric - 2) / (9 - 2), 0, 1000)
```
Shown alongside: conversion rate and save rate, separately, because a player is
usually good at one and not the other and the product should say which.

## 6. Daily challenge
`seed = YYYYMMDD`: the same five keepers and the same five shots for everyone,
one attempt. Result card is the 5×5 grid.

## 7. Screens
Home · Shooting · Keeping · Duel result (grid, conversion, save rate) · Stats ·
Settings

## 8. Monetization
Rewarded: one retake in the daily. Interstitial: one per two duels.
Pro: history, tendency breakdown, no ads.

## 9. Analytics
`duel_start {seed}`, `shot {target, power, curve, scored}`,
`save {direction, commitMs, saved}`, `duel_complete {goals, saves}`,
`pb_achieved`, `daily_complete`

## 10. Technical notes
- A recorded run is small: ten events of a dozen floats. Store runs as a flat
  array so the eventual backend is a single table.
- The keeper's commitment must be visible — a tell in the stance 150 ms before
  the dive. Without a tell the shooting half is a coin toss, and a coin toss is
  not a skill game.

## 11. Out of scope for v1
Real-time duels, teams and kits, tournaments, outfield play.
