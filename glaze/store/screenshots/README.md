# Store screenshots — Glaze

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node glaze/store/screenshots/capture.js
bash glaze/store/screenshots/compose.sh
```

`capture.js` clears storage, then plays levels 1–23 through the game's own
swipe handler (two of them a move over par, so the map shows honest two-star
levels), and captures at 440×956 @3 (1320×2868, the 6.9" iPhone size):

| File | What it shows |
|---|---|
| `raw-1-play.png` | Level 24 (a generated board with a stud) part-way through |
| `raw-2-daily.png` | The day's board, mid-play |
| `raw-3-done.png` | Level 24 fired into its mosaic, result card up |
| `raw-4-shop.png` | The glaze shop after buying Persimmon with earned coins |
| `raw-5-map.png` | The studio map with the first room cleared |

`compose.sh` adds the caption band and writes `6.9-1..5.png`, then rescales to
`6.5-1..5.png` (1242×2688). Re-run both after any interface change.
