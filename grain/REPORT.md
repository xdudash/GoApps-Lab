# Grain — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Grain: Sand Picture Puzzle**. Bundle id `com.worldwork.grain`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` plays pictures 1–3 from the Play button and the daily dune by tapping buckets, at 390×844 and 440×956: all won first time, progress survives a reload, **no console errors** (SMOKE PASS). |
| Content | 18 original pixel pictures, hand-tuned levels 1–10, endless levels after that, daily dune, 2 twists (covered buckets, tied buckets), hint and extra-spot helpers. |
| Sand | Real falling-sand grid (up to 64×64 grains), fixed 60 Hz step; buckets drain the bottom row under them. |
| Fairness | Each level is simulated first by a careful player with one belt spot fewer; its bucket order is the dealt order. |
| Progression | Shells per picture, market with 6 bucket styles and 4 frames, gallery (level select), journal with a layered-sand chart, day streak. |
| Onboarding | Picture 1: pointing hand plus two short bubbles; pictures 2–3: hand after a pause; a short card per twist. |
| Ads | None (`ADS_ENABLED = false` in `web/js/ads.js`, nothing reads it, no SDK). No ad wording, no purchases in the interface. |
| iOS app (`ios/`) | WKWebView shell made with `tools/mkshell.py`, web build synced. **Not compiled here** (no macOS in this environment). |
| App icon | 1024×1024, no alpha, drawn with cairo: a framed sand picture slumping into a bucket at dusk. |
| Store listing | `store/listing.md` — every field, limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/grain.html`. |

## Honest notes

- Measured with a headless copy of the rules: a player who always adds the front bucket whose
  colour is showing at the bottom wins about 95 % of levels; a player tapping random buckets
  wins about 60 % (much less on some later pictures). It is a calm puzzle, not a hard one, and
  it has not been played by real people yet: the prototype gate in `docs/process.md` is still to do.
- Generating a level runs the careful-player simulation (0.1–1.2 s on a laptop). The app does
  it in the background while the player is on the home screen or a finished sheet, so Play is
  normally instant; the very first launch may pause briefly on the first tap.
- The careful player's guarantee depends on timing as well as choices, so a player can still
  get stuck; the stuck screen offers Try again or one extra spot.
- The shell's first-paint backdrop is the studio's shared navy (Swift not edited); the launch
  colour asset is the game's dusk plum, and the top bar is dark so the light status bar reads.
- Fonts: `ui-serif` (New York) on iOS; screenshots were taken on Linux with Lora as the serif
  fallback, so the type on a device differs slightly from the screenshots.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: `ios/sync-web.sh`, open `ios/Grain.xcodeproj`, run once on a device (check the
   sand stays at 60 fps on the oldest supported iPhone), archive and upload as for Forecourt.
3. Create the app record with the bundle id above and paste `store/listing.md`.
