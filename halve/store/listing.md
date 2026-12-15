# Halve — App Store listing

Ready to paste into App Store Connect. Character counts are against Apple's
limits and were checked, not estimated.

## Name (18/30)

```
Halve: Perfect Cut
```

**Availability is not verified** — check it before creating the record.

## Subtitle (26/30)

```
Split it dead even, by eye
```

## Promotional text (116/170)

```
24 figures, five modes, and the perfect line shown beside yours after every cut. Scored to a hundredth of a percent.
```

## Keywords (92/100)

```
cut in half,geometry,precision,eye test,shapes,one line,focus,calm,brain,accuracy,swipe,area
```

No spaces after commas — Apple counts them. "Halve" and "perfect cut" are
already indexed from the name and subtitle, so they are not repeated here.

## Description

```
One swipe. Two halves. How close can you get?

A shape appears. You draw a single straight line through it. The game measures
both halves and tells you how wrong you were — to a hundredth of a percent.
That is the whole game, and it is harder and more absorbing than it sounds.

THE PERFECT LINE, AT YOUR ANGLE
After every cut you can see the line that would have been exact — at the angle
you chose, not some unrelated ideal. For any direction through a shape there is
exactly one line that halves it, so this answers the only question worth asking:
how far off were you? Nothing else teaches the eye this quickly.

24 FIGURES
Four chapters, from plain discs to pierced crescents and long awkward bars.
Every figure is the same outline for every player, so a result on one means
something. Three stars each, 72 in all, and the thresholds tighten as the
shapes get harder: 0.8% on the first, 3.0% on the last.

FIVE MODES
Open — ten shapes, in view the whole time.
Blind — the shape shows for a moment, then hides. Cut it from memory.
Thirds — cut off exactly one third, not one half.
Survival — the allowed error shrinks with every shape. One bad cut ends it.
Time Attack — sixty seconds, every cut under ten percent counts.

A DAILY SET
Ten shapes a day, the same ten for everybody, one attempt.

NO ACCOUNT, NO INTERNET, NO ADS
Nothing is collected, nothing is uploaded, nothing is tracked. Your results
live on your device. It works on a plane.
```

## What's New (first release)

```
First release. 24 figures, five modes, a daily set, and the perfect cut shown
beside your own after every swipe.
```

## Category

- Primary: **Games → Puzzle**
- Secondary: **Games → Education**

Education as secondary is honest here: the perfect-line feedback is the point,
and it genuinely trains spatial judgement.

## Age rating

**4+.** No violence, no in-app purchases active, no user content, no data
collection.

## App privacy — Data Not Collected

| Question | Answer |
| --- | --- |
| Does the app collect data? | **No** |
| Third-party SDKs | None |
| Tracking | None |
| Account required | No |

True of the build as it stands. **Turning AdMob on invalidates every line of
this table** — it would then collect identifiers and usage data for
advertising, and need `NSUserTrackingUsageDescription` and an ATT prompt.

## Export compliance

`ITSAppUsesNonExemptEncryption` = `false`.

## Support and marketing URLs

- Support: `https://naoberuky.com/dev`
- Marketing: same
- Privacy policy: required even for "no data collected" — needs a page before
  submission.

## Review notes

```
No account and no network access — the app works offline. Everything is
reachable from the first screen: Play for the five modes, Figures for the 24
fixed shapes, Records and More for history and settings.

Advertising code is present but switched off (ADS_ENABLED = false), so no ads
are shown and no consent is requested. There are no active in-app purchases;
the "Remove ads" button is hidden while ads are off.

The game is one gesture: swipe across the shape to cut it. The percentage shown
is the measured difference between the two areas.
```

## Screenshots

`screenshots/` holds seven at 6.9" (1320×2868) and the same seven at 6.5"
(1242×2688), generated from the real build by `capture.js` and `compose.sh`.
Two of them are taken mid-run, with a real cut on screen. Regenerate after any
interface change — see `screenshots/README.md`.

## What is still missing before this can be submitted

1. **The name is unverified**, and there is no privacy-policy page yet.
2. **It has never been compiled.** The Xcode project in `../ios` was written by
   hand and has not been opened.
3. **It has never been played with a finger.** A mouse draws a cleaner line
   than a thumb, and the star thresholds were set with a mouse. The first week
   of real play should re-check them.
4. **Nobody outside the team has played it.** See `../../docs/process.md`.

Done since the last pass: the Xcode project exists at `../ios` (a WKWebView
shell, no ads, no network), and the 1024 icon is in its asset catalog — a real
figure from the game, cut along its own perfect line.

## Signing and identifiers

- Bundle id: `com.worldwork.halve` — set in the project, must match the record.
- Target and home-screen name: `Halve`.
- Team: not set in the project. Pick the World Work account in Signing &
  Capabilities on first build.
- `ITSAppUsesNonExemptEncryption` is `false` in `Info.plist`.

## A note on the screenshots

Captured from the real build in a desktop browser, so the type is Inter; on an
iPhone the same build falls back to San Francisco. Everything else — layout,
colours, percentages, stars — is what the app shows. The cut in shots 2, 3 and
5 is a real swipe aimed close to the perfect line; the game measured it like
any other.
