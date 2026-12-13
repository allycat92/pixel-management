#!/usr/bin/env bash
set -euo pipefail
out="$(realpath "${1:?out}")"; pools="$(realpath "${2:?pools}")"; export out pools
cd "$(dirname "$0")/../../.."
run(){ local f=$1;shift; if [[ ! -s "$out/$f" ]];then "$@" >"$out/$f.partial" && mv "$out/$f.partial" "$out/$f";fi; }
kit() {
 local key="$1" axis="$2" job="$3"
 if [[ -n "${D16_ONLY_AXIS:-}" && ! "$axis" =~ $D16_ONLY_AXIS ]]; then return; fi
 if [[ -n "${D16_ONLY:-}" && "$job" != "$D16_ONLY" ]]; then return; fi
 if [[ "$job" == n[0-9]* ]]; then
  run "kit-$key-$axis-$job.json" node tools/sim/measure/d16-team-kit.cjs "$key" balanced 20 "${job:1}" "${axis/stock/}"
 else
  run "kit-$key-$axis-$job.json" node tools/sim/measure/d16-offers.cjs "$pools/$job" "$key" 35 "${axis/stock/}"
 fi
}
export -f run kit
{
 for n in n80 n160; do echo "control stock $n"; done
 while read -r k args; do
  for a in stock $args; do
   for j in n80 n160 old new third; do echo "$k $a $j"; done
  done
 done <<'ROWS'
purifier ult-2.5 burn-2 ult-3
censer ult-1.1 hp-1.4
mooncaller regen-1.4
rootkeeper regen-0 basic-1.95
ROWS
} | xargs -P"${JOBS:-2}" -n3 bash -c 'kit "$0" "$1" "$2"'
