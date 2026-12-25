# Flickshot — Aim Trainer

A touch aim trainer for iOS. Not a game with levels — a trainer with a
measurable personal curve, the way a running app measures pace.

**Status:** store-ready — iOS build compiles, listing and screenshots in `store/` (see `REPORT.md`)
**App Store name:** Flickshot: Aim Trainer
**Bundle id:** `com.worldwork.flickshot`

## What the player does

Targets appear in a play area. The player hits them with a finger. Every press
is timestamped to the millisecond, so each run produces a decomposed result —
reaction, travel, accuracy, consistency — rather than a single score.

Five modes, each measuring a different component of aim:

| Mode | Measures | Shape of a run |
|---|---|---|
| **Gridshot** | Speed | Three targets at once for 60 s; hit one, another spawns |
| **Flick** | Travel | One target at a time, random position, 30 of them |
| **Track** | Stability | Hold a finger on a target that keeps moving, 45 s |
| **Switch** | Switching | Two targets, only the bright one counts — alternate |
| **Filter** | Discrimination | Hit lime, never hit red; a red hit is a penalty |

Each mode's primary metric maps onto a 0–1000 score. Accuracy is a multiplier,
not a separate number, so a fast sloppy run scores below a slightly slower
clean one. The profile rating is the mean of the best score in each of the five
modes, which means an untrained mode drags the rating down and the player is
pushed to train the weak component rather than farm the strong one.

## Why this product exists

There is continuous search demand for `aim trainer`, `reaction test` and
`aim practice` from the FPS audience, and the mobile supply against it is weak.
This is the one direction on the studio's shortlist where organic traffic can
be expected without a user-acquisition budget — which matters, because the
studio does not buy traffic.

Existing mobile "aim trainers" are tap-the-dot toys with a high score. This one
treats the user as an athlete: every run kept, progress shown as a trend over
weeks, ranks derived from the distribution rather than from arbitrary
thresholds.

## Growth

The daily challenge is one fixed sequence per calendar day, identical for every
player worldwide, one attempt, with a shareable result card. A fixed, identical,
shareable daily result is the only growth loop that works reliably without paid
acquisition.

## Monetization

Rewarded video for the detailed per-run analysis, a capped interstitial between
runs, and a `Pro` subscription for full history and custom routines. Trainers
monetize through subscription far better than casual games monetize through
ads, so Pro is the main revenue line, not a side one.

## Folders

| Folder | Contents |
|---|---|
| [`docs/`](docs/) | [`SPEC.md`](docs/SPEC.md) — modes, scoring formulas, ranks, analytics, scope |
| [`mockups/`](mockups/) | Screen mockups as SVG, their generator, and screenshots of the real build |
| [`web/`](web/) | The playable web build — the reference implementation |
| `ios/` | Flutter port — not started |

## Running the web build

```bash
cd web
python3 -m http.server 8777
# http://127.0.0.1:8777/
```

See [`web/README.md`](web/README.md) for the module layout and the headless test.

## Next step

The prototype gate in [`../docs/process.md`](../docs/process.md): five people
outside the team play the web build. If fewer than three start a second run
unprompted, the product is dropped before the iOS port is written.
