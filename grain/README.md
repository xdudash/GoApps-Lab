# Grain — sand picture puzzle

App Store name **Grain: Sand Picture Puzzle** · bundle id `com.worldwork.grain` · team 6TU82NKL53

**Status:** web build finished and played end to end by its own smoke test; iOS shell, icon,
store listing and screenshots ready. See `REPORT.md`.

## What the player does

A framed pixel picture fills the top of the screen. It is made of real simulated sand: every
pixel is a 3×3 (later 4×4) block of grains, up to 4,096 of them, and each grain falls and
slides like sand when the grains under it go.

Under the frame runs a slow loop belt with a few **spots** (the belt's capacity, shown as plates
on the track and as "2 of 4 spots free" inside the loop). Below it the supply: columns of
coloured buckets, each with a number — how many grains it holds.

The player taps the front bucket of a column and it hops onto a free spot. Whenever a bucket is
under the frame, grains of its colour in the **bottom row** pour into it and the number counts
down; the sand above tumbles down to fill the gap, so the picture slumps and slowly empties.
A full bucket lifts off and frees its spot.

The puzzle: a bucket whose colour is not at the bottom just rides round, taking a spot. When
every spot holds a bucket that has nothing to catch for a full lap, the belt is **stuck** and
the level is lost. Draining every grain wins; the picture is restored in the gallery.

Twists, each introduced by a short card the first time:

| Level | Twist |
| --- | --- |
| 4 | **Covered buckets** — a linen cloth hides the colour until the bucket reaches the front. |
| 6 | **Tied buckets** — two buckets roped together go onto the belt together (need two spots). |

Helpers, paid with shells earned in the game: **Hint** (25, a hand points at the best bucket)
and **Extra spot** (60, one more belt spot for this attempt; also offered on the stuck screen
to carry on). The first three hints and the first extra spot are free.

## Modes

- **Pictures** — endless. Picture 1 teaches with a pointing hand and two short bubbles;
  pictures 2–3 show the hand when the player hesitates.
- **Daily dune** — one picture per calendar day, the same for every player (seeded from the
  date), +50 shells and a day streak.

## Progression and fairness

- 18 original pixel pictures (`web/js/pictures.js`): Sunset Sea, Apple, Sailboat, Little House,
  Cactus, Goldfish, Mushroom, Round Tree, Cup of Tea, Tulip, Whale, Lighthouse, Hot-Air
  Balloon, Strawberry, Sleepy Cat, Night Moon, Pear, Umbrella. Generic subjects, no characters.
- Levels 1–10 are hand-tuned (picture, belt spots, bucket size, columns, twists). From 11 the
  generator picks a picture (sometimes mirrored, sometimes finer 4×4 sand), shrinks buckets,
  tightens the belt and adds twists; every fifth level is a breather.
- **Fairness:** before a level is shown, a careful player is simulated on the real sand with
  one belt spot fewer than the player gets; whenever a spot is free it adds the bucket whose
  colour is most exposed along the bottom. The order it asked for buckets becomes the bucket
  order, dealt into columns so each column keeps that order — so that careful player's next
  bucket is always at the front of some column. Tied buckets are only made from pairs that
  careful player had on the belt at the same time. If the simulation cannot finish, the belt
  gets another spot and it is run again.
- Shells: 12 + level/3 (max 30) for a first clear, 4 for a replay, 50 for the daily dune.
- Market: 6 bucket styles (Clay, Tin, Woven, Copper, Painted, Speckled) and 4 frames
  (Driftwood, Terracotta, Brass, Indigo).
- Gallery (level select: emptied pictures in colour, the next one as a ghost, the rest
  hatched), Journal (pictures emptied, grains poured, buckets, jams, dailies, streaks, time,
  and a layered-sand chart of recent pictures), Settings (sound, haptics, how to play, privacy
  policy, delete all data).

Everything is saved in `localStorage` under `grain.save.v1`.

## Folders

| Folder | Contents |
| --- | --- |
| `web/` | The game. Vanilla ES modules + canvas, no network. `web/tools/smoke.js` plays it headlessly; `web/tools/shots.js` takes the store screenshots. |
| `ios/` | WKWebView shell (Xcode project `Grain`), icon, `sync-web.sh`. |
| `store/` | `listing.md`, screenshots and `compose.sh`. |
| `privacy.html` | Privacy policy for `https://www.naoberuky.com/dev/privacy/grain.html`. |

## Code map (`web/js`)

| File | What it does |
| --- | --- |
| `pictures.js` | The 18 pictures as pixel strings, and the sand colours. |
| `sand.js` | Falling-sand grid, belt geometry, the careful-player simulation, hand-tuned levels, generator, daily. |
| `play.js` | The board: frame, pouring, belt, buckets, supply, stuck/win detection, hints. |
| `art.js` | Buckets in every style, frames, the hand, picture thumbnails. |
| `app.js` | Views, shells, gallery, market, journal, settings, sheets. |
| `audio.js` | WebAudio sound (sand hiss, wooden chimes, pentatonic bells). |
| `store.js`, `rng.js`, `homeart.js`, `ads.js` | Save data, seeded RNG, home animation, ads switch (off, unused). |

## Run it

```
python3 -m http.server 8788            # from the repo root
open http://127.0.0.1:8788/grain/web/
NODE_PATH=/opt/npm-tools/node_modules node grain/web/tools/smoke.js
```
