#!/usr/bin/env bash
# Copies the web build into the app so the bundle matches rally/web.
# Run it after any change under rally/web, then build in Xcode.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$here/../web"
dst="$here/Rally/web"
[ -d "$src" ] || { echo "No web build at $src"; exit 1; }
rm -rf "$dst"
cp -R "$src" "$dst"
find "$dst" -name '.DS_Store' -delete
# development scripts (headless tests, balance check) are not shipped
rm -rf "$dst/tools"
echo "Copied $(find "$dst" -type f | wc -l | tr -d ' ') files into Rally/web"
