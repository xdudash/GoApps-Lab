#!/bin/bash
# Composes App Store screenshots: a caption band over the real build's screen.
# Input : raw-*.png at 1320x2868 (iPhone 6.9")
# Output: 6.9-*.png at 1320x2868, and 6.5-*.png at 1242x2688 for the older size.
set -e
cd "$(dirname "$0")"

W=1320; H=2868
BG1="#1A120C"; BG2="#5A3416"; ACC="#FF9A4D"; MUT="#A8BCE4"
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
shot raw-1-lot.png       "Buy it. Fix it. Sell it on."  "The gap is about a quarter of the price" 6.9-1.png
shot raw-2-buy.png       "Cheap for a reason"           "The dents are obvious. The gearbox is not." 6.9-2.png
shot raw-3-auction.png   "A hall full of rivals"        "They stop at their limit. Do you know yours?" 6.9-3.png
shot raw-4-car.png       "Ninety-five pounds well spent" "An inspection finds what the walk-round missed" 6.9-4.png
shot raw-5-deal.png      "Fix it, declare it, or hope"  "Hiding it is free — until it comes back"  6.9-5.png
shot raw-6-market.png    "A market that moves"          "And always says why"                      6.9-6.png
shot raw-7-office.png    "From a back yard to a showroom" "Net worth is the only score"            6.9-7.png
shot raw-8-skills.png    "Get better at the job"        "Twenty tiers, every one of them a number" 6.9-8.png
shot raw-9-badges.png    "Twenty-four things to go after" "And every one of them pays"             6.9-9.png

echo "6.5 inch (1242x2688):"
for i in 1 2 3 4 5 6 7 8 9; do
  convert 6.9-$i.png -resize 1242x2688! 6.5-$i.png
  echo "  6.5-$i.png"
done
