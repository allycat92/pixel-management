#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out="$(realpath -m "${1:-out/d21b/shards}")"
mkdir -p "$out"
export D21B_OUT="$out"
list(){
 for i in {0..11}; do
  a=$((i*4+1)); b=$((a+3)); sel=$(seq -s, "$a" "$b")
  for arm in R0 R1 R2 R2old; do
    printf 'battle %s %s %s\nroll %s %s %s\n' "$arm" "$sel" "$i" "$arm" "$sel" "$i"
  done
  if ((i < 4)); then printf 'battle R2tb %s %s\n' "$sel" "$i"; fi
 done
}
list | xargs -P "${JOBS:-9}" -n4 bash -c '
 p="$D21B_OUT/$0-$1-$3"
 [[ -s "$p.jsonl" ]] && exit 0
 node tools/sim/measure/d21b-rank.cjs "$0" "$1" "$2" >"$p.part" 2>"$p.log" && mv "$p.part" "$p.jsonl"
'
