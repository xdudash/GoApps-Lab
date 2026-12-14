# GoApps Arcade Kit

The shell every game in this repository runs inside. It owns the screens, the
run loop, persistence, ranks, the daily challenge, the result screen, audio and
charts. A game supplies only its own mechanic.

```
shell.js     screens, run loop, scoring, result — boot(game)
shell.css    the whole visual system
store.js     versioned localStorage, namespaced per game
score.js     curve -> 0..1000, accuracy multiplier, ranks
rng.js       mulberry32 and the daily seed
audio.js     synthesised feedback, no assets
charts.js    radar, trend, histogram
```

## A game

```js
import { boot } from '../../../shared/web/core/shell.js';

boot({
  id: 'halve', name: 'Halve',
  rules: 'Cut the shape into two equal halves.',
  hint: 'One swipe per shape',
  curve: { floor: 0.12, ceil: 0 },     // floor > ceil inverts: lower is better
  useAccuracy: false,
  init(g) {},                          // set up a run
  down(g, p) {}, move(g, p) {}, up(g, p) {},
  update(g, dt) {}, draw(g, c) {},
  hud(g)      { return [{v:'1/10',k:'SHAPE'}, {v:'',k:''}, {v:'2.1%',k:'ERROR'}]; },
  progress(g) { return 0; },
  done(g)     { return false; },
  metric(g)   { return 0; },
  breakdown(g){ return [{ name: 'Mean error', value: '2.1%', frac: 0.8 }]; }
});
```

`g` carries `cv`, `c`, `w`, `h`, `rng`, `seed`, `daily`, `elapsed`, `now`,
`custom`, `pointer`, `overlay` (a DOM layer over the stage, for games that need
buttons), `snd`, `buzz()` and `finish()`.

Set `usesCanvas: false` for a game that lives entirely in the overlay, and
`countdown: false` for one that should not start with a three-count.

## Why a shared kit

Seven games are being built in parallel. Without one shell they would become
seven codebases with seven versions of the same storage bug. Everything that is
not the mechanic itself — ranks, the daily seed, the result screen, the trend
chart, the audio envelope — is written once and fixed once.
