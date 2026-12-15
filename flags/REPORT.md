# Flagly — status report

Date: 15 December 2026 · Repo: `xdudash/GoApps-Lab` · Head at writing: `63e18bf`

## What it is

A flags-and-geography quiz for iPhone and iPad. 188 countries, four kinds of
question, five modes, six regions, a searchable atlas, and progress tracked per
country. No ads, no network, no account — it runs on a plane and keeps
everything on the device.

## Where it stands

| Piece | State |
| --- | --- |
| Web build (`web/`) | Finished. Plays start to finish, no console errors. |
| Content | 188 countries, 64 with a drawn flag, every one with a capital and coordinates. |
| Modes | Sprint, Survival, Time Attack, Marathon, Weak Spots. |
| Progression | 8 missions, per-country learning state, day streak, best score per mode × region. |
| Atlas | Searchable, filterable by region, a page per country with flag, globe and capital. |
| Interface | Redesigned: hero globe, mode screen, coloured region grid, amber/cyan on deep blue. |
| Sound | Synthesised in the browser, no audio files. |
| Ads | Code present, switched off (`ADS_ENABLED = false`), test unit ids only. |
| iOS app (`ios/`) | Xcode project exists — a WKWebView shell, never compiled. |
| App icon | 1024×1024, no alpha, in the asset catalog. |
| Store listing (`store/listing.md`) | Name, subtitle, keywords, description, promo text, privacy answers, review notes. |
| Screenshots (`store/screenshots/`) | 7 captions, 6.9" and 6.5", generated from the real build. |

## What is actually blocking submission

Three things, none of which can be done from a Linux container:

1. **It has never been compiled.** The Xcode project was written by hand. The
   first `open Flagly.xcodeproj` is also the first test of it.
2. **It has never run on a device.** Touch sizes, speaker sound, globe
   performance on an older phone — all unverified.
3. **Nobody outside the team has played it**, and the name has not been checked
   for availability.

## Decisions worth remembering

- **Four question types, not three.** Flag, capital, country-from-capital, and
  place-on-the-globe. The globe question is what makes it feel like geography
  rather than a flag flashcard deck.
- **Identical flags are never asked as flag questions.** Indonesia and Monaco
  share a flag exactly; a question with two right answers is a bug, not a
  challenge. They still appear in the atlas and in capital questions.
- **A custom URL scheme, not `file://`.** ES modules are refused from a file
  origin and local storage is not kept for one. Progress would have vanished.
- **No per-country history text.** 188 countries of invented history in a
  children's education app is an accuracy risk that is not worth taking. If it
  is wanted, it needs sourcing region by region.
- **Ads off for the first release.** The privacy answers say "data not
  collected", which is true today. Turning AdMob on means revisiting them and
  adding a tracking permission string.

## How to ship it

```
cd flags/ios && ./sync-web.sh && open Flagly.xcodeproj
```

Set the team, run on a device, then Archive → Distribute. The listing text and
screenshots are ready to paste and upload. Full steps in `ios/README.md`.

## If it comes back to development

The obvious next additions, in the order they would pay off:

1. Flags drawn for the remaining 124 countries (66 → 188) — the single biggest
   content gap.
2. A real feel pass with testers, including a child, per `../docs/process.md`.
3. Sourced country facts, region by region, starting with Europe's 48.
4. Localisation. The content is almost all proper nouns, so the interface is
   the only translation cost.
