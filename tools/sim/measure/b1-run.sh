#!/bin/bash
# 밸런스 1차: b1-run.sh <tag> <resolve battle|roll> <seedFrom> <seedTo> [days 500] — 4 병렬, 판마다 JSON 한 줄 → OUT/<tag>.jsonl
# env: OUT (기본 /tmp/b1), STATK (Stats 값 덮기 JSON, 예 '{"BM_ELV8":null}'), FIX_DIR (첫 결전 편성 저장 → b1-kings.cjs·b1-kcal.cjs 입력), JOBS
H="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-/tmp/b1}"
tag=$1; res=$2; a=$3; b=$4; days=${5:-500}
mkdir -p "$OUT/$tag"
seq "$a" "$b" | xargs -P "${JOBS:-4}" -I{} sh -c "node '$H/b1-run.cjs' {} $days $res > '$OUT/$tag/{}.json' 2>'$OUT/$tag/{}.err'"
cat "$OUT/$tag"/*.json > "$OUT/$tag.jsonl"
echo "done $tag → $OUT/$tag.jsonl"
