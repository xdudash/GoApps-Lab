# Trap — Clay Shooting

Clays launch from the house, cross the screen, and have to be broken before
they fall. You shoot where the clay is going, not where it is.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Trap (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.trap`

## What the player does

A round is 25 clays, five from each of five stations, exactly as in the sport.
The player calls for the clay, it launches on a short random delay, and a tap
fires a shot. A shot is a spreading pattern that exists for a few frames at the
point it was fired — so a tap on the clay's current position misses, and the
player has to lead the target.

Scored on clays broken out of 25, with mean time-to-break as the tie-break.

## Why this product exists

Lead — aiming ahead of a moving target — is a genuine skill that almost no
mobile game asks for, and it is the same skill the aim-trainer audience is
already training. `clay shooting` and `skeet` are modest but real search terms
with almost nothing decent behind them on mobile.

It is also the natural second product for the audience Flickshot builds: the
same people, a different component of the same skill.

## Growth

The same 25 launches for everyone each day, one round. Result card: the score
out of 25 drawn as the sport's own scorecard grid.

## Modes

| Mode | What changes |
|---|---|
| **Singles** | Call each bird, two shells, 25 birds. |
| **Rapid** | No calling, one shell, 20 birds that keep coming. |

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
- **Rewarded:** the shot map and your lead bias. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

## Monetization

Rewarded video for the shot map — where every pattern landed relative to the
clay. Capped interstitial between rounds. Pro for history and station practice.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — launch model, shot model, scoring |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`.
