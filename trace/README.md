# Trace — Steady Hand

Follow a line with your finger without leaving it. The line gets narrower and
longer; the clock runs the whole time.

**Status:** web MVP playable · iOS port not started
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
