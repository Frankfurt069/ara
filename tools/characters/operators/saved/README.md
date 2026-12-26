# The four operators, saved unfinished (26 Dec 2026)

Not part of the game: nothing in here is loaded or shipped. Leader, scout, assault and heavy are finished as models, with colours for both teams (`_f` own, `_a` enemy). Their way into the game is open.

| Folder | What |
| --- | --- |
| `build/pack` | Models for the game, `op_<name>.glb` and the light `op_<name>_m.glb` for phones |
| `build/webp` | Their textures |
| `build/*.blend`, `build/raw` | The assembled men, before the levels of detail were made |
| `build/near.png`, `far.png` | Pictures |
| `body cloth headgear heads vests` | The parts: `.blend`, textures, scripts and a README each |

Build again from the project folder: `ARA_OPERATORS_SRC=$PWD/tools/characters/operators/saved ARA_OPERATORS_WORK=<empty folder> tools/characters/operators/run.sh atlas.py cloth` (then `gear`, `head`), `run.sh assemble.py`, `lods.mjs`, `pictures.mjs`. `ARA_PY` names a Python with bpy, numpy and Pillow.

Left out because they can be made again: bakes, simulations, test pictures, unused skin states (`heads/paint.py`) and height maps (`body/build.py`). The part scripts expect Microsoft Rocketbox beside the project and have the folders of the first machine written into them.

Still to do: load the men in `src/characters`, menu and loadout, own arms and body in first person, check in the game at every quality level and on the phone, credits.

Shapes and skin come from Microsoft Rocketbox (MIT, `ROCKETBOX-LICENSE.txt`). The rest is our own.
