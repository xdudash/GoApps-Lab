# Tally — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Tally: Count & Crash**. Bundle id `com.worldwork.tally`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` plays levels 1–3 to the finish line and the daily track by real mouse drags (a bot steers along the planned route), plays an endless run, buys a snake, visits every screen and reloads: passes at 390×844 and 440×956 with no console errors. |
| Levels | 10 tuned by hand, then generated from the level number. Every row is built around an affordable route; `web/tools/check-tracks.mjs 200` drives 200 levels + 30 daily tracks through the real engine along that route: 0 failures. |
| Content | Levels with stars, Endless (distance + score), daily track with streak and share text, walls, lone blocks, loose balls, block countdown with rising tick, 9 snakes, statistics, settings. |
| Ads / purchases | None. `ADS_ENABLED = false`, no SDK, no ad wording, no purchase UI. |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`, web synced. Not compiled here (no macOS in this environment). |
| App icon | 1024×1024 RGB, no alpha, original (a cyan ball line under a counting block). |
| Store listing | `store/listing.md` — limits counted by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real runs, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/tally.html`. |

## Known limits

- Endless is fair by construction, so a perfect player could run forever; in
  practice speed (up to 5.8 lanes/s) ends runs. Difficulty tuning should be
  checked with real players.
- Not yet run on a real iPhone; drag feel and haptics need a device check.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: `ios/sync-web.sh`, open `ios/Tally.xcodeproj`, set the team, archive and upload.
3. Create the app record with the bundle id above and paste `store/listing.md`.
