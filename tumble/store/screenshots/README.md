# Store screenshots — Tumble

Generated from the real build during real play, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node tumble/web/tools/shots.js
bash tumble/store/screenshots/compose.sh
```

`shots.js` starts from empty storage, plays levels 1–5 and the daily box with the game's own
solver choosing the jars (that is where the coins and statistics on screen come from), then
captures level 6 in play, its win sheet, level 10 in play (unlocked directly for this shot, so its
twists are on screen), the shop and the level map at
440×956 @3 (1320×2868, the 6.9" size). `compose.sh` adds the caption band and writes
`6.9-*.png`, then rescales to `6.5-*.png` (1242×2688). Re-run both after any interface change.

| File | Shows |
| --- | --- |
| `6.9-1` | Level 6: belt running, jars filling |
| `6.9-2` | Level 10: wrapped jars, mystery marbles and the locked dock |
| `6.9-3` | Level complete sheet with the filled jars |
| `6.9-4` | Shop, marble finishes |
| `6.9-5` | Level map |
