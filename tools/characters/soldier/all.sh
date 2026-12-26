#!/bin/bash
# all.sh   man, then kits: mesh, bake, paint, levels of detail, then install.sh copies models and textures together into public/models/characters. About 8 minutes.
cd "$(dirname "$0")"; H=../../test/heavy.sh
./run.sh base.py && ./run.sh bake.py base 4096 && ./run.sh kit.py && ./run.sh bake.py kit 4096 && (./run.sh paint_base.py a f & ./run.sh paint_kit.py a f & wait) && ./run.sh export.py man && ./run.sh export.py kits && $H node pack.mjs man kit_posten kit_stoss kit_brecher kit_schwer kit_schuetze kit_fuehrer && ./install.sh && echo ALL DONE
