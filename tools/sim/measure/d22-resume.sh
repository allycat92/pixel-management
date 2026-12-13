#!/usr/bin/env bash
set -euo pipefail
out=${1:?Output directory}; workers=${2:-7}; mkdir -p "$out"
tasks() { for mode in battle roll; do for seed in $(seq 1 48); do for arm in P3 H1 H12 H123; do
test -s "$out/$mode-$arm-$seed.json" || printf '%s %s %s %s\n' "$out" "$mode" "$arm" "$seed"
done; done; done; }
tasks | xargs -r -n4 -P "$workers" bash -c '
set -eu
path="$0/$1-$2-$3.json"; tmp="$path.$$.part"
node tools/sim/measure/d22-paired.cjs "$1" "$2" "$3" >"$tmp"
test -s "$tmp"; mv "$tmp" "$path"
'
