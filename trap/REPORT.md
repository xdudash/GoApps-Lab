# Trap — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Trap: Clay Shooting**. Bundle id `com.worldwork.trap`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Played end to end by `tools/smoke.js` in both modes, no console errors. |
| Content | Singles and Rapid, two barrels, shot map, lead and break-time breakdown, 4 missions, daily challenge. |
| Scoring | Every real attempt scores above 0; the scale tops out at 1000. |
| Ads | None in this build (`ADS_ENABLED = false`, no SDK in the iOS project). No ad wording is shown. |
| iOS app (`ios/`) | WKWebView shell. **Compiles on macOS / Xcode 16.4** (CI `games-ios`, commit e120415). |
| App icon | 1024×1024, no alpha, in `ios/*/Assets.xcassets/AppIcon.appiconset`. |
| Store listing | `store/listing.md` — every field, limits checked by script. |
| Screenshots | 4 at 6.9" and 4 at 6.5", from real runs, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/trap.html`. |

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: archive and upload the same way as Forecourt (`forecourt/ios/Forecourt-Release.command`, with this project's name).
3. Create the app record with the bundle id above and paste `store/listing.md`.
