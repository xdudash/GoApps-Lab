# Flickshot — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Flickshot: Aim Trainer**. Bundle id `com.worldwork.flickshot`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Played end to end by `tools/smoke.js` in both modes, no console errors. |
| Content | Five drills (Gridshot, Flick, Track, Switch, Filter), one rating, daily run, statistics. |
| Scoring | Every real attempt scores above 0; the scale tops out at 1000. |
| Ads | None in this build (`ADS_ENABLED = false`, no SDK in the iOS project). No ad wording is shown. |
| iOS app (`ios/`) | WKWebView shell. **Compiles on macOS / Xcode 16.4** (CI `games-ios`, commit e120415). |
| App icon | 1024×1024, no alpha, in `ios/*/Assets.xcassets/AppIcon.appiconset`. |
| Store listing | `store/listing.md` — every field, limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real runs, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/aim.html`. |

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: archive and upload the same way as Forecourt (`forecourt/ios/Forecourt-Release.command`, with this project's name).
3. Create the app record with the bundle id above and paste `store/listing.md`.
