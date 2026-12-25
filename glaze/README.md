# Glaze — Tile Slide Puzzle

A one-swipe maze puzzle in a ceramic studio. Swipe, and the bead slides until a
wall stops it, glazing every tile it crosses. Glaze every tile on the board and
it fires into a small mosaic.

**Status:** web build finished and tested headlessly · iOS shell built · store listing and screenshots ready
**App Store name:** Glaze: Tile Slide Puzzle · **Bundle id:** `com.worldwork.glaze`

## What the player does

- **Swipe** up, down, left or right anywhere on the board. The bead rolls in a
  straight line until the next cell is a wall (or it rolls onto a **stud**,
  which stops it mid-floor; studs appear from level 8).
- Every tile the bead crosses turns from bare clay to glossy glaze.
- When every floor tile is glazed the board is **fired**: the tiles flip over in
  a wave into a mosaic picture (Ripple, Sunburst, Diamond, Tide, Plaid, Bloom,
  Azulejo or Dusk — each level has its own pattern and colours).
- **Undo** takes back one slide, **Restart** resets the board, **Hint** (20
  coins) shows the next move of a shortest finish from where the bead is now —
  or says plainly that the board can no longer be finished from here.

## Stars and par

Every board's **par** is the length of its shortest solution, found by a
breadth-first search over (bead position, set of glazed tiles). Moves are
counted per slide and undo does not give them back.

| Stars | Moves |
|---|---|
| ★★★ | at par |
| ★★ | within par + max(2, 30 % of par) |
| ★ | anything more |

## Progression

- **Levels 1–10 are hand-made** and teach one idea each: a turn, a loop, a dead
  end, corridor order, then studs at 8–10. Level 1 shows a ghost hand doing
  each swipe; levels 1–5 show it again if a new player stalls for 9 seconds.
- **Level 11 onward is generated from the level number**, so it is the same
  board for everyone. The generator carves a board by sliding a virtual bead
  (each stop is protected by a wall that is never opened later, or by a stud),
  then the solver must clear it and the shortest route must be at least the
  level's minimum: 10 moves at level 11, rising by one every five levels to 20.
  Boards grow up to 11×15. Anything the solver cannot clear is thrown
  away. `web/tools/check-levels.mjs` replays the solution of every level.
- Levels are grouped in **rooms of twenty** (Bisque Studio, Terracotta Court,
  Cobalt Bay, Ochre Terrace, Rose Kiln, Raku Yard, Opal Hall, then round
  again), each with its own clay colour. The **map** shows every room so far,
  stars per level and the current level. There is no last level.

## Coins and the shop

Coins: 10 + 5 per star for a first clear, 5 per extra star on a replay that
improves, 2 for any other replay, 30 + 10 per star for the first daily clear of
the day. New players start with 60.

Nine **glazes** (one free, eight bought): Celadon, Cobalt, Persimmon, Rose
Quartz, Honey Ash, Lavender, Tenmoku, Majolica (every tile a different colour)
and Opal (iridescent across the board). A glaze colours the bead and every tile
it glazes. Coins are earned only in play; there are no real-money purchases.

## Daily board

One board per day, generated from the date (11+ move minimum, one stud), the
same for every player. Replays are allowed; the best result counts. It has its
own streak and a shareable text result.

## Statistics

Boards fired, tiles glazed, a chart of the last 20 boards (moves against par),
levels cleared, stars, boards at par, moves, hints, dailies, daily streak, days
played in a row, time played, glazes owned.

## Settings

Sound, haptics, delete all data, privacy policy link.

## Advertising

None. `web/js/ads.js` holds `ADS_ENABLED = false` and nothing else: no SDK, no
placements, no ad wording anywhere in the interface.

## Folders

| Folder | Contents |
|---|---|
| `web/` | The game: `index.html`, `css/style.css`, `js/` (`levels.js` boards, generator and solver · `board.js` one board in play and its renderer · `skins.js` glazes, rooms, mosaics · `app.js` screens · `store.js` · `audio.js` · `rng.js` · `ads.js`) |
| `web/tools/` | `smoke.js` (Playwright end-to-end) and `check-levels.mjs` (solver replay of every level) |
| `ios/` | WKWebView shell, `Glaze.xcodeproj`; run `ios/sync-web.sh` after any web change |
| `store/` | `listing.md`, `screenshots/` (raw captures, `capture.js`, `compose.sh`, final 6.9" and 6.5") |
| `privacy.html` | Privacy policy for `https://www.naoberuky.com/dev/privacy/glaze.html` |

## Testing

```bash
cd /path/to/GoApps-Lab && python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node glaze/web/tools/smoke.js
node glaze/web/tools/check-levels.mjs 300
```
