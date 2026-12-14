# Mockups

Screens are generated as SVG from `generate.py` so they stay editable and
diffable in the repository rather than being binary exports.

```
python3 generate.py      # writes screen-*.svg and sheet.svg
rsvg-convert -w 1500 sheet.svg -o sheet.png
```

| File | Screen |
|---|---|
| `screen-01-home.svg` | Rating, rank, component radar, daily challenge |
| `screen-02-modes.svg` | The five modes with personal bests |
| `screen-03-run.svg` | Play area during a Gridshot run |
| `screen-04-result.svg` | Run result, breakdown, trend |
| `screen-05-stats.svg` | Reaction histogram, score trend, Pro upsell |
| `screen-06-daily.svg` | Shareable daily challenge card |
| `sheet.svg` / `sheet.png` | All screens on one sheet |

Palette: lime `#D8FA3A`, background `#0D0E10`, surface `#16181C`,
muted `#8A8F98`, penalty `#FF4D4D`.
