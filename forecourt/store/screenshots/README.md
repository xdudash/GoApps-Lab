# Store screenshots — Forecourt

Generated from the real build, not from mockups. Nothing here is drawn by hand.

```
cd /path/to/GoApps-Lab
python3 -m http.server 8788 &          # serve the repo
node forecourt/store/screenshots/capture.mjs
bash forecourt/store/screenshots/compose.sh
```

`capture.mjs` plays the game — it buys cars at the auction, inspects them,
repairs what pays, prices them and takes an enquiry — and photographs seven
screens at 440×956 @3, which is 1320×2868, the 6.9" iPhone size. Nothing in the
shots is mocked up: every price, fault and car is one the game produced.

`compose.sh` lays each shot on a gradient with its caption and writes
`6.9-*.png`, then rescales them to `6.5-*.png` (1242×2688) for the older size.
Apple accepts those two sizes for every current iPhone.

Re-run both after any interface change. Screenshots that no longer match the
app are a review rejection under 2.3.
