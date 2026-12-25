# Rally — status report

Date: 25 December 2026

App Store name: **Rally: Crowd Takeover**. Bundle id `com.worldwork.rally`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Vanilla ES modules + canvas, offline, portrait, safe areas, input on press, cached figure sprites (1000+ people at 60 fps), WebAudio (mutable), guarded haptics. |
| Content | 10 hand-made cities (1: gather 25, no rivals; 2: one rival; then top-2 goals, pick-ups, more rivals), then generated cities from 11 on (up to 8 rivals, rising skill; every third asks for 1st, every tenth is a capital). Rush hour twice a round, megaphone and sneakers pick-ups, stand-offs between near-even crowds. Daily City seeded by date. |
| Fairness | Rivals are slower (80–85 % speed), react later, sometimes miss threats and reach a little less. `node web/tools/balance.mjs 1 100` with the autopilot in the player's seat: clears 82/100 on the first try, all of 1–10; failed cities are simply retried. The Daily City: top 3 on 29 of 30 sample days. |
| Progression | Coins per round; 8 crews (colour + leader banner); city list with stars; stats screen with a 20-round chart; settings (sound, haptics, delete all data, privacy link). Saved in localStorage, survives reload. |
| Onboarding | City 1: a dragging hand, walkers placed around you and a one-line tip; later cities show one tip the first time. |
| Ads | None. `ADS_ENABLED = false`, no SDK, no ad wording, no purchases. |
| Smoke test | `web/tools/smoke.js` plays cities 1–3 (retrying a lost one, as a player would) and the Daily City through real pointer events at 390×844 and 440×956, buys a crew, reloads: **SMOKE OK, no console errors**. |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`; launch colour set to the game's cream; `sync-web.sh` run (dev `tools/` folder not copied in). Not compiled here (no macOS). |
| App icon | 1024×1024, no alpha: a coral crowd with its flag at a crossroads. |
| Store listing | `store/listing.md` — limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play, in `store/screenshots/` (the big-crowd shot is a round played by the built-in autopilot). |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/rally.html`. |

## Known limits

- Bots and the autopilot steer along the street grid; parks and plazas are walkable shortcuts only you are likely to use.
- The Swift shell paints a dark backdrop for a moment before the page loads (Swift was not edited).

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: open `ios/Rally.xcodeproj`, set the team, archive and upload as for the other games.
3. Create the app record with the bundle id above and paste `store/listing.md`.
