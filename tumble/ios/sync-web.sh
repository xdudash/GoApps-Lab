#!/usr/bin/env bash
# Copies the web build into the app so the bundle matches tumble/web.
# Run it after any change under tumble/web, then build in Xcode.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$here/../web"
dst="$here/Tumble/web"
[ -d "$src" ] || { echo "No web build at $src"; exit 1; }
rm -rf "$dst"
cp -R "$src" "$dst"
find "$dst" -name '.DS_Store' -delete
echo "Copied $(find "$dst" -type f | wc -l | tr -d ' ') files into Tumble/web"
