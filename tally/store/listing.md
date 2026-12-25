# Tally — App Store listing

Ready to paste into App Store Connect. Character counts were checked by script
(`python3` `len()` on each field).

## Name (20/30)

```
Tally: Count & Crash
```

Availability of the name is checked when the app record is created.

## Subtitle (29/30)

```
Steer the snake, break blocks
```

## Promotional text (154/170)

```
Drag to steer a line of balls up the lanes. Every numbered block costs that many balls to break — pick the cheap path, grab loose balls, reach the finish.
```

## Keywords (95/100)

```
numbers,balls,arcade,endless,lanes,neon,reflex,math,casual,daily,runner,smash,grow,levels,dodge
```

No spaces after commas. Words already in the name and subtitle are not repeated.

## Description

```
Count, crash, grow.

Drag to steer a line of glowing balls up a five-lane track. Every block has a number, and breaking it costs exactly that many balls — paid one at a time while the number counts down in front of you. Grab loose balls to grow, slide past the blocks you cannot afford, and never run out.

THREE WAYS TO PLAY
Levels — a finish line and up to three stars. Ten tuned by hand, then a new track for every level number, longer and faster as you go.
Endless — no finish, just distance. The track is built just ahead of you, around the balls you have, and gets tougher the farther you count.
Daily track — one track a day, the same for every player.

ALWAYS A WAY THROUGH
Every track has a route through it you can afford. Walls split the lanes, but they always end before the next row.

NINE SNAKES
Ion, Volt, Ember, Orchid, Frost, Pulse, Gold, Aurora and Prism — bought with the coins you earn by playing.

NO ACCOUNT, NO INTERNET, NO ADS
No purchases, no advertising. Nothing is collected, uploaded or tracked. Your progress stays on your device.
```

## What's New

```
First release. Levels, Endless, a daily track and nine snakes.
```

## Category

- Primary: **Games → Arcade**
- Secondary: **Games → Casual**

## Age rating

**4+.** No violence, no user content, no purchases, no data collection.

## App privacy — Data Not Collected

| Question | Answer |
| --- | --- |
| Does the app collect data? | **No** |
| Third-party SDKs | None |
| Tracking | None |
| Account required | No |

## Export compliance

`ITSAppUsesNonExemptEncryption` = `false` (already in Info.plist).

## URLs

- Privacy policy: `https://www.naoberuky.com/dev/privacy/tally.html` — the page is `../privacy.html` in this folder; upload it to that address. Settings in the app links to it.
- Support and marketing: `https://www.naoberuky.com/dev/`

## Review notes

```
No account and no network access. Tap the blue Levels card, touch the screen to start and drag left or right to steer. Running into a numbered block spends that many balls; loose balls add to the count; reach the finish line to complete the level. Coins are earned by playing and spent only on cosmetic snakes; there is no real-money purchase and no advertising in this build.
```

## Bundle id and build

`com.worldwork.tally`, team 6TU82NKL53. Xcode project in `../ios`.

## Screenshots

`screenshots/` holds 5 at 6.9" (1320×2868) and the same 5 at 6.5" (1242×2688),
taken from the real build during real runs. See `screenshots/README.md`.
