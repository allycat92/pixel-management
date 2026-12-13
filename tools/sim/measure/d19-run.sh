#!/usr/bin/env bash
set -euo pipefail
out="$(realpath -m "${1:?out}")";mkdir -p "$out"; export out
kind="${2:?campaign|gates|value|clans}"
cd "$(dirname "$0")/../../.."
unset SIM_UNIT_KNOBS SIM_SHADOW SIM_MERIT_KNOBS SIM_LEVEL_KNOBS SIM_ULT_KNOBS SIM_PACE_KNOBS
run(){ local p="$out/$1";shift;if [[ ! -s "$p" ]]; then "$@" >"$p.partial" 2>"$p.stderr" && mv "$p.partial" "$p";fi; }
seedone(){
 local mode="$1" arm="$2" seed="$3"
 if [[ "$arm" == on ]];then export SIM_UNIT_KNOBS='{"on":true}';else unset SIM_UNIT_KNOBS;fi
 run "sample-$mode-$arm-$seed.jsonl" node tools/sim/measure/d19-campaign.cjs "$arm" "$mode" "$seed"
}
export -f run seedone
case "$kind" in
campaign)
 mode="${3:?roll|battle}"
 [[ "$mode" == roll || "$mode" == battle ]]
 { for b in 1001 2001 3001 4001 5001;do for((i=b;i<b+48;i++));do for a in off on;do echo "$mode $a $i";done;done;done; } |
 xargs -P"${JOBS:-10}" -n3 bash -c 'seedone "$0" "$1" "$2"'
 ;;
gates)
 p=()
 run off-plain.txt bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum' & p+=("$!")
 run off-shadowmd5.txt bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum' & p+=("$!")
 run on-plain.txt env SIM_UNIT_KNOBS='{"on":true}' bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum' & p+=("$!")
 run off-shadow.txt node tools/sim/shadow.js 6 200 --check & p+=("$!")
 run on-shadow.txt env SIM_UNIT_KNOBS='{"on":true}' node tools/sim/shadow.js 6 200 --check & p+=("$!")
 run battle.txt node tools/sim/battle.js 100 & p+=("$!")
 run fx.txt node tools/fxpreview/check.js & p+=("$!")
 run world.txt node tools/world/check.js & p+=("$!")
 run export.txt python3 tools/world/export_v2.py --check & p+=("$!")
 run off-endings.txt node tools/sim/endings.js 8 365 & p+=("$!")
 run on-endings.txt env SIM_UNIT_KNOBS='{"on":true}' bash -c 'node tools/sim/endings.js 8 365; c=$?; echo "exit=$c"' dummy & p+=("$!")
 ec=0;for j in "${p[@]}";do wait "$j"||ec=1;done;exit "$ec"
 ;;
value) run value.json node tools/sim/measure/d19-value.cjs "${3:-48}";;
clans) run clans.json node tools/sim/measure/d19-clans.cjs;;
*)exit 2;;
esac
