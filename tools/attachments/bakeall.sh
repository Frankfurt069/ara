#!/bin/bash
# Bakes parts that are no sights, one after the other.   tools/attachments/bakeall.sh daempfer laser ...   Then they are announced by their own index.js.
cd "$(dirname "$0")/../.."; for i in "$@"; do tools/weapons/kit/run.sh tools/attachments/$i/$i.py mesh uv bake paint glb && echo "READY $i $(date +%H:%M)" || echo "FAILED $i"; done
