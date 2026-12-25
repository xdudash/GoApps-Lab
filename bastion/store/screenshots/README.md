# Store screenshots — Keepfall

Generated from the real build, not from mockups.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &
NODE_PATH=/opt/npm-tools/node_modules node bastion/web/tools/storeshots.js
bash bastion/store/screenshots/compose.sh
```

The capture runs at 440×956 @3 (1320×2868, the 6.9" iPhone size). A gunner bot plays
battles 1–5 with real pointer drags (it asks the lords' own aiming solver for the
pull, then drags it on the canvas), recruits the Bomber and raises a banner, so
the stars, coins and unlocks on screen are earned in play.
`compose.sh` adds the caption band and writes `6.9-1…5.png`, then rescales to
`6.5-1…5.png` (1242×2688). `raw-0-home.png`, `raw-6-draft.png` and `raw-7-chronicle.png` are
extra captures that are not uploaded. Re-run both after any interface change.

| File | Shows |
| --- | --- |
| 6.9-1 | Aiming: the pull ring and the first stretch of the flight |
| 6.9-2 | A shot landing: blast, debris and damage on the keep |
| 6.9-3 | Victory with three stars |
| 6.9-4 | The Armory: squad units and recruit prices |
| 6.9-5 | The Realm: the campaign map |
