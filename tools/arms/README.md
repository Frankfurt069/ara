# Arms of the player

`public/models/arms/arms.glb` (191 000 triangles, both arms, skinned) and `arms.lo.glb` (11 000, phones and "low") with the texture sets `glove` and `sleeve` (4K, 2K, 1K). Everything is built from scripts; the only downloaded parts are the CC0 body of MakeHuman and two CC0 leather scans.

| Step | Command | Result |
| --- | --- | --- |
| hand | `python -I hand.py` | right hand, joints and weights of the MakeHuman body as numbers |
| shapes | `python -I mesh.py [clay]` | glove, knuckle guard, velcro strap, watch in a half-closed hand; `clay` also draws a picture |
| sleeve | `python -I sleeve.py` | cloth simulation of both sleeves, cuff tabs, their texture layout |
| layout | `./run.sh uv.py glove` | Blender: unwraps the glove |
| paint | `./run.sh paint.py glove 4096 0`, then `1`, then `join`; the same for `sleeve` | color, normal, orm, one hand per run (about two minutes). `paint.py glove 1024` writes a draft of both to the work folder |
| look | `python -I look.py glove 1024 out.png [side]` | quick textured picture without a browser |
| export | `python -I glb.py` | both GLB files. Needs a paint step (it adds the tangents) after every change of shape |

`python` is the Blender Python of the scratch folder (see `run.sh`). Millimetres and `+Y` along the fingers, `+Z` out of the back of the hand in the scripts; the GLB uses metres, `-Z` along the fingers, `+Y` out of the back.

Bones: `upperarm`, `lowerarm`, `lowerarm_twist_01`, `hand`, `thumb|index|middle|ring|pinky_01..03`, each with `_r` or `_l`. The bind pose is a half-closed hand, so a grip bends the skin little. Vertex positions must stay plain floats (`pack.mjs`): the weapon look measures them in the shader.

After a new `arms.glb` with another shape of the hands: `node tools/arms/grips.mjs` (stored grips), and `tools/mobile/build.mjs models/arms` for the phone copies.

In the game: `src/weapons/arms.js` loads, `src/weapons/hands` moves the bones.
