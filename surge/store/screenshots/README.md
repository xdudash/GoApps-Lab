# Store screenshots — Surge

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node surge/web/tools/smoke.js --shots
bash surge/store/screenshots/compose.sh
```

`smoke.js --shots` plays real battles at 440×956 @3 (1320×2868, the 6.9" iPhone size)
through the game's own touch input and saves `raw-*.png` from the middle of play,
the result screen, the Squads screen and the Battle screen with upgrades. 
`compose.sh` adds the caption band and writes `6.9-*.png`, then rescales to
`6.5-*.png` (1242×2688). Re-run both after any interface change.
