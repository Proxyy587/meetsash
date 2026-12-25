#!/bin/sh
# Paints all three scenes and writes lossless WebP files to site/assets.
set -e
cd "$(dirname "$0")"; out=../../site/assets; tmp=$(mktemp -d)
for p in day:scene small:scene-small dusk:dusk; do
  node scene.mjs "${p%%:*}" "$tmp"
  cwebp -quiet -lossless -z 9 "$tmp/${p%%:*}.png" -o "$out/${p##*:}.webp"
done
rm -r "$tmp"
