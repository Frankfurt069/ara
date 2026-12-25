#!/bin/bash
# heavy.sh <command...>  Runs a browser, Blender or build command in one of 3 slots, so that the machine is never overloaded. Waits for a free slot.
for n in $(seq 1 400); do for s in 1 2 3; do exec 9>"/tmp/claude-0/s/922367658858/scratchpad/work/slots/$s"; if flock -n 9; then "$@"; exit $?; fi; done; sleep 1.5; done; echo "no free slot"; exit 75
