# Trap — specification

## 1. What this is
A lead-and-timing trainer in the shape of trap shooting.

## 2. Core loop
1. The player taps **Call**.
2. After 200–900 ms the clay launches from the house.
3. The clay flies a ballistic arc across the view.
4. A tap fires. A pattern is placed at the tap point and exists for 80 ms.
5. The clay breaks if any part of it is inside the pattern during those frames.
6. Two shots are allowed per clay, as in the sport. 25 clays per round.

## 3. The launch model
Deterministic from the seed. Per clay:
```
angle    = stationAngle + (rng() - 0.5) * spread   // spread 34° at station 3
speed    = 0.82 + rng() * 0.22                     // screen widths per second
rise     = 0.3 + rng() * 0.25
```
Position follows a parabola with constant horizontal speed and gravity chosen
so the clay leaves the view in 1.4–2.2 s. The clay shrinks with distance, which
is what makes the later part of the flight hard.

## 4. The shot model
```
patternRadius = 26 + 42 * (flightTime / maxFlight)   // the pattern opens up
```
A shot fired early is tight and must be accurate; a shot fired late is forgiving
but the clay is small and far. That trade-off is the whole skill, and it is
stated in the one-line rules rather than left to be discovered.

A second shot at the same clay has the pattern radius but scores as a
second-barrel break, shown separately on the card.

## 5. Scoring
```
broken      = clays broken out of 25
firstBarrel = broken on the first shot
metric      = broken + firstBarrel * 0.2          // rewards the clean break
score       = clamp(1000 * (metric - 4) / (28 - 4), 0, 1000)
```
Mean time-to-break is recorded and shown but does not enter the score — speed
is not the sport.

## 6. Daily challenge
`seed = YYYYMMDD`: the same 25 launches for everyone, one round, one attempt.

## 7. Screens
Home · Round (call button, shell counter, station indicator) · Result (25-cell
scorecard, first-barrel count, mean break time) · Stats · Settings

## 8. Monetization
Rewarded: shot map. Interstitial: one per two rounds — a round is long.
Pro: history, single-station practice.

## 9. Analytics
`round_start {seed}`, `clay {station, broken, barrel, leadError, timeMs}`,
`round_complete {broken, firstBarrel}`, `pb_achieved`, `daily_complete`

## 10. Technical notes
- Record the lead error per shot — the signed distance between the tap and the
  clay's position at the shot instant, projected on the flight direction. It is
  the one number that tells a player what to change, and it drives the whole
  statistics screen.
- The pattern must be drawn at the tap point immediately on `pointerdown`, before
  hit resolution: feedback first, truth one frame later.

## 11. Out of scope for v1
Skeet and sporting layouts, wind, gun fitting, multiplayer.
