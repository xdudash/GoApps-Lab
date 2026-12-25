# Store screenshots — Sinkhole

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node sinkhole/web/tools/storeshots.js
bash sinkhole/store/screenshots/compose.sh
```

The capture runs at 440×956 @3 (1320×2868, the 6.9" iPhone size). A thumb-stick
bot steers the hole with real pointer drags through towns 1–6 and one City Rush,
so the stars, scores, coins and unlocked looks on screen are earned in play.
`compose.sh` adds the caption band and writes `6.9-1…5.png`, then rescales to
`6.5-1…5.png` (1242×2688). `raw-0-home.png` and `raw-6-rushresult.png` are
extra captures that are not uploaded. Re-run both after any interface change.

| File | Shows |
| --- | --- |
| 6.9-1 | City Rush in play, rival holes and the live leaderboard |
| 6.9-2 | A Clean Sweep town being eaten |
| 6.9-3 | A town cleaned: three stars and coins |
| 6.9-4 | The hole looks shop |
| 6.9-5 | The towns map |
