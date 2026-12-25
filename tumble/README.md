# Tumble — marble sort on a toy conveyor

App Store name **Tumble: Marble Jars** · bundle id `com.worldwork.tumble` · team 6TU82NKL53

**Status:** web build finished and played end to end by its own smoke test; iOS shell, icon,
store listing and screenshots ready. See `REPORT.md`.

## What the player does

A toy crate at the top holds the level's marbles, in plain view, in the order they will fall.
They roll down a chute onto a looping rubber conveyor belt that has a fixed number of cups —
that number is the belt's capacity and is shown as `BELT 7/10`.

Below the belt is a shelf of jars in columns. The player taps the front jar of a column and it
flies up to a free **dock** inside the loop. Every marble of that jar's colour hops off the belt
into it as it passes. Three marbles fill a jar: the lid goes on, the jar leaves, the dock is free.

The puzzle is the belt. Dock jars whose colours are not on the belt and they sit there waiting;
the crate keeps pouring other colours; when every dock is waiting and the belt is full, the belt
**jams** and the level is lost. Clearing every jar wins the level.

Twists, each introduced by a one-line card the first time:

| Level | Twist |
| --- | --- |
| 4 | **Wrapped jars** — kraft-paper parcels on the shelf; the colour shows when the jar reaches the front. |
| 6 | **Mystery marbles** — grey `?` marbles in the crate; the colour shows when they land on the belt. |
| 8 | **Locked dock** — an extra dock with a padlock that opens after a number of jars are filled. |

Helpers, paid with coins earned in the game: **Hint** (25, a hand points at the best jar) and
**Extra dock** (60, one more dock for this attempt; also offered on the jam screen to carry on).
The first three hints and the first extra dock are free.

## Modes

- **Levels** — endless. Level 1 teaches with a pointing hand and two short bubbles; levels 2–3
  show the hand when the player hesitates.
- **Daily box** — one generated level per calendar day, the same for every player
  (seeded from the date), +50 coins and a day streak.

## Progression

- Levels 1–10 have hand-tuned parameters (colours, jars per colour, docks, belt cups, shelf
  columns, twists). From level 11 a seeded generator raises colours (up to 8), jars and twists
  and tightens the belt; every fifth level is a breather.
- **Fairness:** the puzzle is modelled without timing (a docked jar always ends up with every
  matching marble the belt can give it), and a depth-first solver checks each candidate level.
  Only levels the solver clears are used; the generator also measures how often a
  half-sensible random player jams and picks the candidate closest to the level's target.
  The same solver drives the hint hand and the smoke-test bot.
- Coins: 10 + level/4 (max 25) for a first clear, 3 for a replay, 50 for the daily box.
- Shop: 7 marble finishes (Glass, Swirl, Candy, Pearl, Gem, Planet, Starry) and 4 belts
  (Rubber, Maple, Mint, Berry).
- Level map (zig-zag path of marbles, replay any cleared level), statistics screen (highest
  level, clear streak, jars, marbles, jams, dailies, streaks, time played, chart of recent clears).
- Settings: sound, haptics, shape marks (a symbol per colour for colour-blind players), how to
  play, delete all data, privacy policy.

Everything is saved in `localStorage` under `tumble.save.v1`.

## Folders

| Folder | Contents |
| --- | --- |
| `web/` | The game. Vanilla ES modules + canvas, no network. `web/tools/smoke.js` plays it headlessly; `web/tools/shots.js` takes the store screenshots. |
| `ios/` | WKWebView shell (Xcode project `Tumble`), icon, `sync-web.sh`. |
| `store/` | `listing.md`, screenshots and `compose.sh`. |
| `privacy.html` | Privacy policy for `https://www.naoberuky.com/dev/privacy/tumble.html`. |

## Code map (`web/js`)

| File | What it does |
| --- | --- |
| `levels.js` | Puzzle model, solver, hand-tuned levels 1–10, generator, daily level. |
| `play.js` | The board: crate, chute, belt, docks, shelf, physics-ish motion, jam/win detection, hints. |
| `art.js` | Marble sprites in every finish, jars, the hand. |
| `app.js` | Screens, coins, shop, map, stats, settings, modals. |
| `audio.js` | WebAudio sound (glass clacks, plinks, wooden tocks, xylophone). |
| `store.js`, `rng.js`, `homeart.js`, `ads.js` | Save data, seeded RNG, home animation, ads switch (off, unused). |

## Run it

```
python3 -m http.server 8788            # from the repo root
open http://127.0.0.1:8788/tumble/web/
NODE_PATH=/opt/npm-tools/node_modules node tumble/web/tools/smoke.js
```
