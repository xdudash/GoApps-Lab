#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9")
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#FFF4E4"; BG2="#FFD9B8"; ACC="#FF5D5D"; MUT="#5C5A72"
FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/bg.png
  convert /tmp/bg.png \
    -font "$FONT_B" -pointsize 84 -fill "#22223B" -gravity north \
    -annotate +0+190 "$title" \
    -font "$FONT_S" -pointsize 44 -fill "$MUT" -gravity north \
    -annotate +0+330 "$sub" /tmp/cap.png
  # device screen: scaled, rounded, with a thin accent edge
  convert "$src" -resize 1060x /tmp/dev.png
  local dw dh
  dw=$(identify -format %w /tmp/dev.png); dh=$(identify -format %h /tmp/dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 46,46" /tmp/mask.png
  convert /tmp/dev.png -matte /tmp/mask.png -compose DstIn -composite /tmp/devr.png
  convert /tmp/devr.png -bordercolor none -border 1 \
    \( +clone -background black -shadow 55x28+0+14 \) +swap -background none -layers merge +repage /tmp/devs.png
  composite -gravity north -geometry +0+470 /tmp/devs.png /tmp/cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-2-run.png      "Lead the biggest crowd" "Everyone you walk past joins you" 6.9-1.png
shot raw-1-run.png      "Bigger takes smaller" "Take rivals, keep away from red tags" 6.9-2.png
shot raw-3-result.png   "Last crowd standing" "90-second rounds against rival crowds" 6.9-3.png
shot raw-5-cities.png   "A new city every level" "Ten hand-made, then endless" 6.9-4.png
shot raw-4-shop.png     "Pick your crew" "Colours and banners, earned in play" 6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
