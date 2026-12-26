#!/bin/bash
# rebuilds everything: parts and atlas (2 min, cloth is cached), bake (queue), paint, vests.blend
cd "$(dirname "$0")"; PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python; Q=/home/user/ara/tools/test/heavy.sh
$PY -I make.py redo=all > tmp/make.log 2>&1 || exit 1
[ "$1" = nobake ] || $Q $PY -I bake.py > tmp/bake.log 2>&1
$PY -I paint.py > tmp/paint.log 2>&1 && $PY -I assemble.py > tmp/as.log 2>&1; echo finished >> tmp/as.log
