# Keepfall (folder `bastion`) — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Keepfall: Toy Castle Siege** (home screen: Keepfall). Bundle id `com.worldwork.bastion`, team 6TU82NKL53, Xcode target `Bastion`.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` wins battles 1–3 and plays the daily siege with real pointer drags at 390×844 and 440×956, recruits a unit, raises a banner, reloads and checks the state: **PASS, no console errors**. |
| Content | Turn-based siege on a destructible block grid (wood/stone/iron/earth, rigid falling pieces, fall damage, fire spread, wind), 7 units with rest timers, squad draft, 10 hand-built lords + seeded endless campaign, daily siege, 8 banners, realm map, chronicle, settings. |
| Fairness | The AI uses the same shot solver as everything else plus an aim error that never drops below a floor; endless battles give both sides the same castle plan. Perfect aim won every headless test battle at levels 1–10 and sampled endless levels. Each daily castle is verified (perfect aim topples it in ≤6 of 8 shots) before play. |
| Ads | None (`ADS_ENABLED = false`, no SDK, no ad wording, no purchases). |
| iOS app (`ios/`) | WKWebView shell from `tools/mkshell.py`; Swift untouched. Info.plist: display name **Keepfall**, dark status bar, light appearance; launch colour = web background. **Not compiled here** (no Xcode in this environment). |
| App icon | 1024×1024, no alpha, original (a toy-block castle with banner and an incoming stone). |
| Store listing | `store/listing.md` — every field, limits counted by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play (`web/tools/storeshots.js` + `store/screenshots/compose.sh`). |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/bastion.html`. |

## Known limits

- "Bastion" was not used as the player-facing name: Supergiant Games' *Bastion*
  is a well-known game. The store/home-screen name is Keepfall; internal names
  stay `bastion`/`Bastion` as requested.
- In portrait the field is width-limited (24 columns), so the upper part of the
  battle screen is sky that high shots use; the castles sit in the lower third.
- The shell's Swift sets a dark web-view backdrop; a dark frame may flash before
  the light page paints (one-line Swift change, out of scope here).
- Age rating answered 4+ (toy blocks, nobody hurt); a strict reading of the
  cartoon-violence question gives 9+ — see `store/listing.md`.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: `ios/sync-web.sh`, open `ios/Bastion.xcodeproj`, run once on a device, archive and upload.
3. Create the app record with the bundle id above and paste `store/listing.md`.
