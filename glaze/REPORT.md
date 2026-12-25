# Glaze — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Glaze: Tile Slide Puzzle**. Bundle id `com.worldwork.glaze`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` plays levels 1–3 and the daily board by real swipes on the canvas, uses undo and hint, buys a glaze, visits every screen and reloads: passes at 390×844 and 440×956 with no console errors. |
| Levels | 10 hand-made, then generated from the level number; every board solved by a BFS solver before it is shown, minimum route length rises 10 → 20. `web/tools/check-levels.mjs 300` replays 300 levels + 20 dailies: 0 failures. |
| Content | Par and stars, studs (from level 8), undo, restart, coin hints, 9 glazes, rooms of 20 on a map, daily board with streak and share text, statistics, settings. |
| Ads / purchases | None. `ADS_ENABLED = false`, no SDK, no ad wording, no purchase UI. |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`, web synced. Not compiled here (no macOS in this environment). |
| App icon | 1024×1024 RGB, no alpha, original (glazed tiles and a bead). |
| Store listing | `store/listing.md` — limits counted by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/glaze.html`. |

## Known limits

- Generating a board takes ~100 ms on average and up to ~1.4 s for the worst
  late board on a desktop CPU. The next board is generated while the result card
  is on screen, so normal play never waits; opening a far level straight from
  the map can pause briefly on a slow phone.
- Not yet run on a real iPhone; swipe feel and haptics need a device check.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: `ios/sync-web.sh`, open `ios/Glaze.xcodeproj`, set the team, archive and upload.
3. Create the app record with the bundle id above and paste `store/listing.md`.
