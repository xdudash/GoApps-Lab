# Pour — specification

## 1. What this is
A timing game with one interaction: hold to pour, release to stop, land on the
target volume.

## 2. Core loop
1. A target in millilitres is shown above an empty glass.
2. The player holds anywhere. The flow starts from zero and ramps.
3. On release the stream decays over the tail, still adding volume.
4. The result is shown: millilitres over or under, and how many milliseconds
   late or early the release was.
5. After about a second the next glass arrives.

## 3. Flow
```
rate(t) = base · (1 - e^(-t/tau)) · (1 + amp · sin(2π t / period + phase))
```
`base` follows the target — `clamp(target / 2.6, 26, 170)` ml/s with a ±15%
spread — so a pour takes two or three seconds whether it is 40 ml or 540. A
fixed rate made the large glasses a nine-second hold, which is a chore rather
than a game.

The tail after release runs 90–200 ms, decaying linearly, and adds
`rate(release) · tail / 2000` millilitres. Releasing on the number is always
too late, and that is the central fact of the game.

## 4. Glasses
A glass is `radius(y)` for y from 0 at the base to 1 at the rim. Volume is the
solid of revolution, sliced 240 ways into a cumulative table; `levelFor(volume)`
is a binary search in that table and `volumeAt(level)` interpolates it. Nine
profiles: tumbler, taper, vase, flute, coupe, bulb, hourglass, carafe, shot.

This is what stops the game being a stopwatch: in a cone the level races at the
bottom and crawls at the top, so the player has to read the shape too.

## 5. The ideal release
`idealRelease` steps the same curve the game pours at 4 ms resolution and
returns the first moment where `poured + tail` reaches the target. The game
reports the difference from the player's actual release. It is the game's own
arithmetic, not an approximation of it.

## 6. Scoring
Per-mode curves over the metric — mean error in millilitres for Classic, Blind
and Top Up, pours cleared for Survival and Time Attack.

**Challenges are scored against their own thresholds**, because 40 ml into a
shot glass and 540 into a carafe are not the same task.

```
three = challenge.star ml      (3.0 on First Glass, 6.5 on Last Call)
two   = three × 2.6
one   = three × 6
```

## 7. Progression
- 24 challenges, four chapters, 72 stars. Chapters open at 6, 16 and 30.
- Survival starts with 14 ml allowed and tightens by 1 ml a pour, floor 2 ml.
- In the endless modes the glass pool widens with the pour index, and the flow
  gets harder: a shorter ramp, a bigger surge, a longer tail.

## 8. Daily set
`seed = YYYYMMDD`, eight pours, one attempt, the same eight for everyone.

## 9. Screens
Home · Modes · Run · Result · Glasses · Records · More

## 10. Advertising
Rewarded: the flow curve behind every pour. Interstitial: one per four runs,
never after a personal best. Off in this build.

## 11. Analytics
`run_start {mode, challenge}`, `pour {target, glass, error, offBy, base}`,
`run_complete {metric, mean, best}`, `challenge_star {challenge, stars}`,
`pb_achieved`, `daily_complete`

## 12. Technical notes
- The target line is drawn only after the pour. Drawing it during would turn a
  timing game into a tracing game.
- Overflow past 108% of capacity ends the pour on its own: the question has
  already been answered.
- The liquid is clipped to the glass path, so the surface narrows correctly in
  a cone without any extra maths.

## 13. Out of scope for v1
Named drinks, recipes with several ingredients, tilting the phone, multiplayer.
