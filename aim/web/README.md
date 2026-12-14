# Flickshot — web build

The web build is the reference implementation. The iOS build is a port of it,
not a parallel design.

## Run it

```bash
cd aim/web
python3 -m http.server 8777
# open http://127.0.0.1:8777/
```

A server is required: the app uses ES modules, which browsers refuse to load
over `file://`.

## Layout

```
index.html        screen markup, one <section> per screen
css/style.css     the whole visual system
js/app.js         routing, screen rendering, run lifecycle
js/engine.js      play area: targets, input timing, rendering, effects
js/modes.js       the five modes
js/score.js       scoring curves, ranks, rating
js/storage.js     versioned localStorage schema
js/charts.js      radar, trend, histogram
js/audio.js       synthesised feedback (no audio assets)
js/rng.js         seeded PRNG, shared with the iOS build
tools/smoke.js    headless run of every mode + screenshots
```

## Tests

```bash
python3 -m http.server 8777 &
NODE_PATH=/opt/npm-tools/node_modules node tools/smoke.js
```

Plays all five modes in a headless browser, asserts each produces a scored run,
reports console errors and writes screenshots to `../mockups/shots/`.

## Timing

Reaction is measured from the `pointerdown` event's own `timeStamp`, not from
the animation frame that follows it, so rendering latency is excluded from the
number. Every target records its spawn instant; the difference is the reaction.

## Not in this build

Global leaderboards and account sync need a backend and are out of scope for
v1 (`docs/SPEC.md` §11). The daily challenge is seeded and identical for every
player, but the ranking shown is local until that backend exists.

## Debug hook

`window.__flickshot` exposes the engine, store and router. It exists so the
headless test can locate targets drawn on a canvas.
