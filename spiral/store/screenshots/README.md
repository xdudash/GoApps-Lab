# Store screenshots — Spiral

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node spiral/web/tools/storeshots.js
bash spiral/store/screenshots/compose.sh
```

The capture plays real rounds with the test bot (real swipes through the game's own input handler) at 440×956 @3 (1320×2868, the 6.9" iPhone size) so
the scores, charts and statistics on screen are the game's own. `compose.sh`
adds the caption band and writes `6.9-*.png`, then rescales to `6.5-*.png`
(1242×2688). Re-run both after any interface change.
