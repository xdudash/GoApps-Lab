# Store screenshots — Tally

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node tally/store/screenshots/capture.js
bash tally/store/screenshots/compose.sh
```

`capture.js` clears storage, then plays levels 1–9 and four endless runs
through the real run engine (fast-forwarded, steered by the engine's own route
bot) so the stars, coins and statistics are earned. The shown runs are played
in real time at 440×956 @3 (1320×2868, the 6.9" iPhone size):

| File | What it shows |
|---|---|
| `raw-1-run.png` | Level 10, a block being counted down (the frame is held for the picture) |
| `raw-2-daily.png` | The day's track, a long snake among the walls |
| `raw-3-done.png` | Level 10 finished, three stars |
| `raw-4-shop.png` | The snake shop after buying Orchid with earned coins |
| `raw-5-stats.png` | The statistics screen |

`compose.sh` adds the caption band and writes `6.9-1..5.png`, then rescales to
`6.5-1..5.png` (1242×2688). Re-run both after any interface change.
