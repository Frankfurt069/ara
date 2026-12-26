#!/bin/bash
# posetest.sh : the four sets on the body in the poses of the game -> shots/pose_*.png
cd "$(dirname "$0")"; [ "$1" = inner ] || exec /home/user/ara/tools/test/heavy.sh "$PWD/posetest.sh" inner "$@"; shift
P=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python; H=$PWD/heads.blend; Q=$PWD/garments.blend
run(){ $P -I -W ignore ../body/test.py out=shots/$1 "parts=$2" "add=$3" ${@:4} 2>&1 | grep -E "Error|line |assert"; }
S1="rolled,-head_beard"; A1="$H:head_beard,eyes_beard,lashes_beard,tufts_beard;$Q:shemagh"; S2="long,-head_goatee"; A2="$H:head_goatee_slim,eyes_goatee,lashes_goatee;$Q:half_mask"; S3="heavy,-head_balaclava"; A3="$H:head_buzz,eyes_buzz,lashes_buzz;$Q:balaclava"; S4="scout,-head_stubble"; A4="$H:head_stubble_slim,eyes_stubble,lashes_stubble;$Q:hood"
for k in ${1:-1 2 3 4}; do eval "s=\$S$k; a=\$A$k"; run p$k "$s" "$a" poses=stand@1,run@0.45,reload@0.7,up@1,down@1 gap=.9 size=1300x520 samples=12 name=p; run p$k "$s" "$a" views=head pose=fire@1 size=640x480 samples=20; done
