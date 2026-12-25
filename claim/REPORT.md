# Claim — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Claim: Land Grab**. Bundle id `com.worldwork.claim`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` wins islands 1–3 and plays the daily island with real swipes at 390×844 and 440×956, 0 console errors, progress survives a reload. Last run: PASS at both sizes (390×844: islands 1–3 won first try; 440×956: won after two retries — the bot is cautious, rivals cut it twice). |
| Content | 10 hand-made islands, seeded generator from 11 on (size, rivals and rival cunning rise slowly, capped), three goal types (own X%, cut down N, lead at the bell), rocks and lakes, gems, 6–10 named rivals with their own loop-planning brains, live leaderboard, minimap, stars, daily island, 9 skins with their own land texture and trail, islands map, stats, day streak. |
| Onboarding | Island 1: a ghost hand shows each swipe and a dotted loop shows where to go; the gentlest rivals there step around your trail. |
| Ads | None (`ADS_ENABLED = false`, no SDK). No ad wording, no purchases in the UI. |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`, web build synced (`ios/sync-web.sh`, which leaves `web/tools` out of the bundle). **Not yet compiled on a Mac** — same shell the other games compile with, but this project has not been through CI/Xcode. |
| App icon | 1024×1024, no alpha, original (cairo), in `ios/Claim/Assets.xcassets/AppIcon.appiconset`. |
| Store listing | `store/listing.md` — every field, limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play (`web/tools/storeshots.js` + `store/screenshots/compose.sh`). |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/claim.html`. |

## Known limits

- The launch colour in `GameViewController.swift` is still the shell's default
  dark blue (Swift was not touched); the launch screen colour set is Claim's
  navy, so the difference is one frame.
- The test bot loses some rounds (it is deliberately cautious, not clever);
  island difficulty was judged by those runs and by hand in a browser. Check
  islands 1–5 by thumb on a device.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: open `ios/Claim.xcodeproj`, set the team, archive and upload (same as Forecourt).
3. Create the app record with the bundle id above and paste `store/listing.md`; attach `store/screenshots/6.9-*.png` and `6.5-*.png`.
