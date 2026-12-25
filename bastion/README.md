# Keepfall — Toy Castle Siege

*(folder and Xcode project: `bastion`)*

Two toy-block castles face each other across a hill. You and a
computer-controlled lord take turns firing at each other's keep until one
falls.

**Status:** web build finished and smoke-tested; iOS shell, icon, listing and screenshots ready · not yet uploaded
**App Store name:** Keepfall: Toy Castle Siege · **Bundle id:** `com.worldwork.bastion` · Xcode target `Bastion`, home-screen name `Keepfall`

## What the player does

Before a battle, draft three units (at least one that never rests). On your
turn, tap a unit at the bottom, press anywhere on the field, pull back and let
go — like a slingshot. A ring shows the strength, a label the power and angle,
and dots show the first half-second of the flight; the wind (shown at the top,
new every round) bends the rest.

The field is a grid of blocks on destructible earth: wood (2 hits), stone (4),
iron (8). Blasts crack and break blocks. After every impact the game finds the
blocks that no longer stand on the ground and drops each connected piece as one
rigid body; a piece that falls two rows or more breaks on landing, and a keep
that falls takes damage. Destroy the enemy keep before yours goes.

## Units

| Unit | Effect | Rests |
| --- | --- | --- |
| Catapult | Stone, small blast | never |
| Archers | Five arrows: splinter wood, chip stone | never |
| Mason | Crate that becomes a 2×3 stone wall where it lands | 2 turns |
| Bomber | Bounces once, then a big blast | 2 turns |
| Iron Ram | Punches through up to four blocks | 1 turn |
| Firepot | Sets wood alight; fire spreads each round | 2 turns |
| Scatter | Splits into three at the top of its arc | 1 turn |

Catapult, Archers and Mason are owned from the start; the other four are
recruited with coins.

## Modes

| Mode | What it is |
| --- | --- |
| **Campaign** | Battles 1–10 are hand-built: ten named lords, each with its own castle, squad, keep strength, wind and hill, and a steadier aim. From 11 on a seeded generator builds a castle and both sides use the same plan; the lord gets a tougher keep, but its aim error never drops below a floor. After round 14 both keeps crumble a little each round, so no battle stalls. |
| **Daily siege** | One castle a day from the date, the same castle, squad and wind sequence for everyone; it does not shoot back; eight shots. ★★★ in ≤3, ★★ in ≤5, ★ in ≤8. Each day's castle is verified before play: a perfect-aim reference gunner must topple it in six shots or the castle is rebuilt from the next seed. The result screen shows that par. |

The lord aims with the same solver the game uses everywhere: it traces shots
through the real field and wind, picks the best, and then its hand shakes by
the lord's error. Headless tests (a perfect-aim player vs the lords, 10 seeds per level) won
every battle at levels 1–10 and at the sampled endless levels 11, 15, 20, 25,
30, 40, 60 and 100. A player with 4° of aim error wins 40–100% depending on
the level, which is the intended curve.

## Progression

- **Coins** for every battle (more for a win and for new stars) and the daily.
- **Armory:** recruit the four extra units; **Banners:** eight colours (one
  free, seven bought) for roofs, keep, flag and shot trail.
- **Realm:** the campaign map with each lord, their keep and squad, and stars.
- **Stars:** win with ≥70% of your keep for ★★★, ≥35% for ★★.
- **Chronicle:** last 20 battles, won/lost, best streak, quickest win, shots,
  blocks broken, dailies, day streak.
- **Settings:** sound, haptics, how to play, delete all data.

All state is one `localStorage` key, `goapps.keepfall.v1`.

## Onboarding

The first battle shows an animated hand pulling back and one line, "Pull back ·
let go", until the first shot.

## Folders

| Folder | Contents |
| --- | --- |
| [`web/`](web/) | The game: `index.html`, `css/`, `js/` (data, world physics, AI, daily verification, renderer, audio, store, app) |
| `web/tools/` | `smoke.js` (headless play test), `storeshots.js` (store captures) |
| `ios/` | WKWebView shell (`Bastion.xcodeproj`), icon, `sync-web.sh` |
| `store/` | `listing.md`, `screenshots/` |
| `privacy.html` | Privacy policy, for `https://www.naoberuky.com/dev/privacy/bastion.html` |

## Advertising

None. `web/js/ads.js` holds `ADS_ENABLED = false` and nothing else; there is no
ad wording, no ad placement and no purchase anywhere in the interface.
