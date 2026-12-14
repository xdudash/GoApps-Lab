# Halve — Perfect Cut

Cut a shape into two exactly equal halves with one straight swipe. You are
scored on how wrong you were, to two decimal places.

**Status:** web MVP playable · iOS port not started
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
