#!/bin/bash
# run.sh <blast program> <dir> <ground|air|puff> <seed> <grid> <frames> <seconds> <turns, e.g. "0 1">   Simulates and draws in slices of 80 s, one machine slot each time.
export OMP_NUM_THREADS=${OMP_NUM_THREADS:-3} OMP_WAIT_POLICY=passive GOMP_SPINCOUNT=0; B=$1; D=$2; HEAVY="$(dirname "$0")/../../../../tools/test/heavy.sh"; mkdir -p "$D"
until bash "$HEAVY" "$B" sim "$3" "$4" "$5" "$6" "$7" "$D" 80 | tee -a "$D/log" | tail -1 | grep -q finished; do [ -f "$D/state" ] || exit 1; done
for t in $8; do for ((i = 0; i < $6; i += 5)); do e=$((i + 4)); [ $e -ge $6 ] && e=$(($6 - 1)); bash "$HEAVY" "$B" draw "$D" $i $e $t >> "$D/log" || exit 1; done; done; echo done >> "$D/log"
