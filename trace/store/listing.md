# Trace — App Store listing

Everything here is ready to paste into App Store Connect. Character counts are
against Apple's limits and were checked, not estimated.

## Name (26/30)

```
Steadyline: Trace the Line
```

"Trace" alone is almost certainly taken; `Steadyline` carries the search term
in the subtitle instead. **Availability is not verified** — check it before
creating the record.

## Subtitle (29/30)

```
One wobble costs you a second
```

## Promotional text (113/170)

```
24 courses, four modes and a ghost of your own best run. Leaving the line never ends it — it only costs you time.
```

## Keywords (97/100)

```
steady hand,line trace,precision,one line,finger,maze,focus,calm,reflex,skill,time trial,accuracy
```

No spaces after commas — Apple counts them. The app name and subtitle are
already indexed, so "steadyline", "trace" and "line" are not repeated here.

## Description

```
Put a finger on the ring. Follow the line to the other end. Don't leave it.

Every other steady-hand game ends your run the moment you touch the wall. One
slip and the attempt is gone, and the game stops being about skill and starts
being about luck. Steadyline never does that. Drifting off the line costs you
time — and the time it costs is counted to the millisecond, added to your clock
and shown to you at the end. You always finish. You just finish slower.

24 COURSES
Four chapters of six, from wide lanes to paths that cross themselves. Every
course is the same path for every player, so a time on it means something.
Three stars each, 72 in all, and the later chapters open as you collect them.

RACE YOUR OWN GHOST
Beat your time on a course and that run is kept. Your next attempt shows it as
a dot moving along the same path — so you can see, exactly, where you used to
be faster.

FOUR MODES
Classic — one path, the clock running, difficulty rising with your rank.
Precision — the narrowest lane, no clock at all. Only the wobble is scored.
Time Attack — forty-five seconds, as many short paths as you can finish.
Endless — paths that keep coming and keep narrowing, against a drift allowance
that shrinks with every one.

A DAILY PATH
One path a day, the same one for everybody, one attempt.

NO ACCOUNT, NO INTERNET, NO ADS
Nothing is collected, nothing is uploaded, nothing is tracked. Your times, your
stars and your ghosts live on your device. It works on a plane.
```

## What's New (first release)

```
First release. 24 courses, four modes, a daily path, and a ghost of your own
best run on every course you have beaten.
```

## Category

- Primary: **Games → Puzzle**
- Secondary: **Games → Casual**

Puzzle rather than Action: the game rewards care rather than speed of reaction,
and the puzzle charts are where "one line" and "maze" traffic sits.

## Age rating

**4+.** No violence, no in-app purchases active, no user content, no web views
to anywhere, no data collection.

## App privacy — Data Not Collected

| Question | Answer |
| --- | --- |
| Does the app collect data? | **No** |
| Third-party SDKs | None |
| Tracking | None |
| Account required | No |

This is true of the build as it stands. **Turning AdMob on invalidates every
line of this table** — it would then collect identifiers and usage data for
advertising, and need `NSUserTrackingUsageDescription` and an ATT prompt. Do
not submit with ads on and this table unchanged.

## Export compliance

`ITSAppUsesNonExemptEncryption` = `false`. No encryption beyond what the system
provides, and nothing is sent anywhere.

## Support and marketing URLs

- Support: `https://naoberuky.com/dev`
- Marketing: same
- Privacy policy: required even for "no data collected" — needs a page before
  submission.

## Review notes

```
No account and no network access — the app works offline. Everything the
reviewer needs is reachable from the first screen: Play for the modes, Courses
for the 24 fixed paths, Records and More for history and settings.

Advertising code is present but switched off (ADS_ENABLED = false), so no ads
are shown and no consent is requested. There are no active in-app purchases;
the "Remove ads" button is hidden while ads are off.

The game is one drag gesture: hold a finger on the start ring and follow the
line. Leaving the line does not end the run.
```

## Screenshots

`screenshots/` holds seven at 6.9" (1320×2868) and the same seven at 6.5"
(1242×2688), generated from the real build by `capture.js` and `compose.sh`.
Regenerate them after any interface change — see `screenshots/README.md`.

## What is still missing before this can be submitted

1. **The name is unverified.** "Steadyline" has not been checked for
   availability or trademark conflict. Check it before creating the record.
2. **No privacy-policy page.** Apple requires a URL even when the answer to
   every data question is "no".
3. **Star targets are a judgement, not data.** They were set against what a
   hand can reasonably do, and no hand has tested them. The first week of real
   runs should re-calibrate them — see `../docs/SPEC.md` §5.
4. **Nobody outside the team has played it**, and it has never run on a real
   device. The whole game is one drag gesture; a trackpad proves nothing about
   a thumb.

Done since the last pass: the Xcode project exists at `../ios` (a WKWebView
shell, no ads, no network), and the 1024 icon is in its asset catalog — drawn
by the game's own path generator, so the icon is a real path from the game.

## Signing and identifiers

- Bundle id: `com.worldwork.trace` — set in the project, must match the record.
- Target and home-screen name: `Steadyline`.
- Team: not set in the project. Pick the World Work account in Signing &
  Capabilities on first build.
- `ITSAppUsesNonExemptEncryption` is `false` in `Info.plist`.

## A note on the screenshots

They were captured from the real build in a desktop browser, so the type is
Inter; on an iPhone the same build falls back to San Francisco. Everything
else — layout, colours, times, stars — is what the app shows, and two of the
seven were taken mid-run with the pointer actually on the line.
