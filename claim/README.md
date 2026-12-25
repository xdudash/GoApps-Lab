# Claim — Land Grab

A territory game on small islands. You are a block. Your land is the patch you
start on. Step off it and you leave a trail behind you; get back onto your own
land and the trail, plus everything the loop closed around, becomes yours.

**Status:** web build finished and played end to end by its smoke test · iOS shell with icon · store listing and screenshots ready
**App Store name:** Claim: Land Grab · **Bundle id:** `com.worldwork.claim` · team 6TU82NKL53

## What the player does

- **Swipe** (up, down, left, right) to steer. The block never stops; you only
  choose where it turns. Keep the finger down and keep swiping to turn again.
- **Leave your land** and a trail follows you. While you are out, you are
  vulnerable: if anyone touches your trail — a rival or you yourself — you are
  cut down and lose the round.
- **Come back to your land** and the loop closes: the trail and everything
  inside it is yours, including rival land you circled.
- **Cut rivals down** by crossing their trail while they are out. Their land
  goes back to sand; they come back a few seconds later somewhere else.
- **Rocks and lakes** are walls. Running into one, or off the edge of the
  island, ends the round.
- **Gems** lie on the sand. Close a loop around one for 5 coins.

Every round has 6 to 10 named rivals and a live leaderboard of how much of
the island each one holds, plus a minimap.

## Round goals

| Goal | Win when |
|---|---|
| **Own X%** | you hold X% of the island before the clock runs out |
| **Cut down N** | you have cut down N rivals before the clock runs out |
| **Lead at the bell** | you hold the biggest share when the clock runs out |

Stars (1–3) come from time left on Own / Cut-down islands, and from your lead
over second place on Lead islands.

## Progression

- **Islands 1–10** are made by hand, one idea each: the first loop (with a
  ghost hand and a ghost loop to follow), lakes, the first hunt, standing
  stones, the first clock island, twin lakes, walls, and so on.
- **Islands 11+** come from a seed, so island n is the same for everyone and
  forever. Size, number of rivals and rival cunning rise slowly and are
  capped; the goal type rotates.
- **Coins** for clearing an island (more for more stars), for gems and for
  every rival cut down; a little even for a lost round.
- **Skins** — 9, bought with coins. Each one has its own block colour, its own
  texture stamped on your land and its own trail pattern.
- **Islands map** with stars per island; **Stats** with the last 20 rounds and
  lifetime totals; a **day streak**.
- **Daily Island** — one seeded island per date, the same for every player:
  two minutes, grab as much as you can. Today's best is kept; the first
  finished round of the day pays a bonus.

## Rivals

Rivals run the same rules as the player. Each one plans a loop (out, across,
back), measures how far it is from home against how close the nearest enemy
is to its trail, and heads home early when that gets tight. Smarter rivals
take bigger loops, check their safety more often and hunt nearby trails.
Rival cunning is per island (`ai` in `web/js/levels.js`).

## Files

| Path | What |
|---|---|
| `web/` | The game: `index.html`, `css/style.css`, `js/` (`game.js` simulation, rivals and drawing; `levels.js` islands and generator; `app.js` screens and input; `store.js` saved data; `audio.js`; `fx.js`; `skins.js`; `rng.js`; `ads.js` switch, off) |
| `web/tools/smoke.js` | Headless test: plays islands 1–3 to a win and the daily at 390×844 and 440×956 |
| `web/tools/storeshots.js` | Captures the raw App Store screenshots from real play |
| `ios/` | WKWebView shell, Xcode project, icon |
| `store/` | Listing, screenshots |
| `docs/SPEC.md` | Rules and numbers |
| `privacy.html` | Privacy policy, to be served at `https://www.naoberuky.com/dev/privacy/claim.html` |

## Advertising

None. `ADS_ENABLED = false` in `web/js/ads.js`, no SDK in the iOS project, and
nothing in the interface mentions ads or purchases.
