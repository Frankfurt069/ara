#!/bin/bash
# run.sh <script.py> [arguments]   one Python or Blender step through the shared queue
here="$(cd "$(dirname "$0")" && pwd)"; f="$1"; shift
"$here/../../test/heavy.sh" "${ARA_PY:-/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python}" -I "$here/$f" "$@" 2>&1 | grep -v -E '^(Info:|Fra:|Saved:|Time:|$)|Deprecat|use_nodes|INFO|Read blend|\| (render|Read|Saved)'; exit "${PIPESTATUS[0]}"
