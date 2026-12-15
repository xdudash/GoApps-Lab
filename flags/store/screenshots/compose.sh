#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9")
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#101A36"; BG2="#24376B"; ACC="#4FD1FF"; MUT="#A8BCE4"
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
shot raw-1-home.png      "Every flag. Every capital."   "188 countries in one app"            6.9-1.png
shot raw-2-question.png  "Four ways to be asked"        "Flag, capital, country, and place on the globe" 6.9-2.png
shot raw-3-atlas.png     "A searchable atlas"           "Look a country up, not just get tested" 6.9-3.png
shot raw-4-review.png    "See what you missed"          "Every question, wrong ones first"      6.9-4.png
shot raw-5-records.png   "Beat your own records"        "A best score for every mode and region"        6.9-5.png
shot raw-6-modes.png     "Five ways to play"            "Sprint, Survival, Time Attack, Marathon, Weak Spots" 6.9-6.png
shot raw-7-globe.png     "Find it on the globe"         "Where in the world is this country?"  6.9-7.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5 6 7; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
