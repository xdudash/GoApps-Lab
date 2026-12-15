# Pour — Exact Measure

Fill the glass to exactly the amount asked for. No markings, no second attempt,
and the flow is never quite the same twice.

**Status:** standalone web build playable, with advertising logic · iOS port not started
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

## Modes

| Mode | What changes |
|---|---|
| **Classic** | Fill to the amount asked for. |
| **Blind** | The glass is covered; only the stream and the sound remain. |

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

- **Interstitial:** one per 4 finished runs, never before the player has
  finished two, never after a personal best, never during a run.
- **Rewarded:** the flow curve behind each pour. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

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
