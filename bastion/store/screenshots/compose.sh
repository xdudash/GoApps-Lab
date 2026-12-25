#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9"), captured by web/tools/storeshots.js
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#9FD3EE"; BG2="#F4E4C1"; INK="#3A2A1E"; MUT="#6E5440"; ACC="#D9483B"
FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/bs_bg.png
  convert /tmp/bs_bg.png \
    -font "$FONT_B" -pointsize 88 -fill "$INK" -gravity north \
    -annotate +0+180 "$title" \
    -font "$FONT_S" -pointsize 44 -fill "$MUT" -gravity north \
    -annotate +0+322 "$sub" /tmp/bs_cap.png
  convert "$src" -resize 1060x /tmp/bs_dev.png
  local dw dh
  dw=$(identify -format %w /tmp/bs_dev.png); dh=$(identify -format %h /tmp/bs_dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 52,52" /tmp/bs_mask.png
  convert /tmp/bs_dev.png -matte /tmp/bs_mask.png -compose DstIn -composite /tmp/bs_devr.png
  convert /tmp/bs_devr.png -bordercolor none -border 1 \
    \( +clone -background "#3A2A1E" -shadow 45x30+0+18 \) +swap -background none -layers merge +repage /tmp/bs_devs.png
  composite -gravity north -geometry +0+460 /tmp/bs_devs.png /tmp/bs_cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-1-aim.png     "Pull back. Let fly."      "The dots show how your shot leaves the arm"   6.9-1.png
shot raw-2-impact.png  "Knock the footing out"    "Blocks with nothing under them fall and break" 6.9-2.png
shot raw-3-result.png  "Topple the keep"          "Three stars if your own keep stays strong" 6.9-3.png
shot raw-4-armory.png  "Draft your siege squad"   "Seven units; win coins to recruit four of them" 6.9-4.png
shot raw-5-realm.png   "Lord after lord"          "Ten hand-built castles, then endless sieges"   6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
