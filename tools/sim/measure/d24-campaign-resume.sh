#!/usr/bin/env bash
set -euo pipefail
dest=${1:?output}; arms=${2:-P3,K0}; workers=${3:-7}; override=${4:-}; mkdir -p "$dest"
for s in $(seq 1 48); do for a in ${arms//,/ }; do [ -s "$dest/$a-$s.json" ] || printf '%s %s\n' "$a" "$s"; done; done |
xargs -r -P "$workers" -n2 bash -c '
set -e
path="$0/$2-$3.json"; tmp="$path.$$.part"; node tools/sim/measure/d24-campaign.cjs "$2" "$3" "$1" >"$tmp"; test -s "$tmp"; mv "$tmp" "$path"
' "$dest" "$override"
