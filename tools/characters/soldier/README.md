# The soldier build
`./all.sh` rebuilds everything (about 8 minutes on a free machine; every step goes through tools/test/heavy.sh). Work files: $ARA_SOLDIER_WORK (default in the session scratchpad).

| Step | Does |
|---|---|
| `cloth.py trousers\|jacket [frames]` | cloth simulation (env LEV=3 BEND=.05 for the final cloth) -> trousers.npz, jacket.npz |
| `boot.py` | dense boot from the solids in ../boots/last.py plus tongue, cap, laces -> boot.npz (plain python) |
| `base.py` | the man: folds, pockets and seams (`design.py`), cuffs, gloves, balaclava, eyes; light mesh, weights, UVs -> base.blend |
| `kit.py` | equipment of the six kinds (table KINDS) from ../gear/gear.py a, ../gear/extra.py and ../headgear/build.py a -> kit.blend, pieces.json |
| `bake.py base\|kit 4096` | normals and occlusion from the dense meshes, texel data -> *_bake.npz |
| `paint_base.py a f`, `paint_kit.py a f` | colour, normal, orm in public/models/characters/textures/2k/{base,kit}_a; `_f` = friend, colour only |
| `export.py man\|kits`, `pack.mjs <names>` | three levels of detail, skinned GLB, meshopt -> public/models/characters/{man,kit_*}.glb |

After painting: `node tools/compress/build.mjs base_ kit_` (KTX2) and `node tools/mobile/build.mjs models/characters`.
The inputs of kit.py must exist: `../gear/run.sh gear.py a mesh`, `../gear/run.sh extra.py mesh`, `../headgear/run.sh build.py a mesh`.
Skin: metalness .4 in the orm picture marks it; src/characters/materials.js turns that into pores and no metal. Light kit meshes keep hard edges (`hard` in lib.py, the same rule for bake.py and export.py: change it and both must run again). `Atlas.mend` in pt.py repairs torn normals. Covered faces are left out of the meshes, so both materials draw two sides.
