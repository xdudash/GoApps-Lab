# Tumble — status report

Date: 25 December 2026 · Repo: `xdudash/GoApps-Lab`

App Store name: **Tumble: Marble Jars**. Bundle id `com.worldwork.tumble`, team 6TU82NKL53.

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. `web/tools/smoke.js` plays levels 1–3 from the Play button and the daily box by tapping jars, at 390×844 and 440×956: all won, progress survives a reload, **no console errors** (SMOKE PASS). |
| Content | Hand-tuned levels 1–10, endless seeded levels after that (each checked by the solver), daily box, 3 twists (wrapped jars, mystery marbles, locked dock), hint and extra-dock helpers. |
| Progression | Coins per clear, shop with 7 marble finishes and 4 belts, level map, statistics with a recent-clears chart, day streak. |
| Onboarding | Level 1: pointing hand on the best jar plus two short bubbles; levels 2–3: hand after a pause; one-line card per twist. |
| Ads | None (`ADS_ENABLED = false` in `web/js/ads.js`, nothing reads it, no SDK). No ad wording, no purchases in the interface. |
| iOS app (`ios/`) | WKWebView shell made with `tools/mkshell.py`, web build synced. **Not compiled here** (no macOS in this environment). |
| App icon | 1024×1024, no alpha, drawn with cairo: glass jar, three marbles, a fourth tumbling in. |
| Store listing | `store/listing.md` — every field, limits checked by script. |
| Screenshots | 5 at 6.9" and 5 at 6.5", from real play, in `store/screenshots/`. |
| Privacy policy | `privacy.html` — to be placed at `https://www.naoberuky.com/dev/privacy/tumble.html`. |

## Honest notes

- The solver checks the timing-free model of the puzzle. In real time the player can tap a jar
  while marbles are still moving, which can only help or change the order, but the jam rule is
  the same: a level is lost only when no dock can take a marble, no dock is free, and the belt
  is full (or the crate is empty).
- Difficulty is calibrated against a half-random simulated player (share who jam: about 0–20 %
  on levels 1–5, 15–50 % on 6–20, 40–70 % later). It has not been played by real people yet:
  the prototype gate in `docs/process.md` is still to do.
- The shell's first-paint backdrop is the studio's shared navy (Swift not edited); the launch
  colour asset is walnut, and every screen's top bar is dark so the light status bar stays legible.
- Fonts: `ui-rounded` (SF Pro Rounded) on iOS; screenshots were taken on Linux, where the
  fallback is DM Sans, so on a device the type is slightly rounder than in the screenshots.

## To publish

1. Upload `privacy.html` to the address above.
2. On the Mac: `ios/sync-web.sh`, open `ios/Tumble.xcodeproj`, run once on a device, archive and
   upload the same way as Forecourt.
3. Create the app record with the bundle id above and paste `store/listing.md`.
