#!/bin/bash
# Grain — composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9"), from ../../web/tools/shots.js
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#3F3150"; BG2="#B07F86"; ACC="#F2C45E"; MUT="#F6E3D2"
FONT_B="/usr/share/fonts/truetype/google-fonts/Lora-Variable.ttf"
FONT_S="/usr/share/fonts/opentype/inter/Inter-Medium.otf"
[ -f "$FONT_B" ] || FONT_B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
[ -f "$FONT_S" ] || FONT_S="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

shot () {
  local src="$1" title="$2" sub="$3" out="$4"
  convert -size ${W}x${H} gradient:"$BG1"-"$BG2" /tmp/gr-bg.png
  convert /tmp/gr-bg.png \
    -font "$FONT_B" -pointsize 88 -fill "#FFF6EC" -gravity north \
    -annotate +0+180 "$title" \
    -font "$FONT_S" -pointsize 46 -fill "$MUT" -gravity north \
    -annotate +0+322 "$sub" /tmp/gr-cap.png
  convert "$src" -resize 1060x /tmp/gr-dev.png
  local dw dh
  dw=$(identify -format %w /tmp/gr-dev.png); dh=$(identify -format %h /tmp/gr-dev.png)
  convert -size ${dw}x${dh} xc:none -draw "roundrectangle 0,0 $((dw-1)),$((dh-1)) 54,54" /tmp/gr-mask.png
  convert /tmp/gr-dev.png -matte /tmp/gr-mask.png -compose DstIn -composite /tmp/gr-devr.png
  convert /tmp/gr-devr.png -bordercolor none -border 1 \
    \( +clone -background black -shadow 60x30+0+16 \) +swap -background none -layers merge +repage /tmp/gr-devs.png
  composite -gravity north -geometry +0+470 /tmp/gr-devs.png /tmp/gr-cap.png "$out"
  echo "  $out"
}

echo "6.9 inch (1320x2868):"
shot raw-1-play.png    "Pour the picture away"   "Tap a bucket, its colour drains from below"  6.9-1.png
shot raw-2-play.png    "Real falling sand"       "Every grain tumbles as the picture empties"  6.9-2.png
shot raw-3-win.png     "Keep what you empty"     "Each picture joins your gallery"             6.9-3.png
shot raw-4-gallery.png "Picture after picture"   "Plus a daily dune, the same for everyone"    6.9-4.png
shot raw-5-shop.png    "Buckets and frames"      "Bought with shells you earn by playing"      6.9-5.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
