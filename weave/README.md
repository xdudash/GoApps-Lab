# Weave — Same Road Every Day

One finger, endless traffic — except the traffic is identical for every player
that day.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Weave (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.weave`

## What the player does

The car moves left and right under one finger. Traffic comes down the road and
speeds up the longer the run lasts. One touch ends it. The score is the
distance survived.

The whole difference from every other endless game is one sentence: **the
traffic sequence is the same for everyone today.**

## Why this product exists

The endless-runner genre died of unfairness. Every run was a fresh roll of the
dice, so comparing two players' scores compared their luck as much as their
skill, and the leaderboard meant nothing. Fixing the sequence for the day turns
the same mechanic into a sport: everyone drives the same road, so the ranking
is the honest answer to who drove it better.

This is the cheapest way to test whether the fixed-seed daily is really the
growth loop the studio thinks it is, because here it is the *only* thing the
product has.

## Growth

Weak on search — nobody looks for this. Growth depends entirely on the shared
daily result, which is also exactly why it is worth building: it is a clean
experiment on that loop, with no search traffic muddying the reading.

If the daily loop cannot carry this product, it cannot carry the others either,
and that is worth knowing early and cheaply.

## Modes

| Mode | What changes |
|---|---|
| **Open Road** | Today's traffic, identical for everyone. |
| **Rush** | Starts at full speed and keeps climbing. |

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
- **Rewarded:** one continue, never in the daily challenge. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

## Monetization

Rewarded video to continue once in a non-daily run. Capped interstitial. Pro
for history, car skins and no ads.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — traffic generation, difficulty curve, scoring |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`. For this product the gate has a second
question: do testers come back the next day? That is the thing being tested.
