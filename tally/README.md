# Tally — Count & Crash

A neon lane runner about counting. You steer a line of balls up a five-lane
track; every numbered block costs that many balls to break, loose balls make
the line longer, and walls between lanes decide which blocks you can still
reach. Run out of balls and the run is over.

**Status:** web build finished and tested headlessly · iOS shell built · store listing and screenshots ready
**App Store name:** Tally: Count & Crash · **Bundle id:** `com.worldwork.tally`

## What the player does

- **Touch to start, then drag** left and right anywhere on the screen. The head
  follows the drag (relative, so the thumb never covers the snake); the body
  follows the path the head took.
- **Blocks:** run into one and the line stops. One ball at a time is paid into
  it — the block's number counts down, its top drains, a tick plays at a
  rising pitch, and the count above the head drops with it. At zero the block
  shatters and the line moves on. You can slide off a block sideways mid-count
  to stop paying.
- **Loose balls** (with a number) add that many to the line.
- **Walls** are bright bars between lanes. The head cannot cross them; they
  always end before the next row, so there is always room to change lane.
- **Lone blocks** sit in the open between rows, never in the lane the planned
  route runs in.

## Fairness

Every row is built around a planned route. The generator carries the length a
player following that route would have and makes the route's block in each row
cheaper than that length (and leaves the route lane open if the plan is down to
one ball), with a guaranteed ball in the route's corridor when the plan runs
low. Other lanes may hold anything. `web/tools/check-tracks.mjs` drives every
level and 30 daily tracks through the real run engine with a bot that does
nothing but follow the route; all of them finish.

## Modes

| Mode | What it is |
|---|---|
| **Levels** | A fixed track with a finish line. Levels 1–10 are tuned by hand (level 1: short rows of small blocks worth 1–3 and loose balls, no walls; lone blocks from level 2, walls from level 3; speed, values and length rise each level). From 11 on, a track is generated from the level number, so it is the same for everyone, with length, block values, walls and speed rising to a cap. Stars: ★★★ for finishing with at least the planned route's length, ★★ for half of it, ★ for finishing. |
| **Endless** | No finish. Rows are built a few ahead as you go, planned around your real length; gaps shrink and values, walls and speed grow with distance. Score is balls spent on blocks; distance is in metres (one lane = one metre). |
| **Daily track** | A 30-row track generated from the date, the same for every player. Replays allowed, best score kept, own streak, shareable text result. |

## Coins and the shop

Coins: first level clear 10 + 5 per star + points / 10; a replay that improves
stars 5 per extra star (else 2); an unfinished level points / 12; endless
points / 8 + metres / 25; daily first run 20 + points / 10, later runs
points / 25. New players start with 50.

Nine **snakes** (one free, eight bought): Ion, Volt, Ember, Orchid, Frost,
Pulse, Gold, Aurora, Prism. Coins are earned only in play; there are no
real-money purchases.

## Statistics

Endless best and farthest distance, a chart of the last 20 endless scores,
runs, blocks broken, balls spent, longest snake, distance travelled, levels
finished, stars, daily tracks, daily streak, days played in a row, time
played, snakes owned.

## Settings

Sound, haptics, delete all data, privacy policy link.

## Advertising

None. `web/js/ads.js` holds `ADS_ENABLED = false` and nothing else: no SDK, no
placements, no ad wording anywhere in the interface.

## Folders

| Folder | Contents |
|---|---|
| `web/` | The game: `index.html`, `css/style.css`, `js/` (`track.js` levels and the row generator · `run.js` the run engine, physics, renderer and route bot · `skins.js` · `app.js` screens · `store.js` · `audio.js` · `rng.js` · `ads.js`) |
| `web/tools/` | `smoke.js` (Playwright end-to-end, real mouse drags) and `check-tracks.mjs` (route bot through every level) |
| `ios/` | WKWebView shell, `Tally.xcodeproj`; run `ios/sync-web.sh` after any web change |
| `store/` | `listing.md`, `screenshots/` (raw captures, `capture.js`, `compose.sh`, final 6.9" and 6.5") |
| `privacy.html` | Privacy policy for `https://www.naoberuky.com/dev/privacy/tally.html` |

## Testing

```bash
cd /path/to/GoApps-Lab && python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node tally/web/tools/smoke.js
node tally/web/tools/check-tracks.mjs 200
```
