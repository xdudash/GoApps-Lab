# Trace — Steady Hand

Follow a line with your finger without leaving it. The line gets narrower and
longer; the clock runs the whole time. Leaving the line never ends a run — it
costs time. That one decision is the whole design.

**Status:** web build complete and playable · iOS port not started
**Working title:** Trace (App Store availability not verified)
**Bundle id (proposed):** `com.worldwork.trace`

## What the player does

A path is drawn across the screen. The player puts a finger on the start ring
and drags to the end. Time counts from the first touch. Every millisecond spent
outside the line is counted separately and added back as a penalty.

The skill is the trade-off: go fast and drift, or go clean and lose the clock.

## Why this product exists

`steady hand game` and its variants are a steady casual search term, and
everything that ranks for it is the same buzz-wire clone where touching the
wall ends the run. Ending the run on contact is what makes those games
unpleasant — one slip and the attempt is gone. Scoring drift instead of
punishing it turns the same interaction into something a player can grind
against their own record.

## Modes

| Mode | What changes |
|---|---|
| **Classic** | One path. The clock runs and drifting is added to it. Difficulty follows the player's rank. |
| **Precision** | The narrowest lane and no clock at all — only drift is scored. |
| **Time Attack** | Forty-five seconds. Finish as many short paths as possible. |
| **Endless** | Paths keep coming, each narrower than the last, against a drift allowance that shrinks with every one. |

Each mode keeps its own personal best and its own scoring curve, so a score in
one is never compared against another.

## Courses

24 fixed courses in four chapters of six: First Steps, Curves, Narrow, Knots.
A course is a shape, a difficulty, a lane width and a seed, so it is the same
path for every player on every screen — which is what makes a time on it worth
comparing.

- **Stars.** Three per course, 72 in total. The targets are not fixed times:
  they are derived from the path's own length and lane width at the size it is
  actually played at, so a tall phone is not an advantage.
- **Chapters unlock on stars** — 6, 16 and 30.
- **Ghosts.** Beating your own time on a course stores that run. The next
  attempt shows it as a dot moving along the same path, so you can see where
  you were faster. Switchable in settings.
- **Thumbnails.** Every course draws its own path on its card: the list is
  shapes, not names.

## Missions

Eight, written against this game's own numbers rather than a generic "play ten
times". Checked when a run is scored, completed once, listed under More.

## Advertising

This game owns its advertising logic — `web/js/ads.js`, written for this game
and shared with nothing.

- **Interstitial:** one per 3 finished runs, never before the player has
  finished two, never after a personal best, never during a run.
- **Rewarded:** a breakdown of where the run lost time. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — path generation, scoring, progression |
| [`web/`](web/) | Web build — reference implementation, playable |
| `store/` | App Store listing, ASO and screenshots |
| `ios/` | Not started |

## Next step

Prototype gate in `../docs/process.md`: five people outside the team play the
web build. Fewer than three starting a second run unprompted means it is dropped.
