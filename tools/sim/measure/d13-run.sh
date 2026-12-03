#!/usr/bin/env bash
set -euo pipefail
MODE="${1:?}"
OUT="$(realpath -m "${2:?}")"
POOL="${3:+$(realpath "$3")}"
mkdir -p "$OUT"
export OUT POOL
cd "$(dirname "$0")/../../.."
RUN=tools/sim/measure
export RUN
run(){ local t="$1";shift; if [[ ! -s "$t" ]];then "$@" >"$t.partial" && mv "$t.partial" "$t";fi; }
export -f run
case "$MODE" in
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
pool)
 printf '%s\n' 9601 9604 9607 9610 9701 9704 9707 9710 | xargs -P4 -n1 bash -c 'run "$OUT/specs-$0.jsonl" node "$RUN/d4-specs.cjs" "$0" "$(($0+2))" 180';;
stock)
 printf '%s\n' spellblade admiral khan shadowqueen pirateking fixer | xargs -P3 -n1 bash -c 'run "$OUT/offers-$0.json" node "$RUN/d13-offers.cjs" "$POOL" "$0" 35';;
thirdprior)
 PRE="${4:?prior root required}"
 export SIM_ROOT="$(realpath "$PRE")"
 printf '%s\n' spellblade admiral khan shadowqueen pirateking | xargs -P4 -n1 bash -c 'run "$OUT/previous-$0.json" node "$RUN/d13-offers.cjs" "$POOL" "$0" 35';;
axis)
 printf '%s\n' 2 3 4 | xargs -P3 -n1 bash -c 'run "$OUT/axis-fixer-$0.json" node "$RUN/d13-offers.cjs" "$POOL" fixer 35 "$0"';;
bench)
 printf '%s\n' control spellblade admiral khan shadowqueen pirateking fixer inquisitorlord siegemaster | xargs -P3 -n1 bash -c 'run "$OUT/team-$0-20.json" node "$RUN/d13-team-kit.cjs" "$0" balanced 20 80';;
axisteam)
 for role in balanced melee ranged heal;do for n in 80 160;do for k in control 2 3 4;do echo "$role $n $k";done;done;done | xargs -P4 -n3 bash -c 'if [[ $2 == control ]];then args=(control "$0" 20 "$1");else args=(fixer "$0" 20 "$1" "$2");fi;run "$OUT/axis-team-$0-$1-$2.json" node "$RUN/d13-team-kit.cjs" "${args[@]}"';;
squad)
 for k in control shadowqueen;do for lv in 20 16;do for a in full trio solo;do echo "$k $lv $a";done;done;done | xargs -P3 -n3 bash -c 'run "$OUT/squad-$2-$0-$1.json" env SQUAD="$2" node "$RUN/d13-squad.cjs" "$0" balanced "$1" 80';;
flow)
 for m in battle roll;do for i in 8101 8107 8113 8119 8125 8131 8137 8143;do echo "$m $i";done;done | xargs -P3 -n2 bash -c 'run "$OUT/flow-$0-$1.jsonl" node "$RUN/d13-flow.cjs" "$1" "$(($1+5))" "$0"';;
recruit|hexer|prior)
 if [[ "$MODE" == hexer ]];then starts="9101 9107 9113 9119 9125 9131 9137 9143"; arm=hexer0
 else starts="9001 9007 9013 9019 9025 9031 9037 9043 9101 9107 9113 9119 9125 9131 9137 9143"; arm=A0;fi
 if [[ "$MODE" == prior ]];then export SIM_ROOT="$POOL";fi
 for m in battle roll;do for i in $starts;do echo "$m $i $arm";done;done | xargs -P4 -n3 bash -c 'run "$OUT/recruit-$0-$1.jsonl" node "$RUN/d13-captrack.cjs" "$2" "$1" "$(($1+5))" "$0"';;
*) exit 2;;
esac
