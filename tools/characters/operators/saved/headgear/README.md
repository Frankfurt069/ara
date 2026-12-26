# Head gear and small devices (own work, no foreign models or pictures)
`headgear.blend`: finished low parts, in place on the body (`../body/body.blend`, rest pose, metres, Z up, man faces +Y, his right = +X), triangulated, one UV set, vertex groups with bone names, own split normals (KEEP them: the normal map is baked against them; join and glTF export keep them). Materials `hg_own` (sand, green, coyote, blue) and `hg_enemy` (grey, black, ochre): change slot 0 of the object.
All parts share ONE atlas. `layout.json`: rectangle x, y, w, h of each part in it (v up), so a part's square can be copied into a figure's own gear atlas. Mirrored halves share their texels.

## Parts (triangles)
| Object | | Goes with |
|---|---|---|
| helmet_cut 1012 | high-cut shell, painted, chips, hook fields, rubber rim | head |
| helmet_cover 1012 | cloth cover with camouflage, seams, loops | replaces helmet_cut |
| helmet_rails 440 | side rails | cut/cover |
| helmet_shroud 400 | night vision mount plate, elastic cords | cut/cover |
| helmet_pads 280 | inside pads | cut/cover |
| helmet_strap 664 | chin strap, buckles, chin cup, nape pad | all helmets |
| counterweight 156 | battery pouch, cable over the shell | cut/cover |
| strobe 100 | light with accent band | cut/cover |
| helmet_full 1100 | full helmet with cover and band | heavy |
| goggles 560 | goggles pushed up, strap, joints | helmet_full |
| nvg 1320 | two tubes folded up, arm | helmet_shroud |
| headset 628 | two ear cups | headset_arm or headset_band |
| headset_arm 316 | arms from the rails | helmet_rails |
| headset_band 336 | head band and wire forks | cap, bare head |
| headset_boom 286 | microphone, his left | headset |
| headset_cable 120 | cup to push-to-talk (head, neck, spine_03) | ptt |
| cap 896 | cap, brim, hook field | headset_band |
| glasses 328 | frame | any head |
| glasses_lens 96 | lens | glasses |
| radio 240 | case, knobs, antenna | radio_pouch |
| radio_pouch 116 | open pouch, webbing | radio |
| ptt 440 | push-to-talk, curly cord to the radio | radio |
| glove_guard 1344 | hard knuckles, finger plates, cuff strap (both hands) | gloves_full |
| watch 352 | left wrist | arms |
## Textures (tex/, 4096; `_2k` = 2048)
hg_normal (green up, OpenGL), hg_own_color / hg_own_orm, hg_enemy_color / hg_enemy_orm (ORM: r occlusion, g roughness, b metal), hg_ao, hg_wear (edges), hg_id (material number x 16, order in kit.py MATS) for other colours. Colours, camouflage, dust: `STYLE` at the end of paint.py, then `python -I paint.py size=4096` and `python -I final.py` (5 min, no rendering, needs 4 GB of memory; size=2048 needs a quarter and a bake at that size).

## Sets
- Leader: cap, headset, headset_band, headset_boom, headset_cable, ptt, radio, radio_pouch, glove_guard, watch
- Assault: helmet_cut (or helmet_cover), helmet_rails, helmet_shroud, helmet_pads, helmet_strap, counterweight, strobe, nvg, headset, headset_arm, headset_boom, headset_cable, glasses, glasses_lens
- Heavy: helmet_full, helmet_strap, goggles
- Scout: cap or bare head, headset, headset_band ... radio, radio_pouch

## Notes
- Heads: the `_slim` heads, head_buzz or head_balaclava. head_beard_slim shows its knitted cap below the ball cap at the neck: paint that strip as hair.
- helmet_cover REPLACES helmet_cut (cloth cover, own edge); all add-ons fit both.
- glasses_lens is dark and opaque in the atlas; for clear glasses give it a transparent material (opacity .3, roughness .05).
- radio stands on the left of the back (centre x -.105 y -.150 z 1.345), ptt on the left chest (x -.085 y .208 z 1.418), both for a carrier about 30 mm thick. If they move, move the ends of headset_cable and the curly cord too: RO, PO in parts2.py.
- glove_guard sits on `gloves_full`, watch on the bare left arm just above the glove.
- Hidden in lod1/lod2: helmet_pads, headset_cable, ptt cord, glove_guard fingers, watch. Decimate keeps UVs.

## Rebuild
parts.py + parts2.py (shapes, one function each, q=1 high, q=0 low), kit.py (tools), heads.py + hands_npz.py (measures of the body), `allbake.sh 4096`: lo.py (UV, atlas) -> bake.py (queue) -> paint.py -> final.py. show.py: pictures (`q=1` high, `fin=1` finished). chk.py: triangles.
