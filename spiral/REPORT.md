# Spiral — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Spiral: Ring Drop**. Bundle id `com.worldwork.spiral`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` clears levels 1–3 and plays the daily tower with real drags at 390×844 and 440×956: PASS at both, 0 console errors, progress survives a reload. |
| Content | 10 hand-made levels, seeded generator from 11 on (fairness pass on every generated ring), 5 worlds, turning rings, two-gap rings, fire-and-shatter after 3 rings in a row, stars, daily tower, 9 balls with their own trails, tower map, stats, day streak. |
| Onboarding | Level 1: ghost hand dragging sideways, dotted outline of the gap to aim for, two short hints. |
| Ads | None (`ADS_ENABLED = false`, no SDK). No ad wording, no purchases in the UI. |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`, web build synced (`ios/sync-web.sh`, which now leaves `web/tools` out of the bundle). **Not yet compiled on a Mac** — it is the same shell the other games compile with, but this project has not been through CI/Xcode. |
| App icon | 1024×1024, no alpha, original (cairo), in `ios/Spiral/Assets.xcassets/AppIcon.appiconset`. |
| Store listing | `store/listing.md` — every field, limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play (`web/tools/storeshots.js` + `store/screenshots/compose.sh`). |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/spiral.html`. |

## Known limits

- The home-screen launch colour in `GameViewController.swift` is still the
  shell's default dark blue (Swift was not touched); the launch screen colour
  set is Spiral's plum, so the difference is one frame.
- Turn sensitivity and the bounce height were tuned in a browser; check them
  by thumb on a device.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: open `ios/Spiral.xcodeproj`, set the team, archive and upload (same as Forecourt).
3. Create the app record with the bundle id above and paste `store/listing.md`; attach `store/screenshots/6.9-*.png` and `6.5-*.png`.
