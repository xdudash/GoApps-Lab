# Halve — Perfect Cut

Cut a shape into two exactly equal halves with one straight swipe. You are
scored on how wrong you were, to two decimal places.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Halve (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.halve`

## What the player does

A shape appears. The player swipes once; the swipe defines an infinite straight
line that cuts the shape. The two resulting areas are measured and the error is
shown as a percentage. Ten shapes per run, no retries inside a run.

There is no timer. The entire product is the judgement of one line.

## Why this product exists

`cutting game` is a large casual search term, and what ranks for it is slicing
fruit and slicing wood — reaction games wearing a cutting costume. None of them
measure the cut. A cut that is scored to a hundredth of a percent is a
different product: it has a real skill ceiling, it produces a number worth
comparing, and it is cheap to build because it is geometry rather than physics.

## Growth

Ten shapes a day, the same ten for everyone, one attempt. The result card is a
row of ten error percentages — compact, comparable, and meaningless to fake.

## Modes

| Mode | What changes |
|---|---|
| **Open** | The shape stays on screen. Ten cuts. |
| **Blind** | The shape shows for a moment, then hides. Cut from memory. |

Each mode keeps its own personal best and its own scoring curve, so a score in
one is never compared against the other.

## Missions

Four missions, written against this game's own numbers rather than a generic
"play ten times". They are checked when a run is scored, completed once, and
listed on the statistics screen.

## Statistics

Score history across runs, best per mode, time played, day streak, dailies
completed and mission progress.

## Advertising

This game owns its advertising logic — `web/js/ads.js`, written for this game
and shared with nothing.

- **Interstitial:** one per 3 finished runs, never before the player has
  finished two, never after a personal best, never during a run.
- **Rewarded:** every cut ranked worst first. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

## Monetization

Rewarded video to see the perfect line drawn over your own on each shape.
Capped interstitial between runs. Pro for the full shape archive and history.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — shape generation, area maths, scoring |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`.
