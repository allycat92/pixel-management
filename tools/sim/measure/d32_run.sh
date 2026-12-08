#!/usr/bin/env bash
# tools/sim/measure/d32_run.sh /tmp/d32-out [repetitions=5]
# Unique Node process per seed/arm/repetition; never parallelize the timed matrix.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="${1:?output directory required}"
repeats="${2:-5}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
for ((rep=1;rep<=repeats;rep++)); do
  for seed in {1..8}; do
    if (( (seed + rep) % 2 )); then arms=(off scout); else arms=(scout off); fi
    for arm in "${arms[@]}"; do
      p="$out/measure-$arm-$seed-$rep.json"
      if [[ -f "$p" ]]; then continue; fi
      node "$here/d32_node.cjs" "$arm" "$seed" "$rep" "$out"
    done
  done
done
for seed in {1..8}; do
  for arm in off scout; do
    p="$out/control-$arm-$seed-0.json"
    if [[ -f "$p" ]]; then continue; fi
    node "$here/d32_node.cjs" "$arm" "$seed" 0 "$out" 400 control
  done
done
