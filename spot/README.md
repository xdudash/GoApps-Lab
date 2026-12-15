# Spot — Penalty Duel

Five penalties, then five in goal. Your shots are replayed against other
players' keepers, and theirs against yours.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Spot (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.spot`

## What the player does

**Shooting:** drag back from the ball to set placement and power, release to
strike. The keeper commits a fraction of a second before the ball is struck, so
the player can be read — and can read.

**Keeping:** an opponent's recorded shot is replayed. The player swipes to dive.
The dive has to be committed before the ball is struck, which is exactly the
problem a real keeper has.

Five each way per duel. Most goals wins; sudden death on a tie.

## Why this product exists

The duel needs no live connection: a penalty is a sequence of independent
one-second events, so a recorded shot replays against a live keeper with no
loss of fidelity at all. That makes a genuinely competitive football game
buildable by one person without a netcode budget.

`penalty kick` is one of the largest global casual search terms. The category is
crowded — this wins on feel and on the duel structure or it does not win.

## Growth

A daily five-and-five against the day's shared opponent set — the same shots
and the same keeper behaviour for every player that day, so the day's result is
directly comparable. Result card: the 5×5 grid of goals and saves.

## Modes

| Mode | What changes |
|---|---|
| **Duel** | Five penalties, then five in goal. |
| **Shootout** | Sudden death, round after round, until you slip. |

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

- **Interstitial:** one per 2 finished runs, never before the player has
  finished two, never after a personal best, never during a run.
- **Rewarded:** the keepers' tendencies. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

## Monetization

Rewarded video to retake one missed penalty in the daily. Capped interstitial
between duels. Pro for history, opponent tendencies and no ads.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — shot model, keeper model, duel format |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`.
