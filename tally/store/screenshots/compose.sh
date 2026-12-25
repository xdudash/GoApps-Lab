#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9")
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#0A0B1E"; BG2="#23206A"; ACC="#3EF0FF"; MUT="#A9B0E8"
FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/tly-bg.png
  convert /tmp/tly-bg.png \
    -font "$FONT_B" -pointsize 84 -fill white -gravity north \
    -annotate +0+190 "$title" \
    -font "$FONT_S" -pointsize 44 -fill "$MUT" -gravity north \
    -annotate +0+330 "$sub" /tmp/tly-cap.png
  # device screen: scaled, rounded, with a thin accent edge
  convert "$src" -resize 1060x /tmp/tly-dev.png
  local dw dh
  dw=$(identify -format %w /tmp/tly-dev.png); dh=$(identify -format %h /tmp/tly-dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 46,46" /tmp/tly-mask.png
  convert /tmp/tly-dev.png -matte /tmp/tly-mask.png -compose DstIn -composite /tmp/tly-devr.png
  convert /tmp/tly-devr.png -bordercolor none -border 1 \
    \( +clone -background black -shadow 55x28+0+14 \) +swap -background none -layers merge +repage /tmp/tly-devs.png
  composite -gravity north -geometry +0+470 /tmp/tly-devs.png /tmp/tly-cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-1-run.png    "Every block costs balls" "Watch the number count down" 6.9-1.png
shot raw-2-daily.png  "Pick the cheapest path" "Walls split the lanes, plan ahead" 6.9-2.png
shot raw-3-done.png   "Reach the finish line" "Ten tuned levels, then endless new ones" 6.9-3.png
shot raw-4-shop.png   "Nine snakes to unlock" "Bought with coins you earn by playing" 6.9-4.png
shot raw-5-stats.png  "Endless and a daily track" "Your bests stay on your device" 6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
