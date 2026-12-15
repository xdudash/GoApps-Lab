# Halve — Perfect Cut

Cut a shape into two exactly equal halves with one straight swipe. You are
scored on how wrong you were, to two decimal places.

**Status:** web build complete and playable · iOS port not started
**Working title:** Halve (App Store availability not verified)
**Bundle id (proposed):** `com.worldwork.halve`

## What the player does

A shape appears. The player swipes once; the swipe defines an infinite straight
line that cuts the shape. The two resulting areas are measured and the error is
shown as a percentage.

There is no timer in the main modes. The entire product is the judgement of one
line.

## Why this product exists

`cutting game` is a large casual search term, and what ranks for it is slicing
fruit and slicing wood — reaction games wearing a cutting costume. None of them
measure the cut. A cut that is scored to a hundredth of a percent is a
different product: it has a real skill ceiling, it produces a number worth
comparing, and it is cheap to build because it is geometry rather than physics.

## The perfect cut

After every cut the game can draw the line that would have been perfect — at
**the player's own angle**. That matters: for any direction there is exactly
one line that halves a shape, so showing it answers "how far off was I" rather
than "what was the one right answer". It is a binary search on the offset, and
it is exact to twelve decimal places. Switchable in settings.

## Modes

| Mode | What changes |
|---|---|
| **Open** | Ten shapes, in view the whole time. |
| **Blind** | The shape shows for 900 ms, then hides. Cut it from memory. |
| **Thirds** | Cut off exactly one third, not one half. |
| **Survival** | Shapes keep coming and the allowed error keeps shrinking. One bad cut ends it. |
| **Time Attack** | Sixty seconds. Every cut under ten percent counts. |

Each mode keeps its own personal best and its own scoring curve.

## Figures

24 fixed figures in four chapters of six: Plain, Lobed, Pierced, Awkward. A
figure is a family, a seed and a few parameters, so it is the same outline for
every player — which is what makes an error on it worth comparing.

- **Stars.** Three per figure, 72 in total. The thresholds are errors, not
  times: cutting is not a race. Three stars on *Disc* is 0.8%; on *Last Cut*
  it is 3.0%.
- **Chapters unlock on stars** — 6, 16 and 30.
- **Every card draws its own outline**, so the list is shapes, not names.
- Fifteen outline families, all normalised to the same size on screen: the
  difficulty should come from the shape, never from how much of the canvas it
  happens to use.

## Missions

Eight, written against this game's own numbers. Checked when a run is scored,
completed once, listed under More.

## Advertising

This game owns its advertising logic — `web/js/ads.js`, written for this game
and shared with nothing.

- **Interstitial:** one per 3 finished runs, never before the player has
  finished two, never after a personal best, never during a run.
- **Rewarded:** every cut of the run ranked worst first. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — geometry, scoring, progression |
| [`web/`](web/) | Web build — reference implementation, playable |
| `store/` | App Store listing, ASO and screenshots |
| `ios/` | WKWebView shell, never compiled |

## Next step

Prototype gate in `../docs/process.md`: five people outside the team play the
web build.
