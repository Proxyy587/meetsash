#!/bin/sh
# Paints all three scenes and writes lossless WebP files to web/public/scene.
set -e
cd "$(dirname "$0")"; out=../../web/public/scene; tmp=$(mktemp -d)
for p in day:scene small:scene-small dusk:dusk; do
  node scene.mjs "${p%%:*}" "$tmp"
  cwebp -quiet -lossless -z 9 "$tmp/${p%%:*}.png" -o "$out/${p##*:}.webp"
done
rm -r "$tmp"
