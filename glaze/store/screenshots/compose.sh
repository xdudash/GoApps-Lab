#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9")
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#21152A"; BG2="#4E3459"; ACC="#FFB38A"; MUT="#E2C9E4"
FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/glz-bg.png
  convert /tmp/glz-bg.png \
    -font "$FONT_B" -pointsize 84 -fill white -gravity north \
    -annotate +0+190 "$title" \
    -font "$FONT_S" -pointsize 44 -fill "$MUT" -gravity north \
    -annotate +0+330 "$sub" /tmp/glz-cap.png
  # device screen: scaled, rounded, with a thin accent edge
  convert "$src" -resize 1060x /tmp/glz-dev.png
  local dw dh
  dw=$(identify -format %w /tmp/glz-dev.png); dh=$(identify -format %h /tmp/glz-dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 46,46" /tmp/glz-mask.png
  convert /tmp/glz-dev.png -matte /tmp/glz-mask.png -compose DstIn -composite /tmp/glz-devr.png
  convert /tmp/glz-devr.png -bordercolor none -border 1 \
    \( +clone -background black -shadow 55x28+0+14 \) +swap -background none -layers merge +repage /tmp/glz-devs.png
  composite -gravity north -geometry +0+470 /tmp/glz-devs.png /tmp/glz-cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-1-play.png   "Swipe. Slide. Glaze." "The bead rolls until a wall stops it" 6.9-1.png
shot raw-2-daily.png  "Every tile, fewest moves" "Three stars for matching par" 6.9-2.png
shot raw-3-done.png   "Fire it into a mosaic" "Each finished board becomes a picture" 6.9-3.png
shot raw-4-shop.png   "Nine glazes to collect" "Bought with coins you earn by playing" 6.9-4.png
shot raw-5-map.png    "Endless boards, one daily" "Rooms of twenty and a shared daily board" 6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
