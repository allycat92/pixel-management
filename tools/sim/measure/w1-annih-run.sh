# usage: run.sh tag resolve n days rule WK
cd /home/user/pixel-management
tag=$1; res=$2; n=$3; days=$4; rule=$5; export WK=$6
J=4; per=$(( (n+J-1)/J ))
for k in $(seq 0 $((J-1))); do SIM_PACE_KNOBS="{\"on\":true,\"rule\":$rule}" node /tmp/meas/world.cjs $per $days $((1+per*k)) $res > /tmp/meas/$tag.$k.json & done; wait
