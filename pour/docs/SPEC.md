# Pour — specification

## 1. What this is
An estimation trainer. One interaction: hold to pour, release to stop, hit a
target volume you cannot see marked.

## 2. Core loop
1. A target volume is shown as a number.
2. The player presses and holds; liquid flows into the glass.
3. The player releases. The poured volume is measured and the error shown in
   millilitres, signed, so over and under read differently.
4. Eight pours per run.

## 3. The flow model
Flow rate at time `t` since the press, in ml/s:
```
rate(t) = base * ramp(t) * surge(t)
base    = 18 + rng() * 26                  // per pour, from the seed
ramp(t) = 1 - exp(-t / tau),  tau = 120 + rng() * 260   // the stream opens up
surge(t)= 1 + a * sin(2π t / p + φ)        // a = 0 .. 0.35, p = 0.6 .. 1.8 s
```
Volume is the integral of `rate` over the hold, accumulated per frame with the
frame's own `dt` — never with a fixed step, or the result drifts on a 120 Hz
display.

After release, a tail of 90–160 ms keeps dripping at a decaying rate. The tail
is part of the skill: a player who releases exactly on target overshoots.
It is shown honestly from the first pour — the tutorial pour states it.

Difficulty raises `a`, shortens `tau` and widens the `base` spread.

## 4. Scoring
```
error_i    = |poured_i - target_i|                      // ml
meanError  = mean(error_i)
score      = clamp(1000 * (1 - meanError / 24), 0, 1000)
```
A mean error of 24 ml or worse scores zero. Accuracy for the display is
`1 - meanError / target_mean`.

## 5. Daily challenge
`seed = YYYYMMDD`: the same eight targets and the same eight flow curves for
everyone, one attempt.

## 6. Screens
Home · Run (glass, target, poured-so-far hidden) · Result (eight errors, mean)
· Stats · Settings

## 7. Monetization
Rewarded: flow-curve replay of a missed pour. Interstitial: one per four runs.
Pro: history, free-pour practice.

## 8. Analytics
`run_start {seed}`, `pour {target, poured, error, holdMs}`,
`run_complete {meanError}`, `pb_achieved`, `daily_complete`

## 9. Technical notes
- The liquid surface is a single quadratic curve with a meniscus, not a particle
  system; the stream is a tapering path whose width follows `rate(t)`.
- Audio carries most of the feel: filtered noise through a bandpass whose centre
  frequency rises as the glass fills. This is the same technique the studio's
  earlier liquid work used and it is the reason the pour reads as real.
- The poured amount is never displayed during the pour. Showing it turns the
  product into a reaction test and deletes the skill.

## 10. Out of scope for v1
Multiple vessels, cocktails, pouring physics with tilt.
