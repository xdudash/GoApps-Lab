# Sinkhole — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Sinkhole: Swallow the Town**. Bundle id `com.worldwork.sinkhole`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` plays towns 1–3, the daily town and a full City Rush with real pointer drags at 390×844 and 440×956, buys a look, reloads and checks the state: **PASS, no console errors**. |
| Content | Clean Sweep (10 hand-set towns + seeded endless generator, 4 themes), City Rush (2 min, 6 named bot holes, hole-eats-hole, leaderboard, podium), daily town, 9 hole looks, towns map, records, settings. |
| Fairness | Every town is played by an in-game reference bot before it starts; unclearable towns are rebuilt, and the clock is the bot's clear time × a margin (2.8 → 1.45). Checked headless for levels 1–60. |
| Ads | None (`ADS_ENABLED = false`, no SDK, no ad wording, no purchases). |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`; Swift untouched. Info.plist: display name, dark status bar (light UI), light appearance; launch colour = web background. **Not compiled here** (no Xcode in this environment). |
| App icon | 1024×1024, no alpha, original (a coral-rimmed hole swallowing a tilted block of flats). |
| Store listing | `store/listing.md` — every field, limits counted by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play (`web/tools/storeshots.js` + `store/screenshots/compose.sh`). |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/sinkhole.html`. |

## Known limits

- The shell's Swift sets a dark web-view backdrop (`#06121E`); with this light
  interface a dark frame may flash for an instant before the page paints.
  Changing it needs a one-line Swift edit, which was out of scope here.
- City Rush bots are tuned against a scripted bot, not real players; the first
  human sessions should confirm a beginner can reach the podium.
- Name availability on the App Store is checked only when the record is created.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: `ios/sync-web.sh`, open `ios/Sinkhole.xcodeproj`, run once on a device, archive and upload as for Forecourt.
3. Create the app record with the bundle id above and paste `store/listing.md`.
