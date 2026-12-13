#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
mkdir -p out/final-shards
gen(){
 for arm in K0 K1 K2; do
  for i in 0 1 2 3 4 5; do
   a=$((i*8+1)); b=$((a+7)); printf '%s %s %s %s\n' battle "$arm" "$(seq -s, "$a" "$b")" "$i"
   printf '%s %s %s %s\n' roll "$arm" "$(seq -s, "$a" "$b"),$(seq -s, "$((a+200))" "$((b+200))")" "$i"
  done
 done
 for i in 0 1 2 3; do
  a=$((i*4+1)); b=$((a+3)); printf '%s %s %s %s\n' past K0 "$(seq -s, "$a" "$b")" "$i"
  printf '%s %s %s %s\n' battle K2a "$(seq -s, "$a" "$b")" "$i"
 done
}
gen | xargs -P "${JOBS:-9}" -n4 bash -c '
 mode=$0; arm=$1; sel=$2; n=$3
 t="out/final-shards/$mode-$arm-$n"
 test -s "$t.jsonl" && exit 0
 if [[ "$mode" == past ]]; then export SIM_W2_PAST_SALVATION=1; mode=battle; fi
 node tools/sim/measure/d20-growth.cjs "$mode" "$arm" "$sel" > "$t.part" 2> "$t.log" && mv "$t.part" "$t.jsonl"
 '
