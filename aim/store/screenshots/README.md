# Store screenshots — Flickshot

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules OUT=aim/store/screenshots W=440 H=956 DPR=3 node aim/web/tools/smoke.js
bash aim/store/screenshots/compose.sh
```

The capture plays real runs at 440×956 @3 (1320×2868, the 6.9" iPhone size) so
the scores, charts and statistics on screen are the game's own. `compose.sh`
adds the caption band and writes `6.9-*.png`, then rescales to `6.5-*.png`
(1242×2688). Re-run both after any interface change.
