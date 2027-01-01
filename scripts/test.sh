#!/bin/bash
# Runs the unit tests. Works with only the Command Line Tools installed (no Xcode).
set -euo pipefail
cd "$(dirname "$0")/.."
D=$(xcode-select -p); F="$D/Library/Developer/Frameworks"; L="$D/Library/Developer/usr/lib"
ARGS=()
[ -d "$F/Testing.framework" ] && ARGS=(-Xswiftc -Xfrontend -Xswiftc -disable-cross-import-overlays -Xswiftc -F -Xswiftc "$F" -Xlinker -F -Xlinker "$F" -Xlinker -rpath -Xlinker "$F" -Xlinker -rpath -Xlinker "$L")
exec swift test --parallel ${ARGS[@]+"${ARGS[@]}"} "$@"
