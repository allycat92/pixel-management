#!/usr/bin/env bash
set -euo pipefail
out="$(realpath -m "${1:?output directory}")"; mkdir -p "$out"; export out
cd "$(dirname "$0")/../../.."
m=tools/sim/measure; export m
run(){ local f=$1;shift; if [[ ! -s "$out/$f" ]];then "$@" >"$out/$f.partial" && mv "$out/$f.partial" "$out/$f";fi; }
export -f run
case "${2:-conversion}" in
conversion)
 for mode in battle roll; do for arm in stock narrow admiral; do for start in 9001 9101 9801; do
 for lo in $(seq "$start" 6 "$((start+47))"); do echo "$arm $mode $lo"; done
 done;done;done | xargs -P"${JOBS:-6}" -n3 bash -c 'run "B-$0-$1-$2.jsonl" node "$m/d14-conversion.cjs" "$0" "$1" "$2" "$(($2+5))"'
 ;;
kits)
 for pair in "old ${OLD:?}" "new ${NEW:?}" "third ${THIRD:?}"; do echo "offers $pair"; done |
 while read -r prefix cohort path;do run "offers-$cohort.json" node "$m/d14-offers.cjs" "$path" pirateking 35;done
 for n in 80 160; do for key in control spellblade admiral pirateking shadowlord inquisitorlord siegemaster khan; do echo "$key $n";done;done |
 xargs -P"${JOBS:-6}" -n2 bash -c 'run "team-$0-$1.json" node "$m/d14-team-kit.cjs" "$0" balanced 20 "$1"'
 ;;
gates)
 run plain.txt bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum'
 run shadowmd5.txt bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum'
 run battle.txt node tools/sim/battle.js 100
 run shadow.txt node tools/sim/shadow.js 6 200 --check
 run fx.txt node tools/fxpreview/check.js
 run world.txt node tools/world/check.js
 run export.txt python3 tools/world/export_v2.py --check
 run endings.txt node tools/sim/endings.js 8 365
 ;;
*) exit 2;;
esac
