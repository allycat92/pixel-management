#!/usr/bin/env bash
set -euo pipefail
out=${1:?Output directory}; workers=${2:-4}; mkdir -p "$out"
node tools/sim/measure/d22-kit.cjs list | while read -r k; do
test -s "$out/$k.json" || printf '%s %s\n' "$out" "$k"
done | xargs -r -n2 -P "$workers" bash -c '
set -eu
path="$0/$1.json"; tmp="$path.$$.part"
node tools/sim/measure/d22-kit.cjs "$1" >"$tmp"
test -s "$tmp"; mv "$tmp" "$path"
'
