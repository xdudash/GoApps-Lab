# Surge — status report

Date: 25 December 2026

App Store name: **Surge: Gate Rush**. Bundle id `com.worldwork.surge`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Vanilla ES modules + canvas, offline, portrait, safe areas, input on press, WebAudio (mutable), guarded haptics. |
| Content | 10 hand-made levels (level 10 a boss fort), then generated levels from 11 on; every tenth is a boss fort with extra brutes. Gates ×2, ×3, +N (recharging), −N (breaks and recovers), moving gates. Enemies: grunt, runner, brute. Champion unit. Daily Fort seeded by date. |
| Fairness | Each generated level is played headless by the autopilot with no upgrades before it is handed out; the fort's health is set from that run for a target length (≈35–60 s), and the layout must be won with half the wall left or the next variant is tried. The chosen variant is remembered on the device. `node web/tools/balance.mjs 1 100`: 100/100 won with no upgrades. |
| Progression | Coins per battle; upgrades (fire rate ×10, unit type ×3, champion ×8); 8 squads (looks only); level grid with stars; stats screen with a 20-battle chart; settings (sound, haptics, delete all data, privacy link). Saved in localStorage, survives reload. |
| Onboarding | Level 1: one ×2 gate, a sliding hand and a one-line tip. Later levels show a one-line tip the first time. |
| Ads | None. `ADS_ENABLED = false`, no SDK, no ad wording, no purchases. |
| Smoke test | `web/tools/smoke.js` plays levels 1–3, 5, 8 and the daily through real pointer events at 390×844 and 440×956, buys an upgrade and a squad, reloads: **SMOKE OK, no console errors**. |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`; launch colour set to the game's indigo; `sync-web.sh` run (dev `tools/` folder not copied in). Not compiled here (no macOS). |
| App icon | 1024×1024, no alpha: ×2 gate with units splitting through it. |
| Store listing | `store/listing.md` — limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/surge.html`. |

## Known limits

- The first time a generated level is opened, its check runs on the main thread
  (typically 0.1–1 s, up to ~2.5 s for some boss levels on a desktop CPU; it is
  pre-computed for the next level while the player is in the menus, and cached).
- The Swift shell paints a dark backdrop for a moment before the page loads (Swift was not edited).

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: open `ios/Surge.xcodeproj`, set the team, archive and upload as for the other games.
3. Create the app record with the bundle id above and paste `store/listing.md`.
