# Spiral — Ring Drop

A ball bounces on top of a tall tower of stone rings. Every ring has gaps.
You turn the tower; the ball drops through whichever gap you put under it.
Reach the bottom pad to clear the level.

**Status:** web build finished and played end to end by its smoke test · iOS shell with icon · store listing and screenshots ready
**App Store name:** Spiral: Ring Drop · **Bundle id:** `com.worldwork.spiral` · team 6TU82NKL53

## What the player does

- **Drag sideways** anywhere on the screen to turn the tower. The front of the
  tower follows the finger; the ball only ever moves up and down.
- **Gaps** let the ball fall to the next ring. Each ring passed scores 10 × how
  many rings in a row you have fallen without a bounce.
- **Stone** bounces the ball back up.
- **Dark glowing segments** end the run if the ball lands on them.
- **Three rings in a row** without touching anything sets the ball alight;
  the next ring it touches shatters — stone or dark — and scores 50.
- **Some rings turn by themselves**, in either direction and at their own speed.
- **The gold pad** at the bottom clears the level (+100).

Stars (1–3) reward falling more than bouncing: fewer bounces per ring, more
stars.

## Progression

- **Levels 1–10** are hand-made, one idea each: the first turn (a ghost hand
  and a dotted outline of the gap to aim for), the first dark segments,
  narrower gaps, three stacked gaps that teach the shatter, a ring that turns
  on its own, rings with two ways down, turning rings with teeth, tight gaps,
  faster turns, and a final mix.
- **Level 11 on** comes from a seed, so level n is always the same tower.
  Ring count, gap width, dark segments and turning rings rise slowly and are
  capped. Every generated tower is checked: every ring has a gap, a still ring
  never has a dark segment straight under the gap above it, and dark
  segments are kept to a third of a ring.
- **Five worlds** (Dusk, Lagoon, Ember, Neon, Frost), ten levels each, then
  they repeat with harder towers. Each world has its own sky, stone, pillar
  and hazard colours.
- **Coins** from score, shattered rings and cleared levels; **9 balls** to buy,
  each with its own glaze and trail.
- **Tower map** with stars per level, **Stats** with the last 20 scores and
  lifetime totals, a **day streak**.
- **Daily Tower** — one seeded tower per date, the same for every player.
  Best score of the day is kept; the first clear of the day pays a bonus.

## Files

| Path | What |
|---|---|
| `web/` | The game: `index.html`, `css/style.css`, `js/` (`game.js` physics, projection and drawing; `levels.js` towers and generator; `themes.js` worlds; `skins.js` balls; `app.js` screens and input; `store.js`; `audio.js`; `rng.js`; `ads.js` switch, off) |
| `web/tools/smoke.js` | Headless test: clears levels 1–3 and the daily at 390×844 and 440×956 |
| `web/tools/storeshots.js` | Captures the raw App Store screenshots from real play |
| `ios/` | WKWebView shell, Xcode project, icon |
| `store/` | Listing, screenshots |
| `docs/SPEC.md` | Rules and numbers |
| `privacy.html` | Privacy policy, to be served at `https://www.naoberuky.com/dev/privacy/spiral.html` |

## How it is drawn

No 3D engine: each ring is an annulus projected at a tilt (ellipses with a
0.36 squash), cut into 12 segments. Rings are painted from the bottom of the
screen up, with the pillar section above each ring and the ball slotted in
between, so higher rings cover lower ones. Segment tops are lit from the front
left, outer rims and the walls at the edges of gaps are darker, the pillar has
a cylindrical gradient and grooves that turn with the tower.

## Advertising

None. `ADS_ENABLED = false` in `web/js/ads.js`, no SDK in the iOS project, and
nothing in the interface mentions ads or purchases.
