#!/bin/bash
# run.sh script.py args  -> through the queue, only errors and own prints
exec /home/user/ara/tools/test/heavy.sh /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I "$@" 2>&1 | grep --line-buffered -v -E "^[0-9:.]+ +(render|blend|cycles)|^$|Saved|Library file"
