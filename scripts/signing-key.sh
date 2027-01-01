#!/bin/bash
# Makes the key that releases are signed with, and gives it to GitHub Actions. Run it once, ever.
# Sash only updates to a copy signed with the same key, and macOS ties the Accessibility permission to it. If the key is
# lost, everyone has to download Sash by hand once more. So keep a copy of the folder it prints somewhere safe.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${SASH_KEY_FOLDER:-$HOME/.sash-signing}"; NAME="Sash Releases"
[ -e "$OUT" ] && { echo "$OUT is already there. Making a new key would stop updates, so nothing was changed." >&2; exit 1; }
umask 077; mkdir -p "$OUT"
printf '[req]\ndistinguished_name=d\nx509_extensions=v\nprompt=no\n[d]\nCN=%s\n[v]\nbasicConstraints=critical,CA:false\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=critical,codeSigning\n' "$NAME" > "$OUT/request"
/usr/bin/openssl rand -hex 24 > "$OUT/password"
/usr/bin/openssl req -x509 -newkey rsa:3072 -nodes -keyout "$OUT/key" -out "$OUT/certificate.pem" -days 9125 -config "$OUT/request" 2>/dev/null
/usr/bin/openssl pkcs12 -export -inkey "$OUT/key" -in "$OUT/certificate.pem" -out "$OUT/sash.p12" -passout "file:$OUT/password" -name "$NAME"
rm "$OUT/key" "$OUT/request"
# The fingerprint is public. The release checks it, so a wrong key can never go out.
/usr/bin/openssl x509 -in "$OUT/certificate.pem" -noout -fingerprint -sha1 | sed 's/.*=//; s/://g' > scripts/SIGNING_CERTIFICATE
if [ "${1:-}" != "--local" ]; then
  /usr/bin/base64 -i "$OUT/sash.p12" | gh secret set SIGNING_KEY
  gh secret set SIGNING_PASSWORD < "$OUT/password"
fi
echo "The key is in $OUT. Keep a copy somewhere safe, and never put it in this repository."
