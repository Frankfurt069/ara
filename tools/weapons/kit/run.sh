#!/bin/bash
# run.sh <weapon script> [steps...]   Runs each step alone through tools/test/heavy.sh, so that no slot is held for long. Default: mesh uv bake paint glb look
here="$(cd "$(dirname "$0")" && pwd)"; f="$1"; shift; steps=(); opts=(); while [ $# -gt 0 ]; do case "$1" in --*) opts+=("$1" "$2"); shift 2;; *) steps+=("$1"); shift;; esac; done
[ ${#steps[@]} -eq 0 ] && steps=(mesh uv bake paint glb look)
for s in "${steps[@]}"; do "$here/../../test/heavy.sh" timeout 280 /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I "$f" "$s" "${opts[@]}" 2>&1 | grep -v -E '^(Info:|Fra:|Saved:|Time:|$)'; r=${PIPESTATUS[0]}; [ "$r" -ne 0 ] && { echo "step $s failed ($r)"; exit "$r"; }; done
exit 0
