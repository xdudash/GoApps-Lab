# GoApps Lab

Every product the studio builds lives here. One folder per product; everything
about that product lives inside its folder.

## Layout

```
/docs                     Studio-wide standards: process, release checklist
/tools/                   Headless check that plays every game end to end
/_template/               Copy this to start a new product
/<product>/
    README.md             What this product is, in English — read this first
    docs/
        SPEC.md           Mechanics, formulas, scope, analytics
    mockups/              Screen mockups and their generator
    web/                  Web build — written and validated first
    ios/                  Flutter / iOS port — written after the web build proves out
```

**Every product folder starts with a `README.md` that explains, in plain
English, what the product is and what the player actually does.** Anyone — a
partner, a contractor, a future team member, or an agent — should understand
the product from that one file without opening anything else. A folder without
it is not finished.

## Products

| Folder | Product | Status |
|---|---|---|
| [`forecourt/`](forecourt/) | **Forecourt** — used-car dealer tycoon | 1.0 submitted to the App Store |
| [`aim/`](aim/) | **Flickshot** — touch aim trainer with ranked modes | Store-ready: iOS builds, listing, screenshots |
| [`trace/`](trace/) | **Trace** — follow the line without leaving it | Store-ready: iOS builds, listing, screenshots |
| [`halve/`](halve/) | **Halve** — cut a shape into exact halves | Store-ready: iOS builds, listing, screenshots |
| [`pour/`](pour/) | **Pour** — fill to an exact volume | Store-ready: iOS builds, listing, screenshots |
| [`trap/`](trap/) | **Trap** — clay shooting, lead the target | Store-ready: iOS builds, listing, screenshots |
| [`spot/`](spot/) | **Spot** — asynchronous penalty duels | Store-ready: iOS builds, listing, screenshots |
| [`flags/`](flags/) | **Flags** — flags and capitals against the clock | Store-ready: iOS builds, listing, screenshots |
| [`weave/`](weave/) | **Weave** — one road, the same for everyone each day | Store-ready: iOS builds, listing, screenshots |
| [`tumble/`](tumble/) | **Tumble** — marbles off a belt into matching jars | Store-ready: listing, screenshots, iOS project |
| [`grain/`](grain/) | **Grain** — drain falling sand to empty a picture | Store-ready: listing, screenshots, iOS project |
| [`bastion/`](bastion/) | **Keepfall** — turn-based toy castle siege against an AI | Store-ready: listing, screenshots, iOS project |
| [`sinkhole/`](sinkhole/) | **Sinkhole** — a hole that swallows the town | Store-ready: listing, screenshots, iOS project |
| [`claim/`](claim/) | **Claim** — loop back home to claim land from rivals | Store-ready: listing, screenshots, iOS project |
| [`spiral/`](spiral/) | **Spiral** — turn the tower, drop through the rings | Store-ready: listing, screenshots, iOS project |
| [`rally/`](rally/) | **Rally** — grow the biggest crowd in the city | Store-ready: listing, screenshots, iOS project |
| [`surge/`](surge/) | **Surge** — fire through multiplier gates at a fort | Store-ready: listing, screenshots, iOS project |
| [`glaze/`](glaze/) | **Glaze** — one-swipe slide puzzle that paints tiles | Store-ready: listing, screenshots, iOS project |
| [`tally/`](tally/) | **Tally** — number snake that pays its way through blocks | Store-ready: listing, screenshots, iOS project |

## Starting a new product

```bash
cp -r _template <product-slug>
```

Then fill `<product-slug>/README.md` before writing any code. If the README
cannot be written convincingly — in particular the "why this product exists"
and "growth" sections — that is a signal to reconsider the product rather than
to start building it.

## What each game contains

Every game ships with two modes that each keep their own best and their own
scoring curve, four missions written against that game's own numbers, a daily
challenge seeded identically for every player, a statistics screen with score
history and a run-by-run result breakdown — and its own sound design, impact
feedback and animated home motif.

## Advertising

All eight arcade games ship with advertising switched off: `ADS_ENABLED` is `false` in each
game's own `web/js/ads.js`. The placements, the per-game frequency cap, the
rewarded flow, the consent gate and the remove-ads purchase remain written and
are switched on by that one flag, with real unit ids in place of the test ones
that are already there.

## Independence

Every game is a standalone build: its own HTML, its own stylesheet and palette,
its own storage, its own audio, its own advertising logic and its own mechanic.
No game imports anything from another, and none of them share a framework.
Changing one cannot break another.

The only shared thing in this repository is `tools/smoke.js`, a development
script that plays every game headlessly — it ships with nothing.

```bash
python3 -m http.server 8788                              # from the repo root
NODE_PATH=/opt/npm-tools/node_modules node tools/smoke.js
```

## Workflow

1. `README.md` and `docs/SPEC.md` before any code.
2. Mockups define the visual target.
3. The **web build comes first** — cheap to iterate and testable by real people
   in a browser within minutes.
4. The web build must pass the prototype gate in [`docs/process.md`](docs/process.md)
   before the iOS port is started.
5. [`docs/checklist.md`](docs/checklist.md) must be fully ticked before release.
6. Commits go straight to `main`. No pull requests, no review gates.

## Brand

- Lime `#D8FA3A` on near-black `#0D0E10`
- Mark: three crossing round-capped strokes (asterisk)
- Wordmark: bold white, tight tracking
