# Pour — Exact Measure

Fill the glass to exactly the amount asked for. No markings, no second attempt,
and the flow is never quite the same twice.

**Status:** web MVP playable · iOS port not started
**Working title:** Pour (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.pour`

## What the player does

A target is given — 180 ml, say. The player holds to pour and releases to stop.
The glass has no scale on it. The flow rate is set per pour and is not constant:
it ramps, and sometimes it surges. The player has to read the stream, not count
seconds.

Eight pours per run, scored on the average error in millilitres.

## Why this product exists

`perfect pour` and bartending-practice searches are a real if modest niche, and
the mechanic has a property most casual mechanics lack: it is immediately
legible. A person understands the task in one second and can tell exactly how
badly they did. That makes it unusually good at the thing that actually matters
in the first ten seconds.

It is also the cheapest on the approved list to build, which is why it is worth
having in the queue as a two-day proof of the daily-challenge loop.

## Growth

The same eight targets and the same eight flow curves for everyone each day.
Result card: average error in millilitres, and the closest single pour.

## Monetization

Rewarded video to see the flow curve of the pour you missed. Capped
interstitial. Pro for history and a free-pour practice mode.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — flow model, scoring, difficulty |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`.
