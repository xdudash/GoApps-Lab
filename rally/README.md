# Rally — Crowd Takeover

Lead a crowd through a sunny city. Everyone you walk past joins you; bigger
crowds take smaller ones. Ninety seconds to be the biggest crowd in town.

**Status:** web build finished and tested headless · iOS shell ready (`ios/`) · store listing and screenshots ready
**App Store name:** Rally: Crowd Takeover · **Bundle id:** `com.worldwork.rally` · team 6TU82NKL53

## What the player does

- **Drag anywhere** to lead. A floating stick appears under the thumb; a press
  alone already starts walking toward that point.
- **Walk into people.** Grey walkers on the streets join your crowd and fall in
  behind your leader in a tight formation. The pops climb a scale while a
  sweep lasts.
- **Take smaller crowds.** When your crowd touches a rival with a clear edge in
  size (about 6% more), it takes their people a few at a time; catch their
  leader and they are out. Near-even crowds just shoulder each other apart.
- **Avoid bigger crowds.** Every rival carries a size tag: red with a "!" means
  it can take you, a small arrow under the tag means you can take it. Arrows at
  the edge of the screen point to rivals out of view.
- **Rush hour.** Twice a round a large group steps off at one stop; an orange
  arrow points to it. Rivals hear about it a moment later than you.
- **Pick-ups.** A megaphone widens your reach for 7 s; sneakers make you faster for 5 s.

A round lasts 90 seconds, or ends early when only one crowd is left.

## Modes and progression

| Mode | What it is |
|---|---|
| **Cities** | Levels. 1–10 are hand-made, one idea at a time: gathering (no rivals), one rival, the top-2 goal, pick-ups, then more rivals. From 11 on each city is generated from its number — the same city for everyone — with a rising curve of size, rival count (up to 8) and rival skill. Most ask for the top 2, every third for 1st, every tenth is a **capital**: first place against eight rivals. |
| **Daily City** | One city a day, the same for every player (seeded by the date): 6 rivals, top 3 earns the daily bonus. Best result and a day streak are kept. |

- **Stars:** 1 for the goal, 2 for finishing 1st, 3 for 1st with at least twice the runner-up (in city 1: for speed).
- **Coins:** earned every round (more for clearing, stars and a first clear) and
  spent on **eight crews** in the Crews tab — a colour and a leader banner each.
  Rivals never wear a colour close to yours.
- **Stats:** cities cleared, stars, first places, best crowd, people gathered,
  crowds taken, rounds, time, daily streak, coins, and a chart of the last 20 rounds.
- **Settings:** sound, haptics, delete all data, privacy policy.

Everything is saved in local storage and survives a reload or a kill.

## Fairness

Rivals use the same brain as the built-in autopilot but are slower (80–85 % of
your speed), react later, sometimes miss a threat, and their reach is slightly
shorter. `web/tools/balance.mjs` plays cities headless with the autopilot in
your seat: it clears all of 1–10 and about 80 % of 11–100 on the first try.

## Folders

| Folder | Contents |
|---|---|
| `web/` | The game: `index.html`, `css/`, `js/` (sim, levels, render, app, store, audio, fx, skins, rng, ads flag) and `tools/` (smoke test, balance check) |
| `ios/` | WKWebView shell; `ios/sync-web.sh` copies `web/` in (without `tools/`) |
| `store/` | `listing.md` and `screenshots/` |
| `privacy.html` | Privacy policy for `https://www.naoberuky.com/dev/privacy/rally.html` |

No ads (`ADS_ENABLED = false`, no SDK, no ad wording), no purchases, no network.
