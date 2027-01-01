#!/bin/bash
# Builds build/Sash.app and build/Sash.dmg for Apple silicon and Intel. Needs only the Command Line Tools.
#   scripts/package.sh          both architectures, with a disk image
#   scripts/package.sh --quick  this Mac's architecture only, no disk image
# Set SASH_SIGN_IDENTITY to the name or SHA-1 of a certificate to sign with it. Releases do, see signing-key.sh. The default is ad hoc.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(cat VERSION); SIGN="${SASH_SIGN_IDENTITY:--}"; FEEDBACK=$(cat web/FEEDBACK_ADDRESS); APP=build/Sash.app
ARCHS="arm64 x86_64"; [ "${1:-}" = "--quick" ] && ARCHS=$(uname -m)

pids=()
for a in $ARCHS; do
  swift build -c release --triple "$a-apple-macosx14.0" --scratch-path ".build/release-$a" > "/tmp/sash-build-$a.$$" 2>&1 & pids+=($!)
done
i=0; for a in $ARCHS; do wait "${pids[$i]}" || { cat "/tmp/sash-build-$a.$$"; exit 1; }; rm -f "/tmp/sash-build-$a.$$"; i=$((i+1)); done

rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
for b in Sash sashctl; do
  IN=(); for a in $ARCHS; do IN+=(".build/release-$a/release/$b"); done
  lipo -create "${IN[@]}" -output "$APP/Contents/MacOS/$b"
  strip -x "$APP/Contents/MacOS/$b" 2>/dev/null
done
swiftc -o .build/icon scripts/icon.swift && .build/icon .build/Sash.iconset && iconutil -c icns .build/Sash.iconset -o "$APP/Contents/Resources/AppIcon.icns"
cp LICENSE THIRD-PARTY.md "$APP/Contents/Resources/"
# The painted sky, the cabins and the heading font, see brand/BRAND.md.
mkdir "$APP/Contents/Resources/Art"; cp brand/app/*.webp brand/fonts/*.ttf "$APP/Contents/Resources/Art/"; cp brand/fonts/OFL.txt "$APP/Contents/Resources/Art/Newsreader-OFL.txt"
cat > "$APP/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>io.github.proxyy587.Sash</string>
  <key>CFBundleName</key><string>Sash</string>
  <key>CFBundleExecutable</key><string>Sash</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
  <key>SashFeedbackURL</key><string>$FEEDBACK</string>
  <key>NSHumanReadableCopyright</key><string>© 2026-2027 Abhijit Bhattacharjee. Free to use, see LICENSE.</string>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleURLName</key><string>Sash command</string>
    <key>CFBundleURLSchemes</key><array><string>sash</string></array>
  </dict></array>
</dict></plist>
P
OPTS=(--force --sign "$SIGN"); [ "$SIGN" != "-" ] && OPTS+=(--options runtime --timestamp)
codesign "${OPTS[@]}" --identifier io.github.proxyy587.sashctl "$APP/Contents/MacOS/sashctl"
codesign "${OPTS[@]}" "$APP"
codesign --verify --strict "$APP"
echo "Built $APP $VERSION ($ARCHS), $(du -sh "$APP" | cut -f1)"

if [ "${1:-}" != "--quick" ]; then
  # The window that opens is a picture and a saved Finder layout, see scripts/dmg/README.md.
  STAGE=$(mktemp -d); cp -R "$APP" "$STAGE/"; ln -s /Applications "$STAGE/Applications"
  mkdir "$STAGE/.background"; cp scripts/dmg/sky.png "$STAGE/.background/"; cp scripts/dmg/layout.DS_Store "$STAGE/.DS_Store"
  cp "$APP/Contents/Resources/AppIcon.icns" "$STAGE/.VolumeIcon.icns"
  WORK=$(mktemp -d); hdiutil create -volname Sash -fs HFS+ -srcfolder "$STAGE" -format UDRW "$WORK/sash.dmg" >/dev/null
  # Marking the disk as having its own icon only works while it is mounted.
  hdiutil attach "$WORK/sash.dmg" -nobrowse -noautoopen -mountpoint "$WORK/disk" >/dev/null
  xcrun SetFile -a C "$WORK/disk"; hdiutil detach "$WORK/disk" >/dev/null || { sleep 3; hdiutil detach -force "$WORK/disk" >/dev/null; }
  rm -f build/Sash.dmg; hdiutil convert "$WORK/sash.dmg" -format ULFO -o build/Sash.dmg >/dev/null; rm -rf "$WORK"
  rm -rf "$STAGE"
  echo "Built build/Sash.dmg, $(du -h build/Sash.dmg | cut -f1)"
fi
