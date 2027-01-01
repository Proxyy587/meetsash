#!/bin/bash
# Runs a command with the release key ready to sign, for GitHub Actions: scripts/with-key.sh scripts/package.sh
# Reads SIGNING_KEY and SIGNING_PASSWORD. The key lives in a throwaway keychain that goes away at the end.
set -euo pipefail
: "${SIGNING_KEY:?Run scripts/signing-key.sh first}" "${SIGNING_PASSWORD:?Run scripts/signing-key.sh first}"
T=$(mktemp -d); K="$T/sash.keychain-db"; LOCK=$(/usr/bin/openssl rand -hex 16)
OLD=(); while IFS= read -r k; do OLD+=("$k"); done < <(security list-keychains -d user | sed 's/^ *"//; s/"$//')
trap 'security list-keychains -d user -s ${OLD[@]+"${OLD[@]}"}; security delete-keychain "$K" 2>/dev/null || true; rm -rf "$T"' EXIT
(umask 077; printf %s "$SIGNING_KEY" | /usr/bin/base64 -D > "$T/key.p12")
security create-keychain -p "$LOCK" "$K"; security set-keychain-settings "$K"; security unlock-keychain -p "$LOCK" "$K"
security import "$T/key.p12" -k "$K" -f pkcs12 -P "$SIGNING_PASSWORD" -T /usr/bin/codesign >/dev/null
security set-key-partition-list -S apple-tool:,apple: -s -k "$LOCK" "$K" >/dev/null
rm "$T/key.p12"; security list-keychains -d user -s "$K" ${OLD[@]+"${OLD[@]}"}
unset SIGNING_KEY SIGNING_PASSWORD
SASH_SIGN_IDENTITY=$(cat "$(dirname "$0")/SIGNING_CERTIFICATE") "$@"
