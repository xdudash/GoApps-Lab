# Surge — Gate Rush

A cannon at the bottom, an enemy fort at the top, and gates in between that
multiply your units. Flood the lane, hold the wall, bring the fort down.

**Status:** web build finished and tested headless · iOS shell ready (`ios/`) · store listing and screenshots ready
**App Store name:** Surge: Gate Rush · **Bundle id:** `com.worldwork.surge` · team 6TU82NKL53

## What the player does

- **Hold anywhere** on the lane to fire; **slide** to move the cannon. Units run
  straight up the lane.
- **Gates.** Blue **×2 / ×3** gates multiply every unit that runs through
  them (a unit is multiplied once per gate). Blue **+N** gates release a batch
  of N, then recharge for a moment. Red **−N** gates eat units until their
  charge is gone, break, and come back a few seconds later. Some gates slide
  from side to side.
- **Enemies** march down from the fort: grunts, quick runners and big brutes
  with 26 hit points. A unit meeting an enemy trades hit points with it.
  Enemies that reach your wall damage it (brutes by 3); at zero the wall breaks
  and the battle is lost.
- **Champion.** Every shot charges the champion button; when it glows, tap it
  to launch a big unit that crushes small enemies, hits the fort hard, and
  spawns four units per extra multiple when it runs through a ×-gate.
- **Win** by bringing the fort's health to zero.

## Modes and progression

| Mode | What it is |
|---|---|
| **Levels** | 1–10 are hand-made, adding one idea each (×2, a choice of gates, red and + gates, moving gates and brutes, runners…; level 10 is a boss fort). From 11 on each level is generated from its number. Before it is handed out, the game plays it headless with the autopilot and **no upgrades**: once to measure how hard that layout can be hit (which sets the fort's health for a target length of about 35–60 s, rising with the level), and once for real. A layout the autopilot cannot win with half the wall standing is thrown away and the next variant is tried. Every tenth level is a boss fort. |
| **Daily Fort** | One generated fort a day, the same for every player, checked the same way. First win of the day pays a bonus. |

- **Stars:** by how much wall is left (80 % / 40 % / any).
- **Coins:** from every battle (more for wins, stars and a first clear), spent on
  **upgrades** on the Battle screen — fire rate (10 levels), unit type
  (Pip 1 hp → Guard 2 hp → Knight 3 hp) and champion charge (8 levels) — and on
  **eight squads** (unit looks only) in the Squads tab.
- **Stats:** levels won, stars, battles, wins, units sent, enemies down,
  biggest surge, champions, time, daily streak, and a chart of the last 20 battles.
- **Settings:** sound, haptics, delete all data, privacy policy.

Everything is saved in local storage and survives a reload or a kill.
`web/tools/balance.mjs` prints the autopilot's result for any range of levels,
with no upgrades and with everything maxed.

## Folders

| Folder | Contents |
|---|---|
| `web/` | The game: `index.html`, `css/`, `js/` (sim, levels, render, app, store, audio, fx, skins/upgrades, rng, ads flag) and `tools/` (smoke test, balance check) |
| `ios/` | WKWebView shell; `ios/sync-web.sh` copies `web/` in (without `tools/`) |
| `store/` | `listing.md` and `screenshots/` |
| `privacy.html` | Privacy policy for `https://www.naoberuky.com/dev/privacy/surge.html` |

No ads (`ADS_ENABLED = false`, no SDK, no ad wording), no purchases, no network.
