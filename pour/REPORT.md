# Pour — status report

Date: 15 December 2026 · Repo: `xdudash/GoApps-Lab`

## What it is

A timing game for iPhone and iPad. Hold to pour, release on the number. The
glass has no markings, the flow is never the same twice, and the stream keeps
running after the release.

App Store name: **Pour: Exact Measure**. Bundle id `com.worldwork.pour`.

## Where it stands

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Plays start to finish, no console errors. |
| Content | 24 challenges in 4 chapters, 9 glass profiles, 72 stars. |
| Modes | Classic, Blind, Top Up, Survival, Time Attack, plus a daily set. |
| Teaching | How many milliseconds late or early the release was, after every pour. |
| Progression | Stars, chapter unlocks at 6/16/30, 8 missions, day streak, best pour per glass. |
| Interface | The studio's visual language, violet-led, with a Glasses tab and thresholds in millilitres on the result. |
| Ads | Code present, switched off (`ADS_ENABLED = false`), test unit ids only. |
| iOS app (`ios/`) | Xcode project — a WKWebView shell, never compiled. |
| App icon | 1024×1024, no alpha — a real glass drawn by the game's own vessel code. |
| Store listing (`store/listing.md`) | Name, subtitle, keywords, description, privacy answers, review notes — limits checked. |
| Screenshots (`store/screenshots/`) | 7 captions, 6.9" and 6.5", three taken during a real pour. |

## What is actually blocking submission

1. **It has never been compiled.** The Xcode project was written by hand.
2. **It has never been poured with a thumb.** This game is more sensitive to
   touch latency than anything else in the studio: the entire score is the
   moment between `pointerdown` and `pointerup`, and 30 ms of system delay is
   worth a star.
3. **Nobody outside the team has played it**, the name is unchecked, and there
   is no privacy-policy page.

## Decisions worth remembering

- **The tail is the game.** The stream keeps running after release, so letting
  go on the number always overshoots. Remove that and the game is a stopwatch.
- **The flow rate follows the target.** Before this, 540 ml into the carafe was
  a nine-second hold and 40 ml into a shot glass was under two. Now every pour
  is two to three seconds, whatever the glass.
- **Glasses are profiles, not rectangles.** `radius(y)` plus a 240-slice volume
  table means the level rises unevenly in a cone or a bowl, which is the second
  thing the player has to read.
- **The target line is shown only afterwards.** During the pour it would turn a
  timing game into a tracing game.
- **Challenges are scored against their own thresholds**, because 40 ml into a
  shot and 540 into a carafe are not the same task.
- **The "ms too late" number is the game's own arithmetic**, stepping the same
  curve it poured. It is not a model of the game, it is the game.

## Two bugs worth not repeating

The shell called `GAME.move` on every pointer move. Pour has no `move` — it
does not care where the finger is, only that it is down — so every drag threw.
Both optional hooks, `update` and `move`, are now treated as optional rather
than assumed.

The screenshot script released the pointer by sleeping for the remaining time
after taking a mid-pour screenshot. A screenshot at 3× takes a few hundred
milliseconds, and those landed inside the pour: a 26 ms miss was captured as
472 ms. It now waits on the game's own clock instead of a sleep.

## How to ship it

```
cd pour/ios && ./sync-web.sh && open Pour.xcodeproj
```

Set the team, run on a device, pour a few glasses with a thumb, then Archive →
Distribute. Listing text and screenshots are ready. Steps in `ios/README.md`.

## If it comes back to development

1. Re-check the star thresholds against touch input. Everything else here was
   measured; those were judged.
2. Sound is doing more work in this game than in any other — Blind is unplayable
   without it. It deserves a pass with a real audio ear.
3. A two-glass mode (split one pour between two targets) is the obvious next
   mechanic and needs no new art.
