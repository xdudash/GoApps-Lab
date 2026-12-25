#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9")
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#0C0D0F"; BG2="#1E2410"; ACC="#D8FA3A"; MUT="#B9BFA8"
FONT_B="/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/bg.png
  convert /tmp/bg.png \
    -font "$FONT_B" -pointsize 84 -fill white -gravity north \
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
shot home.png           "Know your aim" "One rating from five skills" 6.9-1.png
shot modes.png          "Five drills, one score" "Gridshot, Flick, Track, Switch, Filter" 6.9-2.png
shot run.png            "Built for the thumb" "Every tap timed to the millisecond" 6.9-3.png
shot result.png         "Speed, accuracy, consistency" "Every run broken down" 6.9-4.png
shot stats.png          "Watch yourself improve" "Reaction time and score trend" 6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
