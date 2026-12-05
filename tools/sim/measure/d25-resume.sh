#!/usr/bin/env bash
set -euo pipefail
out=${1:?Output directory}; workers=${2:-7}; mkdir -p "$out"
exec 9>"$out/.d25-run.lock"
flock -n 9 || { echo "Already running." >&2; exit 71; }
tasks() { for mode in battle roll; do for seed in $(seq 1 48); do for arm in U0 U1 U2 U2c U2h; do
test -s "$out/$mode-$arm-$seed.json" || printf '%s %s %s %s\n' "$out" "$mode" "$arm" "$seed"
done; done; done; }
tasks | xargs -r -n4 -P "$workers" bash -c '
set -eu
path="$0/$1-$2-$3.json"
test ! -s "$path" || exit 0
tmp=$(mktemp "$path.XXXXXX.part")
node tools/sim/measure/d25-paired.cjs "$1" "$2" "$3" >"$tmp"
test -s "$tmp"; ln "$tmp" "$path" 2>/dev/null || test -s "$path"
rm -f "$tmp"
'
