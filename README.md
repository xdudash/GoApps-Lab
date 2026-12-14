# GoApps Lab

Every product the studio builds lives here. One folder per product; everything
about that product lives inside its folder.

## Layout

```
/docs                     Studio-wide standards: process, release checklist
/shared/web/core/         The arcade kit: the shell every game runs inside
/shared/web/tools/        Headless check that plays every game end to end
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
| [`aim/`](aim/) | **Flickshot** — touch aim trainer with ranked modes | Web build playable |
| [`trace/`](trace/) | **Trace** — follow the line without leaving it | Web MVP playable |
| [`halve/`](halve/) | **Halve** — cut a shape into exact halves | Web MVP playable |
| [`pour/`](pour/) | **Pour** — fill to an exact volume | Web MVP playable |
| [`trap/`](trap/) | **Trap** — clay shooting, lead the target | Web MVP playable |
| [`spot/`](spot/) | **Spot** — asynchronous penalty duels | Web MVP playable |
| [`flags/`](flags/) | **Flags** — flags and capitals against the clock | Web MVP playable |
| [`weave/`](weave/) | **Weave** — one road, the same for everyone each day | Web MVP playable |

## Starting a new product

```bash
cp -r _template <product-slug>
```

Then fill `<product-slug>/README.md` before writing any code. If the README
cannot be written convincingly — in particular the "why this product exists"
and "growth" sections — that is a signal to reconsider the product rather than
to start building it.

## The arcade kit

Every game runs inside one shared shell — [`shared/web/core`](shared/web/core/) —
which owns the screens, the run loop, persistence, ranks, the daily challenge,
the result screen, audio and charts. A game supplies only its own mechanic,
typically a single file of two to three hundred lines.

Seven games were built in parallel. Without one shell they would have become
seven codebases with seven copies of the same storage bug.

```bash
python3 -m http.server 8788                               # from the repo root
NODE_PATH=/opt/npm-tools/node_modules \
  node shared/web/tools/smoke.js                          # plays all seven headless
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
