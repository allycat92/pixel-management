#!/usr/bin/env bash
set -euo pipefail
# Run from any directory: bash tools/sim/measure/d10-run.sh MODE OUT [D9_POOL].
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
starter) for k in blademaster ironwall tactician lancer huntress hedgemage fieldmedic fixer veteran;do for i in 9101 9107 9113 9119;do echo "$k $i";done;done | xargs -P5 -n2 bash -c 'run "$OUT/starter-$0-$1.jsonl" node "$RUN/d10-starter.cjs" "$0" "$1" "$(($1+5))"';;
starterteam) for k in blademaster ironwall tactician lancer huntress hedgemage fieldmedic fixer veteran;do for lv in 5 10 20;do echo "$k $lv";done;done | xargs -P3 -n2 bash -c 'run "$OUT/team-$0-$1.json" node "$RUN/d10-team-kit.cjs" "$0" balanced "$1" 80';;
pool) printf '%s\n' 9201 9204 9207 9210 9301 9304 9307 9310 | xargs -P3 -n1 bash -c 'run "$OUT/specs-$0.jsonl" node "$RUN/d4-specs.cjs" "$0" "$(($0+2))" 180';;
flow) printf '%s\n' 8101 8107 8113 8119 8125 8131 8137 8143 9101 9107 9113 9119 9125 9131 9137 9143 | xargs -P3 -n1 bash -c 'unset D8_KNOBS; run "$OUT/flow-stock-$0.jsonl" node "$RUN/d8-flow.cjs" "$0" "$(($0+5))"';;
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
 { for k in control $all;do echo "$k 20";done;for k in control shadowlord bard;do echo "$k 10";done; } | xargs -P2 -n2 bash -c 'run "$OUT/team-$0-$1.json" node "$RUN/d10-team-kit.cjs" "$0" balanced "$1" 80';;
stock)
 printf '%s\n' $all | xargs -P3 -n1 bash -c 'run "$OUT/offers-$0.json" node "$RUN/d10-offers.cjs" "$POOL" "$0" 35';;
recruit)
 for x in battle roll;do for i in 9001 9007 9013 9019 9025 9031 9037 9043;do echo "$x $i"; done;done | xargs -P3 -n2 bash -c 'run "$OUT/recruit-$0-$1.jsonl" node "$RUN/d10-captrack.cjs" A0 "$1" "$(($1+5))" "$0"';;
sweep)
 node -e 'for(const [k,[p,v]] of Object.entries(require("./tools/sim/measure/d10-drafts.json").axes))for(const x of v)console.log(k,x)' | xargs -P3 -n2 bash -c '
 run "$OUT/sweep-$0-$1.json" node "$RUN/d10-offers.cjs" "$POOL" "$0" 35 "$1"
 run "$OUT/sweep-team-$0-$1-20.json" node "$RUN/d10-team-kit.cjs" "$0" balanced 20 80 "$1"
 if [[ "$0" = shadowlord || "$0" = bard ]];then run "$OUT/sweep-team-$0-$1-10.json" node "$RUN/d10-team-kit.cjs" "$0" balanced 10 80 "$1";fi';;
combined)
 printf '%s\n' $b | xargs -P2 -n1 bash -c 'export D10_COMBINED=1; run "$OUT/combined-$0.json" node "$RUN/d10-offers.cjs" "$POOL" "$0" 35';;
squad)
 { for k in control shadowqueen;do for l in 20 16;do for s in full trio solo;do echo "$k $l $s";done;done;done; } | xargs -P2 -n3 bash -c 'export SQUAD="$2"; run "$OUT/squad-$2-$0-$1.json" node "$RUN/d10-squad.cjs" "$0" balanced "$1" 80';;
*) exit 2;;
esac
