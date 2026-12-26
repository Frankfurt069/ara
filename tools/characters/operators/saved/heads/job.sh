#!/bin/bash
# job.sh "script.py args" "script.py args" ... : several steps in ONE queue slot
cd "$(dirname "$0")"; [ "$1" = inner ] || exec /home/user/ara/tools/test/heavy.sh "$PWD/job.sh" inner "$@"; shift
for a in "$@"; do eval "set -- $a"; f=$1; shift; echo "== $f $*"; timeout 900 /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I -W ignore "$PWD/$f" "$@" 2>&1 | grep --line-buffered -v -E "^[0-9:.]+ +(render|blend|cycles)|^$|Saved|Library file"; done
