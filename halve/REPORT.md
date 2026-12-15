# Halve — status report

Date: 15 December 2026 · Repo: `xdudash/GoApps-Lab`

## What it is

A judgement game for iPhone and iPad. One straight swipe should split a shape
into two equal halves; the game measures both areas and tells you how wrong you
were, to a hundredth of a percent.

App Store name: **Halve: Perfect Cut**. Bundle id `com.worldwork.halve`.

## Where it stands

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Plays start to finish, no console errors. |
| Content | 24 figures in 4 chapters, 15 outline families, 72 stars. |
| Modes | Open, Blind, Thirds, Survival, Time Attack, plus a daily set. |
| Teaching | The perfect line at the player's own angle, drawn beside their cut. |
| Progression | Stars, chapter unlocks at 6/16/30, 8 missions, day streak, best cut per figure. |
| Interface | The studio's visual language, mint-led, with a Figures tab and star thresholds on the result. |
| Ads | Code present, switched off (`ADS_ENABLED = false`), test unit ids only. |
| iOS app (`ios/`) | Xcode project — a WKWebView shell, never compiled. |
| App icon | 1024×1024, no alpha — a real figure cut along its own perfect line. |
| Store listing (`store/listing.md`) | Name, subtitle, keywords, description, privacy answers, review notes — limits checked. |
| Screenshots (`store/screenshots/`) | 7 captions, 6.9" and 6.5", three taken mid-run with a real cut. |

## What is actually blocking submission

1. **It has never been compiled.** The Xcode project was written by hand.
2. **It has never been cut with a thumb.** A mouse draws a cleaner line than a
   finger, and every star threshold was set with a mouse.
3. **Nobody outside the team has played it**, the name is unchecked, and there
   is no privacy-policy page.

## Decisions worth remembering

- **The perfect line is shown at the player's own angle.** For any direction
  through a shape there is exactly one line that halves it, so this answers
  "how far off were you" rather than "what was the one right answer". It is the
  most instructive thing in the game and it cost forty lines of binary search.
- **Figures are scored against their own thresholds.** Three stars on *Disc* is
  0.8%; on *Last Cut* it is 3.0%. A plain disc and a pierced crescent are not
  the same task and should not pay the same.
- **Every outline is normalised to the same bounding radius.** Difficulty
  should come from the shape, never from how much of the canvas it happens to
  use — two figures looked trivially easy until this was added.
- **Shape families take their parameters from the seed.** Without that, two
  figures of the same family were pixel-identical: *Slab* and *Long Bar* were
  the same rectangle, and *Dumbbell* and *Antenna* the same peanut.
- **The game has no per-frame update at all.** Its state only changes on a
  swipe. The shell treats that hook as optional rather than being handed an
  empty function to call sixty times a second.
- **Error is divided by the larger share**, so Thirds and Halves are on the
  same 0..1 scale and their scores mean comparable things.

## How to ship it

```
cd halve/ios && ./sync-web.sh && open Halve.xcodeproj
```

Set the team, run on a device, cut a few figures with a thumb, then Archive →
Distribute. Listing text and screenshots are ready. Steps in `ios/README.md`.

## If it comes back to development

1. Re-check the star thresholds against finger input. They are the only numbers
   in the game that were not measured.
2. A "show me" button that animates the perfect line sweeping to the player's
   angle would teach faster than the static dashed line.
3. Curved cuts are the obvious sequel mechanic and would need a different
   scoring model entirely — a different product, not a mode.
