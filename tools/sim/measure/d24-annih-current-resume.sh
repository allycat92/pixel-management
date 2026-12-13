#!/usr/bin/env bash
set -euo pipefail
out=${1:?output}; jobs=${2:-6}; scope=${3:-main}
mkdir -p "$out"
emit(){ local mode=$1 arm=$2 n=$3
 for i in $(seq "$n"); do
  test -s "$out/$mode-$arm-$i.json" || printf '%s %s %s\n' "$mode" "$arm" "$i"
 done
}
schedule(){
 case "$scope" in
 main) for arm in R4 R5 R5K1; do emit battle "$arm" 48; emit roll "$arm" 48; done ;;
 screen) for at in 22 24 26; do for mul in 60 75; do
   [[ "$at/$mul" == 24/60 ]] && continue
   emit roll "A${at}M${mul}" 48
   emit battle "A${at}M${mul}" 12
 done; done ;;
 bcase) emit battle P3 48; emit battle R4K1 48 ;;
 cap) for arm in C50 C75; do emit battle "$arm" 12; emit roll "$arm" 48; done ;;
 *) exit 2 ;;
 esac
}
schedule | xargs -r -P "$jobs" -n3 bash -c '
 set -e
 path="$0/$1-$2-$3.json"
 test ! -s "$path" || exit 0
 tmp="$path.$$.part"
 node tools/sim/measure/d24-annih-current.cjs "$1" "$2" "$3" > "$tmp"
 test -s "$tmp"
 ln "$tmp" "$path" 2>/dev/null || test -s "$path"
 rm "$tmp"
' "$out"
