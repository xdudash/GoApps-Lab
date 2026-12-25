# Sinkhole — Swallow the Town

A hole in the ground that you drive around a little pastel town. Anything
smaller than the hole tips over the rim and falls in, and the hole grows.

**Status:** web build finished and smoke-tested; iOS shell, icon, listing and screenshots ready · not yet uploaded
**App Store name:** Sinkhole: Swallow the Town · **Bundle id:** `com.worldwork.sinkhole` · Xcode target `Sinkhole`

## What the player does

Put a thumb anywhere and drag: a thumb-stick appears where the finger went
down and the hole moves that way. Objects whose footprint fits inside the hole
tilt and sink into it (drawn falling behind the near rim); big ones only wobble
at the edge. Every object adds to the hole's size, so the order is the game:
bins, pots, bikes and people first, then cars and trees, then houses, shops,
blocks of flats and finally towers. People see you coming and run.

The hole's size has named tiers — Pothole, Sinkhole, Crater, Chasm, Abyss,
Void — announced as you reach them. Quick chains of swallows build a combo
that adds a little to the score.

## Modes

| Mode | What it is |
| --- | --- |
| **Clean Sweep** (levels) | One town against a clock. ★ at 70% swallowed, ★★ at 88%, ★★★ for the whole town. The round ends early when the town is clean. In the last stretch red markers point to what is left. |
| **City Rush** | Two minutes in a 9×9-block city against six computer-controlled holes with names. A hole at least 18% wider can swallow a smaller one (which comes back three seconds later, smaller). Final leaderboard and podium. No online play. |
| **Daily town** | One 3×3 town per day, built from the date, identical for every player; one attempt; scored by % swallowed and stars. |

## Progression

- **Levels:** towns 1–10 are hand-set (each adds one new kind of block or a
  bigger map); from 11 on a seeded generator builds bigger towns with a tighter
  clock. Every town — hand-set, generated or daily — is first played by a
  reference bot inside the game; a town the bot cannot clean is rebuilt from the
  next seed, and the clock is set from the bot's clearing time with a margin that
  narrows from ×2.8 (level 1) to ×1.45 (level 40+). So a level can always be
  cleaned in time.
- **Coins:** from every town (more for new stars), every rush (by place, plus
  holes swallowed) and the daily.
- **Shop:** nine hole looks (one free, eight bought with coins): Ink, Magma,
  Slime, Tide, Candy, Galaxy, Gilded, Prism, Void.
- **Towns map:** a winding path of levels with stars and themes.
- **Records:** rush score chart, wins, podiums, holes swallowed, widest hole,
  towns passed, stars, things swallowed, time played, day streak.
- **Settings:** sound, haptics, how to play, delete all data.

All state is one `localStorage` key, `goapps.sinkhole.v1`.

## Onboarding

On the first launch, the first town shows an animated thumb dragging and one
line — "Drag anywhere to move" — that disappears once the player has moved.

## Folders

| Folder | Contents |
| --- | --- |
| [`web/`](web/) | The game: `index.html`, `css/`, `js/` (world builder, simulation, renderer, levels calibration, audio, store, app) |
| `web/tools/` | `smoke.js` (headless play test), `storeshots.js` (store captures) |
| `ios/` | WKWebView shell (`Sinkhole.xcodeproj`), icon, `sync-web.sh` |
| `store/` | `listing.md`, `screenshots/` |
| `privacy.html` | Privacy policy, for `https://www.naoberuky.com/dev/privacy/sinkhole.html` |

## Advertising

None. `web/js/ads.js` holds `ADS_ENABLED = false` and nothing else; there is no
ad wording, no ad placement and no purchase anywhere in the interface.
