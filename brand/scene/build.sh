#!/bin/sh
# Paints the dusk scene and the layered morning scenes into web/public/scene.
# The layers use sharp from the website, so run `pnpm install` in web/ first.
set -e
cd "$(dirname "$0")"; out=../../web/public/scene; tmp=$(mktemp -d)
node scene.mjs dusk "$tmp"
cwebp -quiet -lossless -z 9 "$tmp/dusk.png" -o "$out/dusk.webp"
rm -r "$tmp"
node ../../web/scripts/scene-layers.mjs
