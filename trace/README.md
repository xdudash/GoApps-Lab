# Trace — Steady Hand

Follow a line with your finger without leaving it. The line gets narrower and
longer; the clock runs the whole time.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Trace (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.trace`

## What the player does

A path is drawn across the screen. The player puts a finger on the start and
drags to the end. Time counts from the first touch. Every millisecond spent
outside the line is counted separately and added back as a penalty, so leaving
the line is never fatal but always costs.

The skill is the trade-off: go fast and drift, or go clean and lose the clock.

## Why this product exists

`steady hand game` and its variants are a steady casual search term, and
everything that ranks for it is the same buzz-wire clone where touching the
wall ends the run. Ending the run on contact is what makes those games
unpleasant — one slip and the attempt is gone. Scoring drift instead of
punishing it turns the same interaction into something a player can grind
against their own record.

## Growth

One path per day, identical for everyone, one attempt, result card showing the
effective time and the cleanest stretch. A fixed path is directly comparable
between players, which is what makes the shared result worth posting.

## Modes

| Mode | What changes |
|---|---|
| **Classic** | Follow the line; drifting costs time. |
| **Precision** | The narrowest lane and no clock — only drift is scored. |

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
- **Rewarded:** a drift breakdown of the run. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

## Monetization

Rewarded video for a replay of the run with the drift drawn in. Capped
interstitial between runs. Pro for full history and the custom path generator.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — path generation, scoring, progression |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`: five people outside the team play the
web build. Fewer than three starting a second run unprompted means it is dropped.
