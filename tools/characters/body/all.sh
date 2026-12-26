#!/bin/bash
# all.sh <work dir> <size> <ids...>   shape, paint, export and pictures; writes to <work dir>/out, tex, look
here="$(cd "$(dirname "$0")" && pwd)"; W="$1"; S="$2"; shift 2; PY=/tmp/claude-0/s/922367658858/scratchpad/venv/bin/python
for i in "$@"; do [ -n "$SKIP_SHAPE" ] || "$here/run.sh" shape.py $i "$W/shape"; [ -n "$SKIP_PAINT" ] || "$here/../../test/heavy.sh" $PY -I "$here/paint.py" $i "$W/shape" $S "$W/tex"; "$here/run.sh" export.py $i "$W/shape" "$W/out" --look "$W/look" "$W/tex"; done
