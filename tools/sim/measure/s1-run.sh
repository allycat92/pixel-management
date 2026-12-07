#!/bin/bash
# 스카우팅 영입 짝 측정: s1-run.sh <seedFrom> <seedTo> [days 400] [battle|roll] [arms "off fill base"] — JOBS 병렬 (기본 4), 판마다 JSON 한 줄 → OUT/<arm>.jsonl
# env: OUT (기본 /tmp/s1), JOBS. 요약: python3 tools/sim/measure/s1-summary.py OUT/off.jsonl OUT/fill.jsonl OUT/base.jsonl
H="$(cd "$(dirname "$0")" && pwd)"; OUT="${OUT:-/tmp/s1}"
a=$1; b=$2; days=${3:-400}; res=${4:-battle}; arms=${5:-off fill base}
for arm in $arms; do mkdir -p "$OUT/$arm"; done
for arm in $arms; do for i in $(seq "$a" "$b"); do echo "$arm $i"; done; done \
  | xargs -P "${JOBS:-4}" -n 2 sh -c "node '$H/s1-scout.cjs' \$1 $days \$0 $res > '$OUT/'\$0'/'\$1'.json' 2>'$OUT/'\$0'/'\$1'.err'"
for arm in $arms; do for i in $(seq "$a" "$b"); do cat "$OUT/$arm/$i.json"; done > "$OUT/$arm.jsonl"; done
echo "done → $OUT ($arms)"
