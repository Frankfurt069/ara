#!/bin/bash
# run.sh <script.py> [arguments]  Runs one pipeline step in a machine slot.
here=$(cd "$(dirname "$0")" && pwd); exec "$here/../../test/heavy.sh" /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I "$here/$1" "${@:2}"
