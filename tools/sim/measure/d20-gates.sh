#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$here/../../.."
out="${1:-/tmp/d20-gates}"
mkdir -p "$out"
# 「끈 상태」 md5 관문: 켜 둔 조정값이 끼지 않게 (SIM_PACE_KNOBS 가 남아 있으면 새 규칙 판으로 돈다)
unset SIM_PACE_KNOBS SIM_UNIT_KNOBS SIM_SHADOW SIM_MERIT_KNOBS SIM_LEVEL_KNOBS SIM_ULT_KNOBS SIM_RANK_KNOBS SIM_PACE_BOT SIM_FACILITY_KNOBS SIM_FAC_RESERVE
run(){ local name=$1; shift; ( "$@" > "$out/$name.log" 2>&1; echo $? > "$out/$name.exit" ) & }
run plain bash -o pipefail -c 'SIM_JSON=1 node tools/sim/bot.js 6 200 | md5sum'
run shadow-md5 bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 node tools/sim/bot.js 6 200 | md5sum'
run units-md5 bash -o pipefail -c 'SIM_JSON=1 SIM_SHADOW=1 SIM_UNIT_KNOBS='"'"'{"on":true}'"'"' node tools/sim/bot.js 6 200 | md5sum'
run shadow node tools/sim/shadow.js 6 200 --check
run battle node tools/sim/battle.js 100
run endings node tools/sim/endings.js 8 365
run fx node tools/fxpreview/check.js
run world node tools/world/check.js
run export python3 tools/world/export_v2.py --check
wait
for status in "$out"/*.exit;do test "$(cat "$status")" = 0 || exit 1; done
