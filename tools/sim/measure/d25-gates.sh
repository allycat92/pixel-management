#!/usr/bin/env bash
set -euo pipefail
cd "${1:?source}"
out=${2:?absolute output}
mkdir -p "$out"
off=c2d43f76834964b83580680c55fde775
v1=36ac147c57d5f15a8072d67e607cd78f
v2=ef8a178868398888e94bc698aded85b6
pace=a1afdbb7688a91281095e1c988919996
both=b48e6be72ff1e6bdcf28935e2da58485
check(){
 local arm=$1 expect=$2; shift 2
 local actual
 actual=$(env -u SIM_UNIT_KNOBS -u SIM_PACE_KNOBS -u SIM_SHADOW SIM_JSON=1 "$@" node tools/sim/bot.js 6 200 | md5sum | cut -d' ' -f1)
 printf '%s %s %s\n' "$arm" "$actual" "$expect" >> "$out/gates.log"
 test "$actual" = "$expect"
}
: > "$out/gates.log"
check off "$off" & a=$!
check v1 "$v1" SIM_UNIT_KNOBS='{"on":true,"v":1}' & b=$!
check v2 "$v2" SIM_UNIT_KNOBS='{"on":true}' & c=$!
check pace "$pace" SIM_PACE_KNOBS='{"on":true}' & d=$!
check both "$both" SIM_UNIT_KNOBS='{"on":true}' SIM_PACE_KNOBS='{"on":true}' & e=$!
bad=0
for id in "$a" "$b" "$c" "$d" "$e"; do wait "$id" || bad=1; done
test "$bad" = 0
check off-shadow "$off" SIM_SHADOW=1 & a=$!
check v2-shadow "$v2" SIM_SHADOW=1 SIM_UNIT_KNOBS='{"on":true}' & b=$!
SIM_UNIT_KNOBS='{"on":true}' node tools/sim/endings.js 8 365 > "$out/endings.log" 2>&1 & c=$!
for id in "$a" "$b" "$c"; do wait "$id" || bad=1; done
test "$bad" = 0
