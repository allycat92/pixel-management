#!/usr/bin/env bash
set -euo pipefail
# Run from any directory: bash tools/sim/measure/d11-run.sh MODE OUT [D9_POOL].
cmd="${1:?mode required}"
OUT="$(realpath -m "${2:?output directory required}")"
POOL="${3:+$(realpath "$3")}"
mkdir -p "$OUT"
export OUT POOL
cd "$(dirname "$0")/../../.."
RUN=tools/sim/measure
export RUN
a="fieldmedic inquisitorlord shadowqueen liberator warlord frostjarl spellblade admiral khan demonhunter veteran"
b="fixer shadowlord bard pirateking liberator"
all="$(printf '%s\n' $a $b | awk '!seen[$0]++')"
run(){ local target="$1";shift; if [[ ! -s "$target" ]];then "$@" >"$target.partial" && mv "$target.partial" "$target";fi; }
export -f run
case "$cmd" in
starter) for k in blademaster ironwall tactician lancer huntress hedgemage fieldmedic fixer veteran;do for i in 9101 9107 9113 9119;do echo "$k $i";done;done | xargs -P5 -n2 bash -c 'run "$OUT/starter-$0-$1.jsonl" node "$RUN/d11-starter.cjs" "$0" "$1" "$(($1+5))"';;
starterteam) for k in blademaster ironwall tactician lancer huntress hedgemage fieldmedic fixer veteran;do for lv in 5 10 20;do echo "$k $lv";done;done | xargs -P3 -n2 bash -c 'run "$OUT/team-$0-$1.json" node "$RUN/d11-team-kit.cjs" "$0" balanced "$1" 80';;
pool) printf '%s\n' 9401 9404 9407 9410 9501 9504 9507 9510 | xargs -P3 -n1 bash -c 'run "$OUT/specs-$0.jsonl" node "$RUN/d4-specs.cjs" "$0" "$(($0+2))" 180';;
flow) printf '%s\n' 8101 8107 8113 8119 8125 8131 8137 8143 9101 9107 9113 9119 9125 9131 9137 9143 | xargs -P3 -n1 bash -c 'unset D8_KNOBS; run "$OUT/flow-stock-$0.jsonl" node "$RUN/d11-flow.cjs" "$0" "$(($0+5))"';;
gates)
 run "$OUT/plain.txt" bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum'
 run "$OUT/shadowmd5.txt" bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum'
 run "$OUT/battle.txt" node tools/sim/battle.js 100
 run "$OUT/shadow.txt" node tools/sim/shadow.js 6 200 --check
 run "$OUT/fx.txt" node tools/fxpreview/check.js
 run "$OUT/world.txt" node tools/world/check.js
 run "$OUT/export.txt" python3 tools/world/export_v2.py --check
 run "$OUT/endings.txt" node tools/sim/endings.js 8 365
 touch "$OUT/gates.done";;
bench)
 { for k in control fixer shadowlord bard pirateking liberator spellblade admiral khan frostjarl shadowqueen;do echo "$k 20";done; }|xargs -P2 -n2 bash -c 'run "$OUT/team-$0-$1.json" node "$RUN/d11-team-kit.cjs" "$0" balanced "$1" 80';;
recruit)
 for x in battle roll;do for i in 9001 9007 9013 9019 9025 9031 9037 9043;do echo "$x $i"; done;done | xargs -P3 -n2 bash -c 'run "$OUT/recruit-$0-$1.jsonl" node "$RUN/d11-captrack.cjs" A0 "$1" "$(($1+5))" "$0"';;
stock)
 printf '%s\n' fixer shadowlord bard pirateking liberator spellblade admiral khan frostjarl shadowqueen | xargs -P3 -n1 bash -c 'run "$OUT/offers-$0.json" node "$RUN/d11-offers.cjs" "$POOL" "$0" 35';;
previous)
 PRE="$(realpath "${4:?absolute f373632 tools workspace required}")"
 export PRE
 printf '%s\n' fixer shadowlord bard pirateking liberator spellblade admiral khan frostjarl shadowqueen | xargs -P3 -n1 bash -c 'run "$OUT/previous-$0.json" env SIM_ROOT="$PRE" node "$PRE/$RUN/d10-offers.cjs" "$POOL" "$0" 35';;
axisteam)
 node -e 'for(const [k,pts] of Object.entries(require("./tools/sim/measure/d11-drafts.json").axes))for(const x of pts)console.log(k,x.id)' | xargs -P3 -n2 bash -c 'run "$OUT/axis-team-$0-$1.json" node "$RUN/d11-team-kit.cjs" "$0" balanced 20 80 "$1"';;
axisoffers)
 node -e 'for(const [k,pts] of Object.entries(require("./tools/sim/measure/d11-drafts.json").axes))for(const x of pts)console.log(k,x.id)' | xargs -P4 -n2 bash -c 'run "$OUT/axis-$0-$1.json" node "$RUN/d11-offers.cjs" "$POOL" "$0" 35 "$1"';;
squad)
 for k in control shadowqueen;do for lv in 20 16;do for a in full trio solo;do echo "$k $lv $a";done;done;done | xargs -P2 -n3 bash -c 'run "$OUT/squad-$2-$0-$1.json" env SQUAD="$2" node "$RUN/d11-squad.cjs" "$0" balanced "$1" 80';;
*) exit 2;;
esac
