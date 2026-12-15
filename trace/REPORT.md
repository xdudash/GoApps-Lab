# Trace — status report

Date: 15 December 2026 · Repo: `xdudash/GoApps-Lab` · Head at writing: `029dc24`

## What it is

A steady-hand game for iPhone and iPad. One drag along a line, scored on time
and on how far the finger wandered. Leaving the line never ends a run — it
costs time. Every other game in this genre ends the attempt on contact, and
that is the thing being fixed.

App Store name: **Steadyline: Trace the Line**. Bundle id `com.worldwork.trace`.

## Where it stands

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Plays start to finish, no console errors. |
| Content | 24 courses in 4 chapters, 11 path shapes, 72 stars. |
| Modes | Classic, Precision, Time Attack, Endless, plus a daily path. |
| Progression | Stars, chapter unlocks at 6/16/30, 8 missions, day streak, per-course best times. |
| Ghosts | Your best run on a course replays as a dot on the next attempt. |
| Interface | The studio's new visual language, cyan-led, with a Courses tab and star targets on the result. |
| Sound | Synthesised in the browser, no audio files. |
| Ads | Code present, switched off (`ADS_ENABLED = false`), test unit ids only. |
| iOS app (`ios/`) | Xcode project — a WKWebView shell, never compiled. |
| App icon | 1024×1024, no alpha, drawn by the game's own path generator. |
| Store listing (`store/listing.md`) | Name, subtitle, keywords, description, privacy answers, review notes — all limits checked. |
| Screenshots (`store/screenshots/`) | 7 captions, 6.9" and 6.5", two taken mid-run. |

## What is actually blocking submission

1. **It has never been compiled.** The Xcode project was written by hand.
2. **It has never been played with a finger.** The whole game is one drag; a
   trackpad proves nothing about a thumb, and the star targets were set for a
   hand that has not yet tried them.
3. **Nobody outside the team has played it**, the name is unchecked, and there
   is no privacy-policy page.

## Decisions worth remembering

- **Drifting costs time, it never ends the run.** The one decision the whole
  design rests on. If a future version ever "fixes" this by ending runs on
  contact, it has become the clone it was written against.
- **Star targets are derived, not fixed.** They come from the path's own length
  and lane width at the size it is actually drawn, so a tall phone is not an
  advantage and a small one is not a punishment. The constants behind them are
  a judgement and need real data — `docs/SPEC.md` §5.
- **Course runs are scored against their own targets**, not the Classic curve.
  Otherwise a stroll through a short course pays the same 1000 as a hard one,
  and inflates the Classic ranking on the way.
- **Endless always ends.** The lane closes and the drift allowance shrinks with
  every path, and it stops at 25. A mode a perfect player could play forever is
  a screensaver, not a mode.
- **Ghosts are stored as fractions of the path, not coordinates**, so a ghost
  recorded on one screen replays correctly on another.
- **A custom URL scheme, not `file://`** — ES modules are refused from a file
  origin and local storage is not kept for one. Stars would have vanished.

## A bug worth not repeating

The path resampler could step past the end of a segment and keep going, which
inflated every path's measured length several times over — one course measured
10,248 px on a 390×700 screen, roughly fourteen screen heights — and put a fine
wobble into the drawn line. It was found by printing the lengths of all 24
courses side by side, not by looking at the screen: the drawn path looked
plausible. Measure the thing, do not eyeball it.

## How to ship it

```
cd trace/ios && ./sync-web.sh && open Steadyline.xcodeproj
```

Set the team, run on a device, trace a full course with a thumb, then Archive →
Distribute. The listing text and screenshots are ready. Full steps in
`ios/README.md`.

## If it comes back to development

1. Re-calibrate the star targets from real runs. Nothing else here matters as
   much: targets that are unreachable make the courses feel broken, and targets
   that are free make the stars worthless.
2. More courses are cheap — a course is six lines in `web/js/courses.js`. More
   *shapes* are what adds variety.
3. An online board for the daily path. It is the one feature that needs a
   server, and the one that would make a shared result worth posting.
