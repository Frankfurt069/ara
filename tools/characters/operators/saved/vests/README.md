# Vests, belts and pack for the four operators
`vests.blend` holds the ARA rig (as in body.blend) and, skinned to it, one object per man and layer. One material per man, all share ONE UV layout, one normal and one occlusion/roughness/metal picture; only the colour picture differs.

| Man | Objects (triangles) | Trousers it is fitted to | What |
|---|---|---|---|
| leader | vest_leader 4437, belt_leader 2057 | trousers_pads | carrier with MOLLE rows, 3 open rifle magazine pouches, admin pouch with torch and pen, radio left, talk switch with cables, light stick, utility pouches; belt with holster on the thigh, pistol magazines, tourniquet, dump pouch, medical pouch |
| assault | vest_assault 4351, belt_assault 2273 | trousers_plain | carrier with loop field, name mark and tourniquet, smoke canisters left, radio with aerial and medical pouch behind |
| heavy | vest_heavy 5573, belt_heavy 2326 | trousers_pads | larger carrier, closed double pouches front and back, side plates, neck, throat, shoulder and groin armour (groin flap belongs to belt_heavy) |
| scout | vest_scout 3070, pack_scout 1535, belt_scout 1538 | trousers_plain | chest rig with 4 magazines on an H harness, small pack with pocket, radio with long aerial, light belt |

`<name>_lod1`, `<name>_lod2`: reduced versions (vest 2100/560, belt 900/260, pack 700/200 triangles), hidden in the file. LODs share the material.
## Pictures (`tex/`, 2048)
`vests_normal.png` (green up, OpenGL), `vests_orm.png` (R occlusion, G roughness, B metal: three.js order), `vests_color_<look>.png` sRGB: friend_1 ranger green with coyote (leader, scout), friend_2 coyote with ranger green (assault, heavy), foe_1 dark grey with dark khaki (leader, scout), foe_2 black with ochre (assault, heavy). Blue marks = own team with the ARA sign, ochre marks = Salzwacht with its salt crystal. Every look fits every man, so two pictures a team are enough.
`vests_id.png`: R = material number * 16 (order in gk.py MATS), G = part number * 7 (order in parts.py), B = wear mask. For repainting; do not ship it.
0.6 to 0.9 mm of equipment per pixel. The empty rim of the atlas is filled, so mipmaps do not bleed.
## Vertex colour `AO`
Contact shadow of pouches on the carrier, gear on the body (linear, .3 to 1). Export it as COLOR_0 and set vertexColors in three.js: it multiplies the colour. Without it the gear looks pasted on.
## Weights
Carrier, pouches: spine_03 .7, spine_02 .3, rigid per pouch. Cummerbund blends to spine_02/01. Shoulder straps up to .28 clavicle. Belt, leg straps, groin flap: taken from the trousers below. Holster: thigh_r .82, pelvis .18. Shoulder armour: upperarm .72, clavicle .28.
`cover.json`: numbers of the shirt_torso faces that no pose shows (small, may be deleted).
## Rebuild
`./all.sh` (parts, bake through the queue, paint, dress; about 6 minutes), `./all.sh nobake` after changes in paint.py or sets.py only. New colours: LOOKS in paint.py. Other equipment or places: sets.py. Parts: parts.py.
Quick look without the queue: `<venv>/bin/python -I show.py out=x.png sets=heavy poses=rest,run@0.45 yaw=25,-60 look=foe_2 lod=1`.
## Sources
All shapes, cloth folds and pictures are own work (procedural), no scans, no foreign models or logos.
Pictures: sheet_vests.png (Cycles, before the rear panels were added), shots/. `check.py` prints triangles, weights and missing pictures. All faces look outwards, front-side rendering is enough.
