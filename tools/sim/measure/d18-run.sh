#!/usr/bin/env bash
set -euo pipefail
out="$(realpath -m "${1:?out}")"; mkdir -p "$out"; export out
cd "$(dirname "$0")/../../.."
command="${2:?main|more|recruit|gates}"
pools=""
if [[ "$command" == main || "$command" == more ]]; then
 pools="$(realpath "${3:?pools}")"; export pools
 shift 3
fi
run(){ local p="$out/$1";shift;if [[ ! -s "$p" ]];then "$@" >"$p.partial" && mv "$p.partial" "$p";fi; }
kit(){
 local key="$1" arm="$2" set="$3"
 if [[ "$set" == n[0-9]* ]]; then
  run "kit-$key-$arm-$set.json" node tools/sim/measure/d18-team-kit.cjs "$key" balanced 20 "${set:1}" "${arm/stock/}"
 else
  run "kit-$key-$arm-$set.json" node tools/sim/measure/d18-offers.cjs "$pools/$set" "$key" 35 "${arm/stock/}"
 fi
}
export -f run kit
case "$command" in
main|more)
 {
  if [[ "$command" == main ]]; then
   printf 'control stock n80\ncontrol stock n160\n'
   set -- purifier:stock purifier:p30 purifier:p25 crusader:stock arbalest:stock
  fi
  for pair in "$@"; do for set in n80 n160 old new third; do echo "${pair%:*} ${pair#*:} $set";done;done
 } | xargs -P"${JOBS:-6}" -n3 bash -c 'kit "$0" "$1" "$2"'
 ;;
recruit)
 arm="${3:-stock}"
 for b in 9001 9101; do
  for ((j=b;j<b+48;j+=4)); do echo "$arm $b $j $((j+3))"; done
 done | xargs -P"${JOBS:-4}" -n4 bash -c 'run "recruit-$0-$1-$2.jsonl" node tools/sim/measure/d18-recruit.cjs "$0" "$2" "$3"'
 ;;
gates)
 unset SIM_MERIT_KNOBS SIM_ULT_KNOBS SIM_PACE_KNOBS
 pids=()
 run plain.txt bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum' & pids+=("$!")
 run shadowmd5.txt bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum' & pids+=("$!")
 run battle.txt node tools/sim/battle.js 100 & pids+=("$!")
 run shadow.txt node tools/sim/shadow.js 6 200 --check & pids+=("$!")
 run fx.txt node tools/fxpreview/check.js & pids+=("$!")
 run world.txt node tools/world/check.js & pids+=("$!")
 run export.txt python3 tools/world/export_v2.py --check & pids+=("$!")
 run endings.txt node tools/sim/endings.js 8 365 & pids+=("$!")
 status=0; for pid in "${pids[@]}"; do wait "$pid" || status=1;done
 exit "$status"
 ;;
*) exit 2;;
esac
