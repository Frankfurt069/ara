#!/bin/bash
# many.sh "args" "args" ... several pictures in one queue slot
D=/tmp/claude-0/s/922367658858/scratchpad/work/operators/headgear; exec /home/user/ara/tools/test/heavy.sh bash -c 'for x in "$@"; do timeout 200 /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I -W ignore '$D'/show.py $x; done' _ "$@"
