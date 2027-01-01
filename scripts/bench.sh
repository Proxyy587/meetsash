#!/bin/bash
# Compares builds of Sash on this Mac, taking turns so that both meet the same conditions. Uses only two small test apps.
#   scripts/bench.sh name=path/to/Sash [name=path/to/Sash ...]     ROUNDS=3 by default
# Every number is the middle one of all rounds. Do not touch the Mac meanwhile. See docs/benchmarks.md.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
for r in $(seq "${ROUNDS:-3}"); do for b in "$@"; do
  echo "round $r, ${b%%=*}" >&2
  # bench.py repeats a part that someone disturbed. If that is not enough, the whole round is repeated.
  for try in 1 2 3 4 5; do
    r1=$(SASH_BIN="${b#*=}" CHECKS=Tests/Live/bench.py scripts/live-test.sh 2>"$OUT/log" | sed -n "s/^RESULT //p") || true; grep "^  again" "$OUT/log" >&2 || true
    [ -n "$r1" ] && break; echo "  disturbed, again: $(grep -E 'Error' "$OUT/log" | tail -1)" >&2
  done
  [ -n "$r1" ] || { echo "too many disturbed rounds" >&2; exit 1; }
  echo "$r1" >> "$OUT/${b%%=*}"; if [ -n "${KEEP:-}" ]; then echo "${b%%=*} $r1" >> "$KEEP"; fi
done; done
python3 -I - "$OUT" "$@" <<'P'
import json, statistics, sys
names = [a.split("=")[0] for a in sys.argv[2:]]
runs = {n: [json.loads(l) for l in open(f"{sys.argv[1]}/{n}")] for n in names}
get = lambda n, *k: statistics.median(r[k[0]][k[1]] if len(k) > 1 else r[k[0]] for r in runs[n])
rows = [(f"{what}, {label}", (mode, key), unit) for mode, label in (("light", "light apps"), ("busy", "one busy app")) for what, key, unit in (
    ("First movement after the key", "moves", "ms"), ("Keyboard ready in the new window", "typing", "ms"), ("Same, slowest tenth", "typing90", "ms"),
    ("Row has landed", "lands", "ms"), ("Frames shown on time", "frames", "%"))]
rows += [("CPU while sliding nonstop", ("sliding CPU",), "%"), ("CPU at rest", ("idle CPU",), "%"), ("Wake-ups at rest", ("idle wakes",), "/s"),
         ("Memory", ("memory",), "MB"), ("Start until ready", ("start",), "ms")]
print("| | " + " | ".join(names) + " |\n| --- |" + " ---: |" * len(names))
for what, key, unit in rows:
    print(f"| {what} | " + " | ".join(f"{get(n, *key):.{2 if 'rest' in what else 1 if unit in ('%', 'MB') else 0}f} {unit}" for n in names) + " |")
P
