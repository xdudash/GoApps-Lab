# Store screenshots — Pour

Generated from the real build, not from mockups. Nothing here is drawn by hand.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &          # serve the repo
node pour/store/screenshots/capture.js
bash pour/store/screenshots/compose.sh
```

`capture.js` seeds an ordinary play profile into local storage — scores, best
pours, stars, a streak — then photographs seven screens at 440×956 @3, which is
1320×2868, the 6.9" iPhone size. Three of the shots are taken during a real
pour, holding and releasing the pointer the way a player would.

`compose.sh` lays each shot on a gradient with its caption and writes
`6.9-*.png`, then rescales them to `6.5-*.png` (1242×2688) for the older size.
Apple accepts those two sizes for every current iPhone.

Re-run both after any interface change. Screenshots that no longer match the
app are a review rejection under 2.3.
