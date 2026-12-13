#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out=$(realpath "${1:?output directory}")
mkdir -p "$out"
{ for spec in 'battle 1' 'roll 1' 'roll 2'; do
    read -r mode week <<<"$spec"
    for i in $(seq 1 4 48); do
      for arm in P5 P6 P8 P8x45 P8x55 P8x60 P8ramp P8d14 P8d28 P8rep1; do
        echo "$arm $mode $week $i $((i+3))"
      done
    done
  done
} | xargs -n5 -P"${JOBS:-7}" bash -c '
  out=$0; arm=$1; mode=$2; week=$3; first=$4; last=$5
  file="$out/$mode-w$week-$arm-$first.jsonl"
  if [[ -s "$file" ]] && [[ $(wc -l < "$file") == 4 ]]; then exit 0; fi
  if [[ -s "$file.tmp" ]]; then
    good=$(python3 -c "import json,sys; f=open(sys.argv[1], \"rb+\"); start=int(sys.argv[2]); n=0
while n<4:
    line=f.readline()
    try: assert line.endswith(bytes([10])) and json.loads(line)[\"seed\"]==start+n
    except (ValueError,AssertionError,KeyError): f.seek(-len(line),1); f.truncate(); break
    n+=1
print(n)" "$file.tmp" "$first") || exit 1
    first=$((first+good))
  fi
  if [[ "$first" -le "$last" ]]; then
    node tools/sim/measure/d26-run.cjs "$arm" "$mode" "$week" "$first" "$last" >> "$file.tmp" || exit 1
  fi
  [[ $(wc -l < "$file.tmp") == 4 ]] && mv "$file.tmp" "$file"
' "$out"
