#!/bin/bash
# Bakes sights and announces them when all files are there.   tools/attachments/announce.sh punkt ring ...   (after `mesh` of the script)
cd "$(dirname "$0")/../.."; for i in "$@"; do tools/weapons/kit/run.sh tools/attachments/$i/$i.py mesh uv bake paint glb && node tools/attachments/announce.mjs $i || echo "$i failed"; done
