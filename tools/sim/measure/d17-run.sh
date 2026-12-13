#!/usr/bin/env bash
set -euo pipefail
out="$(realpath -m "${1:?out}")"; mkdir -p "$out"; export out
cd "$(dirname "$0")/../../.."
command="${2:?main|boost|gates}"
pools=""
if [[ "$command" != gates ]]; then
 pools="$(realpath "${3:?pools}")"; export pools
 shift 3
fi
run(){ local p="$out/$1";shift;if [[ ! -s "$p" ]];then "$@" >"$p.partial" && mv "$p.partial" "$p";fi; }
kit(){
 local key="$1" arm="$2" set="$3"
 if [[ "$set" == n[0-9]* ]]; then
  run "kit-$key-$arm-$set.json" node tools/sim/measure/d17-team-kit.cjs "$key" balanced 20 "${set:1}" "${arm/stock/}"
 else
  run "kit-$key-$arm-$set.json" node tools/sim/measure/d17-offers.cjs "$pools/$set" "$key" 35 "${arm/stock/}"
 fi
}
export -f run kit
case "$command" in
main|boost)
 if [[ "$command" == main ]];then
  arms=(stock p35 c4 n2)
 else
  (($#>0)) || exit 2
  arms=(); for k in "$@"; do case "$k" in p35|c4|n2) arms+=("$k+dmg3");; *) exit 2;; esac; done
 fi
 {
  if [[ "$command" == main ]]; then printf 'control stock n80\ncontrol stock n160\n'; fi
  for arm in "${arms[@]}"; do for set in n80 n160 old new third; do echo "purifier $arm $set";done;done
 } | xargs -P"${JOBS:-5}" -n3 bash -c 'kit "$0" "$1" "$2"'
 ;;
gates)
 unset SIM_MERIT_KNOBS SIM_ULT_KNOBS SIM_PACE_KNOBS
 run plain.txt bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum' &
 run shadowmd5.txt bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum' &
 run battle.txt node tools/sim/battle.js 100 &
 run shadow.txt node tools/sim/shadow.js 6 200 --check &
 run fx.txt node tools/fxpreview/check.js &
 run world.txt node tools/world/check.js &
 run export.txt python3 tools/world/export_v2.py --check &
 run endings.txt node tools/sim/endings.js 8 365 &
 status=0; for pid in $(jobs -p); do wait "$pid" || status=1;done
 exit "$status"
 ;;
*) exit 2;;
esac
