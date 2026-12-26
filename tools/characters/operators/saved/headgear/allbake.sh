#!/bin/bash
# lo.py (atlas), bakes (one queue slot each, again if the memory ran out), paint, final
D=/tmp/claude-0/s/922367658858/scratchpad/work/operators/headgear; P="/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I -W ignore"
b(){ for i in 1 2 3 4; do for k in $(seq 100); do [ $(awk '/MemAvailable/{print int($2/1e6)}' /proc/meminfo) -ge 5 ] && break; sleep 3; done; /home/user/ara/tools/test/heavy.sh timeout 600 $P $D/bake.py "$@" && return 0; sleep 10; done; return 1; }
rm -f $D/bake/*; $P $D/lo.py && b size=4096 passes=N n=4 && b size=4096 passes=I,P && b size=2048 passes=C c=9 && b size=2048 passes=G g=8 && $P $D/paint.py size=4096 && $P $D/final.py && echo FINISHED
