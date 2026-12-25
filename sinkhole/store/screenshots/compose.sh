#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9"), captured by web/tools/storeshots.js
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#FFF6EC"; BG2="#FFD6BF"; INK="#2B2350"; MUT="#6B6290"; ACC="#FF5E5B"
FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/sk_bg.png
  convert /tmp/sk_bg.png \
    -font "$FONT_B" -pointsize 88 -fill "$INK" -gravity north \
    -annotate +0+180 "$title" \
    -font "$FONT_S" -pointsize 44 -fill "$MUT" -gravity north \
    -annotate +0+322 "$sub" /tmp/sk_cap.png
  convert "$src" -resize 1060x /tmp/sk_dev.png
  local dw dh
  dw=$(identify -format %w /tmp/sk_dev.png); dh=$(identify -format %h /tmp/sk_dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 52,52" /tmp/sk_mask.png
  convert /tmp/sk_dev.png -matte /tmp/sk_mask.png -compose DstIn -composite /tmp/sk_devr.png
  convert /tmp/sk_devr.png -bordercolor none -border 1 \
    \( +clone -background "#6B3A2A" -shadow 40x30+0+18 \) +swap -background none -layers merge +repage /tmp/sk_devs.png
  composite -gravity north -geometry +0+460 /tmp/sk_devs.png /tmp/sk_cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-1-rush.png    "Eat the town"            "City Rush: two minutes against six holes"   6.9-1.png
shot raw-2-solo.png    "Small first, then huge"  "Anything smaller than you falls in"         6.9-2.png
shot raw-3-result.png  "Clean every last block"  "Three stars for a spotless town"            6.9-3.png
shot raw-4-shop.png    "Eight looks to earn"     "Bought with coins from play, never money"   6.9-4.png
shot raw-5-map.png     "Endless towns"           "Ten hand-made towns, then endless new ones" 6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
