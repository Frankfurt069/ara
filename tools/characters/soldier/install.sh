#!/bin/bash
# install.sh   copies finished models and textures in one go, so that the game never sees a mesh with the pictures of another one
W="${ARA_SOLDIER_WORK:-/tmp/claude-0/s/922367658858/scratchpad/work/finish/soldier/build}"; P="$(cd "$(dirname "$0")/../../.." && pwd)/public/models/characters"
cp "$W"/pack/*.glb "$P"/ && cp -r "$W"/tex/2k "$P"/textures/ && rm -f "$P"/../../textures-gpu/models/characters/textures/2k/{base,kit}_?/*.ktx2 && echo installed, now run tools/compress/build.mjs and tools/mobile/build.mjs
