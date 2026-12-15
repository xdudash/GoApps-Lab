# Store assets — Flags

| File | What it is |
|---|---|
| [`listing.md`](listing.md) | Name, subtitle, keywords, description, privacy answers, review notes |
| [`screenshots/`](screenshots/) | Captioned App Store screenshots at both required sizes |

## Regenerating the screenshots

They are generated from the real build, not mocked up, so they cannot drift away
from what the app actually looks like.

```bash
python3 -m http.server 8788            # from the repo root
NODE_PATH=/opt/npm-tools/node_modules \
  node flags/store/screenshots/capture.js
flags/store/screenshots/compose.sh
```

`capture.js` seeds a demo profile first — scores, a streak, learning progress —
so the screenshots show a used app rather than an empty one. The profile is
ordinary play data; nothing in it is a fabricated review, rating or endorsement.

`compose.sh` lays each screen on a captioned background and writes both the
1320×2868 and 1242×2688 sets.
