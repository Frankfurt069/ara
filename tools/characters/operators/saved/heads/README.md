# Heads, skin and cloth for the head
`heads.blend`: rig of `../body/body.blend` (53 bones) and the parts below, skinned, at their place (faces +Y). Append objects by name. Maps: `tex/<stem>_{color,normal,orm}.png`, masters 2048, normal green up; orm = AO, roughness, blue .4 on skin (the mark for pores in src/characters/materials.js), 0 elsewhere, never real metal. Halve them for medium.

| Part | Triangles | Map stem | Use |
|---|---|---|---|
| head_beard, head_beard_slim | 7.0k | beard_* | full beard, knitted cap is part of the mesh. Leader |
| tufts_beard | 1.0k | same | tufts that break the outline of the beard. Alpha test .5, only lod0 |
| head_goatee, _slim, _for_mask | 6.8k / 4.7k | goatee_* | short beard, blue eyes. Assault. _for_mask: skin under the half mask is gone |
| head_stubble, _slim, _for_hood | 6.8k / 4.7k | stubble_* | dark hair, stubble. Scout |
| head_buzz, _for_balaclava | 6.8k / 2.3k | buzz_* | dark skin, shaved. Heavy |
| eyes_<face> | 1.2k | same | both eyes with cornea, wet line of the lower lid |
| lashes_<face> | 264 | same | alpha test .5, only lod0 |
| arms_bare + hands_bare, or forearms_bare with gloves_full | 2.3k + 4.4k, 1.2k | arms_<face> (2048 x 1024; normal and orm are the same for all) | skin tone of each face. Fits into 1024 x 512 of a body atlas |
| balaclava 4.5k, half_mask 2.8k, hood 5.0k, shemagh 4.8k | | balaclava, half_mask, hood, shemagh | cloth, one closed UV square each (u around the head, v down), can go into any atlas |

Face maps in four states: `<face>_clean`, `_weathered` (in the file), `_dirt`, `_sweat`; only the picture changes. Material `skin_<face>` is opaque; `skin_<face>_cards` is the same maps with alpha test: one material with alphaTest .5 for both is fine (alpha is 1 on all skin). Draw both sides.
Slim heads belong under helmet, cap, hood. The garments fit every head except head_beard with its cap; the shemagh also fits the beard. Neck: balaclava and mask end on the shirt collar (z 1.60), hood and shemagh lie on the shoulders up to r .14 round the neck: a carrier strap may cover their edge.
Bottom quarter of each face map: eye (0-512, 1536-2048), lashes, wet line, tufts: constants at the top of cards.py. lod1 and lower: leave out tufts and lashes; the beard is also in the skin map.

## Rebuild (Python of the scratchpad venv, -I)
`geo.py` (tables) -> `paint.py [face] [var=..]` (skin, 1 min a face) -> `build.py [var=weathered]` ; `arms.py` ; `field.py` -> `drape.py [name]` (cloth solver, 1 min; cloth.py is an older try with the solver of Blender, only its helpers are used) -> `garment.py [name]` (light net, exact normal map, weave, dirt; colours in KIND) ; at the end `final.py` puts all into heads.blend.
`job.sh "script args" ...` runs steps in one slot of heavy.sh. `view.py` portraits in the light of the game, `glb.py` + `web/shot.mjs` the same in real three.js, `posetest.sh` on the body in game poses. Pictures: shots/.

## Sources
Faces, hands: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft): Delivery_Male_01, Sports_Male_01, Police_Male_07, Military_Male_04, Military_Male_03 (forearms). Eyes, lashes, tufts, cloth, weave, dirt, sweat: made for ARA, no foreign pictures.
