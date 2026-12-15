# Flags — Speed Quiz

Flags, countries and capitals, scored on how fast you answer rather than on
whether you can.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Flags (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.flags`

## What the player does

Twenty questions, four options each, one after another with no pause between
them. The clock runs continuously. A wrong answer adds five seconds — it does
not stop the run. The result is a single time.

Three question types: flag to country, country to capital, and outline to
country.

## Why this product exists

`flags quiz` and `countries quiz` are large, evergreen search terms, and almost
everything ranking for them is a lives-and-stars quiz where the answer is right
or wrong and the run ends. Scoring on time instead changes who the product is
for: someone who knows all two hundred flags still has somewhere to go, because
knowing them in 40 seconds is a different achievement from knowing them in 90.

It is the cheapest product on the approved list in content terms — the dataset
is public domain and finite — which is what makes it worth building despite the
crowded category.

## Growth

The same twenty questions for everyone each day, one attempt, result card
showing the total time and the three slowest answers. Comparing times is
meaningful in a way comparing scores out of twenty is not.

## Modes

| Mode | What changes |
|---|---|
| **Sprint** | Twenty questions against one clock. |
| **Survival** | Three lives, no clock, questions without end. |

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
- **Rewarded:** your six slowest answers. Always player-initiated.
- **Consent:** asked once before any personalised ad request, changeable in settings.
- **Remove ads:** a purchase flag honoured by every placement.

**Ads are off in this build.** `ADS_ENABLED` is `false` in `web/js/ads.js`, so
no interstitial is shown, no consent is asked, the remove-ads purchase is hidden
and rewarded content is simply granted — gating it behind an ad that cannot play
would only be a dead button. Everything above stays in the code: turning ads on
is flipping that flag and supplying real unit ids. Google's official test unit
ids are already in the file so the Flutter port is mechanical.

## Monetization

Rewarded video for a review of the answers you were slowest on. Capped
interstitial. Pro for continent-specific drills and full history.

## Folders

| Folder | Contents |
|---|---|
| `docs/` | `SPEC.md` — dataset, question generation, scoring |
| `mockups/` | Screens and their generator |
| [`web/`](web/) | Web build — reference implementation, playable |
| `ios/` | Flutter port |

## Next step

Prototype gate in `../docs/process.md`.
