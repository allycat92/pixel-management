#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out="$(realpath -m "${1:-out/d20b/shards}")"
mkdir -p "$out"
export D20B_OUT="$out"
gen() {
  for n in {0..11}; do
    a=$((n*4+1)); b=$((a+3)); ids=$(seq -s, "$a" "$b")
    for k in 2.25 1 0; do
      printf 'battle %s %s %s\nroll %s %s %s\n' "$k" "$ids" "$n" "$k" "$ids" "$n"
    done
  done
}
gen | xargs -P "${JOBS:-9}" -n4 bash -c '
  p="$D20B_OUT/$0-$1-$3"
  [[ -s "$p.jsonl" ]] && exit 0
  node tools/sim/measure/d20b-rep.cjs "$0" "$1" "$2" > "$p.part" 2> "$p.log" && mv "$p.part" "$p.jsonl"
'
