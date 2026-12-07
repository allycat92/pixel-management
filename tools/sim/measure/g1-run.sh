#!/bin/bash
# 금화 장부 1차: g1-run.sh <tag> <resolve battle|roll> <seedFrom> <seedTo> [days 400] — JOBS 병렬 (기본 4), 판마다 JSON 한 줄 → OUT/<tag>.jsonl
# env: OUT (기본 /tmp/g1), JOBS. 요약: python3 tools/sim/measure/g1-summary.py OUT/<tag>.jsonl
H="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-/tmp/g1}"
tag=$1; res=$2; a=$3; b=$4; days=${5:-400}
mkdir -p "$OUT/$tag"
seq "$a" "$b" | xargs -P "${JOBS:-4}" -I{} sh -c "node '$H/g1-ledger.cjs' {} $days $res > '$OUT/$tag/{}.json' 2>'$OUT/$tag/{}.err'"
for i in $(seq "$a" "$b"); do cat "$OUT/$tag/$i.json"; done > "$OUT/$tag.jsonl"
echo "done $tag → $OUT/$tag.jsonl"
