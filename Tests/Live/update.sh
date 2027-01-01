#!/bin/bash
# Updates a throwaway copy of Sash from a pretend GitHub, then offers it updates that it must refuse.
# It makes its own signing key in its own keychain. Your keychains, your copy of Sash and its settings are not touched.
set -euo pipefail
cd "$(dirname "$0")/../.."
T=$(mktemp -d /tmp/sash-update.XXXX); ID=dev.sash.updatetest; APP="${APP_FOLDER:-$T/Applications}/SashUpdateTest.app"; CTL="$PWD/.build/debug/sashctl"
[ -e "$APP" ] && { echo "$APP is in the way." >&2; exit 2; }
running() { pgrep -f "$APP/Contents/MacOS/Sash" || true; }
cleanup() { set +e; for p in $(running) ${WEB:-}; do kill "$p" 2>/dev/null; done; sleep 0.5; rm -rf "$APP" "$T"; defaults delete $ID 2>/dev/null; }
trap cleanup EXIT
swift build >/dev/null
[ -d build/Sash.app ] || scripts/package.sh --quick >/dev/null

mkdir -p "$T/home/Library/Preferences" "$T/www" "$T/config" "$T/state" "$(dirname "$APP")"
key() {   # NAME: makes a certificate and adds its keychain to the pretend home's list
  printf '[req]\ndistinguished_name=d\nx509_extensions=v\nprompt=no\n[d]\nCN=%s\n[v]\nbasicConstraints=critical,CA:false\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=critical,codeSigning\n' "$1" > "$T/c"
  /usr/bin/openssl req -x509 -newkey rsa:2048 -nodes -keyout "$T/k" -out "$T/p" -days 30 -config "$T/c" 2>/dev/null
  /usr/bin/openssl pkcs12 -export -inkey "$T/k" -in "$T/p" -out "$T/p12" -passout pass:x -name "$1"
  security create-keychain -p x "$T/$1.keychain-db"; security unlock-keychain -p x "$T/$1.keychain-db"
  security import "$T/p12" -k "$T/$1.keychain-db" -f pkcs12 -P x -T /usr/bin/codesign >/dev/null; security set-key-partition-list -S apple-tool:,apple: -s -k x "$T/$1.keychain-db" >/dev/null
}
key Ours; key Theirs
HOME="$T/home" security list-keychains -s "$T/Ours.keychain-db" "$T/Theirs.keychain-db"
make() {   # VERSION SIGNER APP
  mkdir -p "$(dirname "$3")"; ditto build/Sash.app "$3"; cp .build/debug/Sash .build/debug/sashctl "$3/Contents/MacOS/"
  local p="$3/Contents/Info.plist"
  plutil -replace CFBundleShortVersionString -string "$1" "$p"; plutil -replace CFBundleIdentifier -string $ID "$p"
  plutil -replace NSAppTransportSecurity -json '{"NSAllowsArbitraryLoads":true}' "$p"
  HOME="$T/home" codesign --force --sign "$2" "$3/Contents/MacOS/sashctl" 2>/dev/null; HOME="$T/home" codesign --force --sign "$2" "$3" 2>/dev/null
}
offer() {   # VERSION-OFFERED VERSION-INSIDE SIGNER
  make "$2" "$3" "$T/disk$1/Sash.app"; mkdir -p "$T/www/$1"; hdiutil create -quiet -ov -srcfolder "$T/disk$1" -volname Sash -format ULFO "$T/www/$1/Sash.dmg"
}
offer 1.3.0 1.3.0 Ours; offer 1.4.0 1.4.0 Theirs; offer 1.5.0 1.3.0 Ours; offer 1.6.0 1.6.0 -; offer 1.7.0 1.7.0 Ours
cat > "$T/web.py" <<'P'
import http.server, os, sys
root = sys.argv[1]
class H(http.server.BaseHTTPRequestHandler):
    def do_HEAD(self): self.do_GET()
    def do_GET(self):
        part = self.path.split('/')
        if self.path == '/releases/latest':
            self.send_response(302); self.send_header('Location', '/releases/tag/v' + open(root + '/latest').read().strip()); self.end_headers(); return
        f = f'{root}/{part[3][1:]}/Sash.dmg' if part[2] == 'download' else None
        body = open(f, 'rb').read() if f else b'page'
        self.send_response(200); self.send_header('Content-Length', str(len(body))); self.end_headers()
        if self.command == 'GET': self.wfile.write(body)
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); open(root + '/port', 'w').write(str(s.server_port)); s.serve_forever()
P
python3 -I "$T/web.py" "$T/www" & WEB=$!
for _ in $(seq 50); do [ -s "$T/www/port" ] && break; sleep 0.1; done
export SASH_CONFIG_DIR="$T/config" SASH_STATE_DIR="$T/state" SASH_ONLY=dev.sash.nothing SASH_SETTINGS_BEHIND=1 SASH_UPDATE_URL="http://127.0.0.1:$(cat "$T/www/port")/releases"
bad=0; is() { printf "%3ss  " $SECONDS; if [ "$2" = "$3" ]; then echo "ok    $1"; else echo "WRONG $1: '$2', not '$3'"; bad=1; fi; }
until_state() { for _ in $(seq 100); do s=$("$CTL" test update 2>/dev/null || true); case "$s" in *checking*|*fetching*|"") sleep 0.1;; *) break;; esac; done; echo "$s"; }
launch() { E=(); for v in $(env | grep '^SASH_'); do E+=(--env "$v"); done; open -g "${E[@]}" "$APP"; until_state >/dev/null; }
check() { "$CTL" test update check >/dev/null; sleep 0.2; until_state; }
now() { plutil -extract CFBundleShortVersionString raw "$APP/Contents/Info.plist"; }
rule() { codesign -d -r- "$APP" 2>/dev/null; }

make 1.2.0 Ours "$APP"; RULE=$(rule); echo 1.2.0 > "$T/www/latest"; launch
is "nothing newer" "$(check)" "1.2.0 newest"
echo 1.3.0 > "$T/www/latest"
is "a newer one is fetched and checked" "$(check)" "1.2.0 ready(1.3.0)"
is "nothing changes until Sash quits" "$(now)" 1.2.0
OLD=$(running); "$CTL" test update restart >/dev/null; for _ in $(seq 80); do N=$(running); [ -n "$N" ] && [ "$N" != "$OLD" ] && break; sleep 0.1; done
is "the new one starts by itself" "$(until_state)" "1.3.0 idle"
is "it is whole" "$(codesign --verify --strict "$APP" 2>&1 && echo yes)" yes
is "macOS sees the same app, so the permission stays" "$(rule)" "$RULE"
is "macOS has nothing to warn about" "$(xattr -r "$APP" | grep -c quarantine || true)" 0
is "nothing is left behind" "$(ls "$T/state" | grep -c update || true)" 0
for x in "1.4.0 signed by someone else" "1.5.0 an old version under a new name" "1.6.0 not signed"; do
  v=${x%% *}; echo "$v" > "$T/www/latest"; is "refused: ${x#* }" "$(check)" "1.3.0 out($v)"
done
echo 1.2.0 > "$T/www/latest"; is "never goes back" "$(check)" "1.3.0 newest"
echo 1.7.0 > "$T/www/latest"; is "the next one is ready" "$(check)" "1.3.0 ready(1.7.0)"
kill "$(running)"; for _ in $(seq 50); do [ -z "$(running)" ] && break; sleep 0.1; done; sleep 0.3
is "quitting puts it in place" "$(now)" 1.7.0; is "and does not open it again" "$(running)" ""
kill $WEB; launch; is "offline" "$(check)" '1.7.0 failed("Could not reach GitHub.")'
exit $bad
