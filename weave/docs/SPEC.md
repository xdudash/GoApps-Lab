# Weave — specification

## 1. What this is
A one-finger endless dodger whose obstacle sequence is fixed per day, so that
scores are comparable between players.

## 2. Core loop
Hold and drag anywhere on screen; the car follows horizontally with a short
smoothing lag. Traffic descends. Contact ends the run. Distance is the score.

## 3. Traffic generation
Deterministic from the seed, generated as a function of distance travelled
rather than of time — so the sequence is identical regardless of frame rate or
device speed. This is the single most important technical requirement in the
product: if the sequence can differ between devices, the shared daily is a lie.

Every 42 m a formation is emitted:
```
lanes      = 5
blocked    = 1 + floor(difficulty * 2.4)        // 1 .. 3 lanes blocked
offset     = rng() * laneWidth                  // formations are not grid-aligned
speedDelta = (rng() - 0.5) * 0.3                // traffic moves at its own speeds
```
with a guarantee checked at generation time: there is always at least one
continuous path through the next three formations at the player's maximum
lateral speed. A sequence that cannot be survived is rejected and regenerated.

## 4. Difficulty curve
```
difficulty = min(1, distance / 4200)
scroll     = 7.4 + 6.2 * difficulty            // m/s
```
Lateral speed of the car is constant. Difficulty is in the road, never in the
controls.

## 5. Scoring
```
metric = distance                              // m
score  = clamp(1000 * (metric - 250) / (3800 - 250), 0, 1000)
```
Near-misses are counted and shown — passing within 0.4 car widths — because
they are the part of the run that felt good and the player wants them named.

## 6. Daily challenge
`seed = YYYYMMDD`, one attempt, no continues, no rewarded revive. The daily must
stay unbuyable or the ranking is worthless. Result card: distance, near-misses,
and a thin profile of where the run ended on the day's road.

## 7. Screens
Home · Run · Result (distance, near-misses, where others ended) · Stats ·
Settings

## 8. Monetization
Rewarded: one continue, in practice runs only. Interstitial: one per three runs.
Pro: history, skins, no ads. Nothing purchasable affects a daily run.

## 9. Analytics
`run_start {seed, daily}`, `run_end {distance, nearMisses, lane}`,
`pb_achieved`, `daily_complete`, `revive_used`

## 10. Technical notes
- Step the simulation at a fixed 120 Hz accumulator with interpolated rendering.
  A variable step makes the same seed produce different runs on different
  devices, which breaks the product's only claim.
- The generator is pure: `(seed, distanceIndex) -> formation`, with no state, so
  the web and Flutter builds can be tested against each other value by value.

## 11. Out of scope for v1
Power-ups, multiple vehicles with different handling, live multiplayer.
