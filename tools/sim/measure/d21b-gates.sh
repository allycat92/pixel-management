#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out="$(realpath -m "${1:-out/d21b/gates}")"
mkdir -p "$out"
bash tools/sim/measure/d20-gates.sh "$out" &
base=$!
unset SIM_PACE_KNOBS SIM_UNIT_KNOBS SIM_SHADOW SIM_MERIT_KNOBS SIM_LEVEL_KNOBS SIM_ULT_KNOBS SIM_RANK_KNOBS SIM_PACE_BOT SIM_FACILITY_KNOBS SIM_FAC_RESERVE
old_growth="$(cat tools/sim/profiles/old_growth.json)"
old_rank="$(cat tools/sim/profiles/old_rank.json)"
old_facility="$(cat tools/sim/profiles/old_facility.json)"
run(){ local name=$1; shift; ( set +e; "$@" >"$out/$name.log" 2>&1; echo $? >"$out/$name.exit" ) & }
md5(){ env "$@" SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum; }
run pace md5 SIM_PACE_KNOBS='{"on":true}'
run pace-shadow md5 SIM_PACE_KNOBS='{"on":true}' SIM_SHADOW=1
run growth-only md5 SIM_PACE_KNOBS='{"on":true}' SIM_RANK_KNOBS="$old_rank" SIM_FACILITY_KNOBS="$old_facility"
run old-all md5 SIM_PACE_KNOBS='{"on":true}' SIM_LEVEL_KNOBS="$old_growth" SIM_RANK_KNOBS="$old_rank" SIM_FACILITY_KNOBS="$old_facility" SIM_PACE_BOT=0
run endings-units env SIM_UNIT_KNOBS='{"on":true}' node tools/sim/endings.js 8 365
run endings-pace env SIM_PACE_KNOBS='{"on":true}' node tools/sim/endings.js 8 365
wait "$base"
wait
for f in "$out"/*.exit; do [[ $(cat "$f") == 0 ]] || exit 1; done
