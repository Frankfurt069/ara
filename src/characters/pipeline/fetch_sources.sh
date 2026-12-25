#!/bin/bash
# Fetches the CC0 MakeHuman assets the pipeline needs. Usage: fetch_sources.sh <target dir>, then set ARA_MH_SRC=<target dir>/raw
set -e; mkdir -p "$1"; cd "$1"
for r in mpfb2 makehuman; do [ -d $r ] || git clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/makehumancommunity/$r $r; git -C $r ls-tree -r --name-only HEAD > $r.files; done
{ grep -E "data/(3dobjs|textures|uv_layers|mesh_metadata|rigs/standard)/|LICENSE" mpfb2.files; grep -E "targets/(macrodetails|head|cheek|chin|nose|neck|eyes|eyebrows|mouth|ears|forehead|torso|hands)/" mpfb2.files | grep -v female; } > want.txt
get() { mkdir -p "raw/$1/$(dirname "$2")"; curl -sfL -m 60 -o "raw/$1/$2" "https://raw.githubusercontent.com/makehumancommunity/$1/HEAD/$2"; }; export -f get
xargs -a want.txt -P 8 -I{} bash -c 'get mpfb2 {}'; for f in high-poly/high-poly.obj high-poly/high-poly.mhclo materials/brown_eye.png; do get makehuman makehuman/data/eyes/$f; done; get makehuman LICENSE.ASSETS.md
