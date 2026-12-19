#!/usr/bin/env bash
# Puts the game into the app bundle.
#
# It copies the single-file build rather than the sixteen modules under web/.
# A WKWebView serving ES modules over a custom scheme has to get the MIME type,
# the relative paths and the CORS rules right sixteen times; one file has none
# of those chances to fail, and it is the same code either way because
# tools/bundle.mjs builds it from the same sources.
#
# Run it after any change under forecourt/web, then build in Xcode.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/.."
dst="$here/Forecourt/web"

echo "Building the single file…"
(cd "$root" && node tools/bundle.mjs)

[ -f "$root/build/index.html" ] || { echo "No build at $root/build/index.html"; exit 1; }
rm -rf "$dst"
mkdir -p "$dst"
cp "$root/build/index.html" "$dst/index.html"
echo "Copied $(du -h "$dst/index.html" | cut -f1) into Forecourt/web/index.html"
