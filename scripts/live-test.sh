#!/bin/bash
# Runs Sash against real windows from two throwaway apps and checks where macOS says they ended up.
# Sash only sees those two apps, so your own windows are not moved. The shell needs Accessibility permission.
set -euo pipefail
cd "$(dirname "$0")/.."
if ioreg -n Root -d1 -a | plutil -extract IOConsoleUsers.0.CGSSessionScreenIsLocked raw - 2>/dev/null | grep -q true; then
  echo "The screen is locked, so macOS shows no windows to test. Unlock it and run this again." >&2; exit 2
fi
caffeinate -d -w $$ &   # keep the display awake while this runs
T=$(mktemp -d /tmp/sash-live.XXXX); mkdir -p "$T/config" "$T/state"
swiftc -o "$T/probe" Tests/Live/Probe.swift & P1=$!; swiftc -o "$T/fixture" Tests/Live/Fixture.swift & P2=$!; swift build > "$T/build" 2>&1 || { cat "$T/build"; exit 1; }; wait $P1; wait $P2
for x in a b; do
  A="$T/SashFixture$x.app"; mkdir -p "$A/Contents/MacOS"; cp "$T/fixture" "$A/Contents/MacOS/fixture"
  cat > "$A/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>dev.sash.fixture.$x</string><key>CFBundleName</key><string>SashFixture$x</string><key>CFBundleExecutable</key><string>fixture</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>
P
  codesign -s - -f "$A" 2>/dev/null
done
export SASH_CONFIG_DIR="$T/config" SASH_STATE_DIR="$T/state" SASH_ONLY=dev.sash.fixture.a,dev.sash.fixture.b PROBE="$T/probe" CTL="$PWD/.build/debug/sashctl" WORK="$T"
cleanup() { set +e; [ -n "${SASH:-}" ] && { kill "$SASH" 2>/dev/null || true; }; for x in A B; do "$T/probe" send $x quit || true; done; sleep 0.5; rm -rf "$T"; }
trap cleanup EXIT
open -g "$T/SashFixturea.app"; open -g "$T/SashFixtureb.app"; sleep 1.2
"$T/probe" frames > "$T/before"
"${SASH_BIN:-.build/debug/Sash}" 2>"$T/log" & SASH=$!; export SASH
for _ in $(seq 100); do [ "$("$CTL" status 2>/dev/null)" = on ] && break; sleep 0.05; done; sleep 1.2
python3 -I "${CHECKS:-Tests/Live/checks.py}" || { cat "$T/log"; exit 1; }
