# Flags — Speed Quiz

Flags, countries and capitals, scored on how fast you answer rather than on
whether you can.

**Status:** standalone web build playable, with advertising logic · iOS port not started
**Working title:** Flags (App Store availability not verified)
**Bundle id (proposed):** `com.goappslab.flags`

## Content

**188 countries**, each with its capital and its region. Capital questions cover
all of them; **66 of them also carry a drawable flag spec** and can be asked as
flag questions.

Flags are drawn from shape specs rather than image files — bands, crosses,
saltires, hoist triangles, discs, stars, crescents and diagonal bands — so there
are no image assets, nothing to license and nothing that blurs on a large
screen. A flag carrying a coat of arms or fine detail is deliberately left
without a spec: drawing one badly would teach the wrong flag, which is worse
than not asking.

## What the player does

Twenty questions, four options each, one after another with no pause between
them. The clock runs continuously. A wrong answer adds five seconds — it does
not stop the run. The result is a single time.

Four question types, rotating through the run: **flag to country**, **country to
capital**, **place on the globe**, and **capital to country**. Distractors are always close — the
nearest lookalike flag, or a neighbour from the same region — because a quiz
whose wrong answers are random is answerable by exclusion.

A **region filter** on the home screen drills Europe, Africa, Asia, the Americas
or Oceania on their own, and each region keeps its own personal best.

After a run, a **review** lists every question with the right answer, wrong ones
first, alongside accuracy per region.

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

## Records

A **records** screen keeps your ten best runs with mode, region and date, plus a
grid of your best in every mode across every region — thirty cells to fill in.

Records are local. A worldwide board needs a server this build does not have, so
nothing in it is invented: there are no synthetic rivals and no fake rankings.

## Store assets

[`store/`](store/) holds the App Store listing — name, subtitle, keywords,
description, privacy answers, review notes — and six captioned screenshots at
both required sizes, generated from the real build rather than mocked up.

## The globe

A cartoon globe, drawn in code: coarse continent outlines in latitude and
longitude, an orthographic projection, a graticule, a lit sphere and a pin.
No map tiles, no image assets, nothing to license, and it stays sharp at any
size.

Every country carries its coordinates, which gives the app a fourth question
type — **"Which country is here?"** — where the globe spins round to the pin and
you answer from position alone. The globe also appears on the answer card after
a mistake and on a country's page in the atlas, so a name, a flag and a place on
Earth are learned together rather than separately.

The outlines are deliberately simplified. This is a picture that answers
*roughly where in the world is this*, not a map: at 200 px a simplified shape
reads better than a faithful coastline.

## Made to be readable by a child

- A **bright, high-contrast palette**. Muted grey on near-black is the first
  thing that fails for a young reader, so it is gone.
- **A colour per region** — Europe blue, Africa orange, Asia red, the Americas
  green, Oceania purple — used on the region chips, in the atlas and on the
  answer card. Colour teaches a grouping faster than a word does.
- **Large type and large targets**: the question, the four answers and the flag
  are all sized to be read and hit by small hands.
- **An Easy level** built from 82 widely known countries, so a first run is one
  you can actually finish. The other level is all 188.
- **Short, plain sentences.** "Whose flag is this?", "What is the capital of…",
  "Right answer: +1. Wrong answer: −2."
- **The answer is taught, not just marked.** A wrong answer fills the screen
  with the correct country: its flag, its name, its capital and its region, in
  large type. It holds long enough to read and a tap skips it, so an adult who
  already knew is never made to wait.

## Atlas and learning

The app does not only test — it teaches.

**Atlas** lists all 188 countries with flag, capital and region, searchable by
either name, filterable by region, and marked with what you personally know:
not met, met, or learned.

**Learning progress** is kept per country. A country counts as *learned* after
three correct answers in a row — one lucky guess is not knowledge. The home
screen shows how many of the 188 you have learned and how many you have not met
yet.

**Weak Spots** is a mode built from your own history: the countries you get
wrong most often and the ones you have never seen. Distractors still come from
the whole world, or the answers would give themselves away. A drill that
repeats what you already know wastes the session.

## Modes

| Mode | What changes |
|---|---|
| **Sprint** | Twenty questions against one clock. |
| **Easy / Everything** | A level, not a mode: 82 well-known countries, or all 188. |
| **Time Attack** | Sixty seconds. A correct answer is a point, a wrong one costs two. |
| **Survival** | Three lives, no clock, questions without end. |
| **Marathon** | Every country in the selected region, start to finish. |
| **Weak Spots** | Built from the countries you get wrong and the ones you have not met. |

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
