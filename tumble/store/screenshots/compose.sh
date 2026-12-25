#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9"), from ../../web/tools/shots.js
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#5A3A22"; BG2="#8A5A34"; ACC="#F4BF2A"; MUT="#F3DDBE"
FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/tb-bg.png
  convert /tmp/tb-bg.png \
    -font "$FONT_B" -pointsize 88 -fill "#FFF4E2" -gravity north \
    -annotate +0+180 "$title" \
    -font "$FONT_S" -pointsize 46 -fill "$MUT" -gravity north \
    -annotate +0+322 "$sub" /tmp/tb-cap.png
  convert "$src" -resize 1060x /tmp/tb-dev.png
  local dw dh
  dw=$(identify -format %w /tmp/tb-dev.png); dh=$(identify -format %h /tmp/tb-dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 54,54" /tmp/tb-mask.png
  convert /tmp/tb-dev.png -matte /tmp/tb-mask.png -compose DstIn -composite /tmp/tb-devr.png
  convert /tmp/tb-devr.png -bordercolor none -border 1 \
    \( +clone -background black -shadow 60x30+0+16 \) +swap -background none -layers merge +repage /tmp/tb-devs.png
  composite -gravity north -geometry +0+470 /tmp/tb-devs.png /tmp/tb-cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-1-play.png   "Sort the marbles"        "Tap a jar and its colour hops in"           6.9-1.png
shot raw-2-play.png   "Mind the belt"           "Wrapped jars, mystery marbles, locked docks" 6.9-2.png
shot raw-3-win.png    "Fill every jar"          "Empty the box to clear the level"           6.9-3.png
shot raw-4-shop.png   "Collect marble sets"     "Bought with coins you earn by playing"      6.9-4.png
shot raw-5-levels.png "Level after level"       "And a daily box, the same for everyone"     6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
