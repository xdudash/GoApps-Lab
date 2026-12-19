#!/usr/bin/env bash
# Builds the App Store screenshots from the raw captures.
#
# Two sizes, because Apple asks for a 6.9" and a 6.5" set. The raw frames are
# taken at 402x874 at 3x, so they are upscaled to each target and set on a
# background with the caption above them.
set -euo pipefail
cd "$(dirname "$0")"

BG1='#F2F1ED'      # the game's own background, so the frame does not fight it
BG2='#E3E0D8'
INK='#171511'
SUB='#7C766C'
FONT="$(fc-match -f '%{file}' 'DejaVu Sans:bold' 2>/dev/null || echo DejaVu-Sans-Bold)"
FONT_R="$(fc-match -f '%{file}' 'DejaVu Sans' 2>/dev/null || echo DejaVu-Sans)"

# shot <raw> <headline> <subhead> <out-basename>
shot () {
  local raw="$1" head="$2" sub="$3" out="$4" W="$5" H="$6"
  local phoneW=$((W * 82 / 100))
  convert "$raw" -resize "${phoneW}x" /tmp/_ph.png
  convert -size "${W}x${H}" \
    "gradient:${BG1}-${BG2}" \
    -font "$FONT"   -pointsize $((W * 62 / 1000)) -fill "$INK" \
      -gravity north -annotate +0+$((H * 46 / 1000)) "$head" \
    -font "$FONT_R" -pointsize $((W * 36 / 1000)) -fill "$SUB" \
      -gravity north -annotate +0+$((H * 118 / 1000)) "$sub" \
    /tmp/_bg.png
  convert /tmp/_ph.png \
    \( +clone -background black -shadow 55x24+0+16 \) +swap -background none -layers merge +repage \
    /tmp/_phs.png
  composite -gravity north -geometry +0+$((H * 175 / 1000)) /tmp/_phs.png /tmp/_bg.png "$out"
}

make_set () {
  local W="$1" H="$2" tag="$3"
  shot raw-1-carbay.png    "Nine cars, nine prices"      "and not one of them is what it is worth"      "${tag}-1.png"  "$W" "$H"
  shot raw-2-paperwork.png "Read what came with it"      "a gap in the book says more than the advert"  "${tag}-2.png"  "$W" "$H"
  shot raw-3-clocked.png   "Fifty pounds, well spent"    "the clock said 47,400. The records said 64,500" "${tag}-3.png" "$W" "$H"
  shot raw-5-haggle.png    "Name your number"            "offer too little and they stop talking"       "${tag}-4.png"  "$W" "$H"
  shot raw-6-pickup.png    "Six ways to get it home"     "the cheap ones cost you the day"              "${tag}-5.png"  "$W" "$H"
  shot raw-7-handover.png  "Now look at it properly"     "the advert was a photograph and a paragraph"  "${tag}-6.png"  "$W" "$H"
  shot raw-8-service.png   "Put it right, or say so"     "telling them costs less than being caught"    "${tag}-7.png"  "$W" "$H"
  shot raw-9-documents.png "Every stamp, every keeper"   "named garages, dated work, real history"      "${tag}-8.png"  "$W" "$H"
  shot raw-11-deal.png     "They argue about the car"    "and what you say is checked against it"       "${tag}-9.png"  "$W" "$H"
  shot raw-12-skills.png   "Sixteen skills, twenty deep" "every level moves a number you can watch"     "${tag}-10.png" "$W" "$H"
  echo "  ${tag}: 10 screenshots"
}

rm -f 6.9-*.png 6.5-*.png
make_set 1320 2868 6.9
make_set 1242 2688 6.5
echo "done"
