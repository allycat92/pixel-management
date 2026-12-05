#!/usr/bin/env bash
set -uo pipefail
o=$(realpath -m "${1:?outdir}"); mkdir -p "$o"
cd "$(dirname "$0")/../../.."
off=c2d43f76834964b83580680c55fde775
unit='{"on":true}'
gate() {
  local name=$1;shift
  [[ $(cat "$o/$name.exit" 2>/dev/null) == 0 ]] && return 0
  (env -u SIM_UNIT_KNOBS -u SIM_PACE_KNOBS -u SIM_SHADOW -u SIM_MASTER_WEEKS -u SIM_LEVEL_KNOBS "$@" > "$o/$name.log" 2>&1); echo $? > "$o/$name.exit"
}
md5() {
  local name=$1 exp=$2; shift 2
  [[ $(cat "$o/$name.exit" 2>/dev/null) == 0 ]] && return 0
  (
   set -o pipefail
   h=$(env -u SIM_UNIT_KNOBS -u SIM_PACE_KNOBS -u SIM_SHADOW -u SIM_MASTER_WEEKS -u SIM_LEVEL_KNOBS SIM_JSON=1 "$@" node tools/sim/bot.js 6 200 | md5sum | cut -c1-32) || exit 1
   printf '%s %s %s\n' "$name" "$h" "$exp"
   [[ $h = "$exp" ]]
  ) > "$o/$name.log" 2>&1; echo $? > "$o/$name.exit"
}
md5 off "$off"
md5 off-shadow "$off" SIM_SHADOW=1
md5 p5 a1afdbb7688a91281095e1c988919996 SIM_PACE_KNOBS='{"on":true,"rule":5}'
md5 p6 595e3e4f93dec0b423e19aa83e0392ab SIM_PACE_KNOBS='{"on":true,"rule":6}'
md5 p8 443bab0b6a8f12562092a21c8b07729d SIM_PACE_KNOBS="$unit"
gate shadow node tools/sim/shadow.js 6 200 --check
gate battle node tools/sim/battle.js 100
gate endings-off node tools/sim/endings.js 8 365
gate endings-unit SIM_UNIT_KNOBS="$unit" node tools/sim/endings.js 8 365
gate endings-both SIM_UNIT_KNOBS="$unit" SIM_PACE_KNOBS="$unit" node tools/sim/endings.js 8 365
gate endings-pace SIM_PACE_KNOBS="$unit" node tools/sim/endings.js 8 365
gate fx node tools/fxpreview/check.js
gate world node tools/world/check.js
gate export python3 tools/world/export_v2.py --check
awk '$1 != 0 {err=1} END {exit err}' "$o"/*.exit
