# Pour — App Store listing

Ready to paste into App Store Connect. Character counts are against Apple's
limits and were checked, not estimated.

## Name (19/30)

```
Pour: Exact Measure
```

**Availability is not verified** — check it before creating the record.

## Subtitle (29/30)

```
Stop the stream on the number
```

## Promotional text (91/170)

```
24 glasses, five modes, and the millisecond you should have let go, shown after every pour.
```

## Keywords (85/100)

```
bartender,pour,timing,precision,bar,drinks,reaction,steady,measure,skill,calm,one tap
```

No spaces after commas — Apple counts them. "Pour" and "exact measure" are
already indexed from the name and subtitle.

## Description

```
Hold to pour. Let go on the number. The glass has no markings.

It sounds simple for about four seconds, which is how long it takes to learn
that the stream keeps running after you let go. Release exactly on the target
and you always overshoot. That tail is the whole game, and every glass has a
different one.

THE MILLISECOND YOU MISSED
After every pour the game tells you how late or early you let go — not roughly,
but to the millisecond, worked out from the same flow curve it just poured.
Nothing teaches the timing faster than being told you were 140 ms late four
times in a row.

TWENTY-FOUR GLASSES
Tumblers, cones, coupes, bulbs, an hourglass, a carafe with a narrow neck. The
shape matters: in a cone the level races at the bottom and crawls at the top,
so the same 180 ml sits somewhere different in every glass. Four chapters,
three stars each, 72 in all — and the thresholds are honest about which glasses
are harder.

FIVE MODES
Classic — eight pours into eight different glasses.
Blind — the glass is covered. Only the stream and the sound are left.
Top Up — the glass already has something in it. The target is the total.
Survival — the margin tightens with every pour. One miss and it is over.
Time Attack — sixty seconds, every pour within eight millilitres counts.

A DAILY SET
Eight pours a day, the same eight for everybody, one attempt.

NO ACCOUNT, NO INTERNET, NO ADS
Nothing is collected, nothing is uploaded, nothing is tracked. It works on a
plane.
```

## What's New (first release)

```
First release. 24 glasses, five modes, a daily set, and the exact millisecond
you should have let go shown after every pour.
```

## Category

- Primary: **Games → Casual**
- Secondary: **Games → Simulation**

## Age rating

**4+.** No alcohol is depicted or named: the liquid is unnamed and the glasses
are measured in millilitres. No violence, no purchases active, no data
collection.

## App privacy — Data Not Collected

| Question | Answer |
| --- | --- |
| Does the app collect data? | **No** |
| Third-party SDKs | None |
| Tracking | None |
| Account required | No |

True of the build as it stands. **Turning AdMob on invalidates every line of
this table.**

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
reachable from the first screen: Play for the five modes, Glasses for the 24
fixed challenges, Records and More for history and settings.

Hold anywhere on the play area to pour and release to stop. The number above
the glass is the target in millilitres; the number below is how far off the
pour landed.

Advertising code is present but switched off (ADS_ENABLED = false). There are
no active in-app purchases; the "Remove ads" button is hidden while ads are off.

Nothing in the app refers to alcohol.
```

## Screenshots

`screenshots/` holds seven at 6.9" (1320×2868) and the same seven at 6.5"
(1242×2688), generated from the real build by `capture.js` and `compose.sh`.
Three are taken mid-run, during a real pour. Regenerate after any interface
change — see `screenshots/README.md`.

## What is still missing before this can be submitted

1. **The name is unverified**, and there is no privacy-policy page yet.
2. **It has never been compiled.** The Xcode project in `../ios` was written by
   hand and has not been opened.
3. **It has never been poured with a thumb.** Hold-and-release timing is the
   whole game, and touch latency on a real phone is not the same as a mouse —
   a release that registers 30 ms late is worth a star.
4. **Nobody outside the team has played it.** See `../../docs/process.md`.

Done since the last pass: the Xcode project exists at `../ios` (a WKWebView
shell, no ads, no network), and the 1024 icon is in its asset catalog — a real
glass from the game, drawn by the game's own vessel code.

## Signing and identifiers

- Bundle id: `com.worldwork.pour` — set in the project, must match the record.
- Target and home-screen name: `Pour`.
- Team: not set in the project. Pick the World Work account in Signing &
  Capabilities on first build.
- `ITSAppUsesNonExemptEncryption` is `false` in `Info.plist`.

## A note on the screenshots

Captured from the real build in a desktop browser, so the type is Inter; on an
iPhone the same build falls back to San Francisco. Everything else is what the
app shows. The pour in shots 2, 3 and 5 is a real one: the capture script holds
the pointer and releases it 26 ms after the ideal moment, and the game measured
the result itself — which is why the verdict reads "+1.8 ml, 38 ms too late"
rather than a round number.
