#!/usr/bin/env bash
set -euo pipefail
out="$(realpath -m "${1:?output directory}")"; mkdir -p "$out"; export out
cd "$(dirname "$0")/../../.."
run(){ local path="$out/$1";shift; if [[ ! -s "$path" ]]; then "$@" >"$path.partial"; mv "$path.partial" "$path"; fi; }
arm(){
 local a="$1" mode="$2" start="$3" knob
 case "$a" in
 off) knob='{"on":false}';;
 on) knob='{"on":true}';;
 no2|no3|no4) knob='{"on":true,"tiers":{"'${a:2}'":{"lv":0,"gear":false,"vet":0,"rep":0,"pay":1.3}}}';;
 *) exit 2;;
 esac
 local file="$out/M-$a-$mode-$start.jsonl" next
 [[ ! -s "$file" ]] || return 0
 exec 9>"$file.lock"; flock -x 9 || return
 [[ ! -s "$file" ]] || return 0
 # Resume valid checkpoints after the execution environment was disconnected.
 next="$(python3 - "$file.partial" "$start" "$a" "$mode" <<'PY2'
from pathlib import Path
import json,sys
p=Path(sys.argv[1]); seed=int(sys.argv[2]); arm,mode=sys.argv[3:]
tail=0
if p.exists():
    with p.open('r+b') as f:
        for line in f:
            if not line.endswith(b'\n'): break
            row=json.loads(line)
            assert (row['seed'],row['arm'],row['mode'])==(seed,arm,mode)
            seed+=1; tail+=len(line)
        f.truncate(tail)
print(seed)
PY2
 )" || return
 if (( next <= start+5 )); then
  env SIM_MERIT_KNOBS="$knob" node tools/sim/measure/d16-conversion.cjs "$a" "$mode" "$next" "$((start+5))" >>"$file.partial" || return
 fi
 test "$(wc -l <"$file.partial")" -eq 6 && mv "$file.partial" "$file"
}
export -f run arm
case "${2:-main}" in
main) arms="off on";blocks="1001 2001 3001 4001 5001 9001 9101 9801";;
ablate) arms="no2 no3 no4"; blocks="1001 2001 3001 4001 5001";;
gates)
 unset SIM_MERIT_KNOBS
 run plain.txt bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum'
 run shadowmd5.txt bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum'
 run onmd5.txt bash -o pipefail -c 'SIM_MERIT_KNOBS='"'"'{"on":true}'"'"' SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum'
 run battle.txt node tools/sim/battle.js 100
 run shadow.txt node tools/sim/shadow.js 6 200 --check
 run fx.txt node tools/fxpreview/check.js
 run world.txt node tools/world/check.js
 run export.txt python3 tools/world/export_v2.py --check
 run endings.txt node tools/sim/endings.js 8 365
 exit;;
*) exit 2;;
esac
for mode in ${MODES:-battle roll};do for block in $blocks;do
 for started in $(seq "$block" 6 "$((block+47))");do for a in $arms;do if [[ -z "${D16_ONLY_ARM:-}" || "$a" == "$D16_ONLY_ARM" ]]; then echo "$a $mode $started"; fi;done;done
done;done | xargs -P"${JOBS:-8}" -n3 bash -c 'arm "$0" "$1" "$2"'
