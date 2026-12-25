# Store screenshots — Grain

Generated from the real build during real play, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node grain/web/tools/shots.js
bash grain/store/screenshots/compose.sh
```

`shots.js` starts from empty storage, plays pictures 1–5 and the daily dune (a bot that adds
the front bucket whose colour is showing at the bottom of the picture), then captures picture 6
a quarter poured, its finished sheet, picture 7 halfway, the gallery and the market at 440×956
@3 (1320×2868, the 6.9" size). `compose.sh` adds the caption band and writes `6.9-*.png`,
then rescales to `6.5-*.png` (1242×2688). Re-run both after any interface change.

| File | Shows |
| --- | --- |
| `6.9-1` | Picture 6 in play, buckets on the belt |
| `6.9-2` | Picture 7 halfway, sand slumping |
| `6.9-3` | Finished sheet with the restored picture |
| `6.9-4` | Gallery |
| `6.9-5` | Market, bucket styles |
