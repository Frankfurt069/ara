# The common body (Rocketbox men on the ARA rig)
`body.blend`: object `rig` (53 bones, rest pose, same names and rolls as man.glb) and the parts below, each skinned (max 4 bones a vertex, sum 1), one UV set, material = Rocketbox colour + normal map (TGA, linked by absolute path; specular lies next to it). Metres, Z up, the man FACES +Y, HIS RIGHT IS +X, soles on z = 0. glTF export with Y up gives the game's direction (-Z).
`body_hi.blend`: `<part>_hi`, the same parts before reduction (folds as real shape, 6k to 19k triangles), for baking.
`tex/<source>_cavity.png` 2048 grey, .5 = flat: folds, seams, pockets WITHOUT camouflage, flags, names. Multiply it on your own cloth colour or camouflage. `tex/<source>_height.png` 16 bit. Same UVs as the source body map.
Rebuild: `<venv>/bin/python -I build.py` (20 s, overwrites body.blend; do not edit body.blend by hand, append from it).

## Parts (triangles)
| Part | Source, texture | Notes |
|---|---|---|
| head_beard 7.6k | Delivery_Male_01, d01_head | full dark beard, dirty face, knitted cap is part of the mesh. Leader |
| head_goatee 7.6k | Sports_Male_01, s01_head | short beard, short brown hair. For glasses and half mask |
| head_buzz 7.6k | Military_Male_04, m04_head | dark skin tone, shaved, moustache. Every helmet fits |
| head_stubble 7.6k | Police_Male_07, p07_head | stubble, black hair. Scout |
| head_beard_slim, head_goatee_slim, head_stubble_slim | the same | cap or hair pressed to the skull: use these under helmet, cap, hood |
| head_balaclava 5.2k | Police_Male_02, p02_head + p02_body | balaclava with neck, eyes free. Heavy |
| shirt_torso 3.0k | Male_Adult_06, a06_body | jersey with collar, tucked in, ends z 1.075. Sleeve stubs are only a lining |
| sleeves_long 3.4k | Military_Male_05, m05_body | with cuffs, arm pocket |
| sleeves_rolled 2.4k | Military_Male_03, m03_body | to above the elbow |
| forearms_bare 1.2k | Military_Male_03, m03_body | between sleeves_rolled and gloves_full, no gap |
| arms_bare 2.3k + hands_bare 4.4k | Sports_Male_01, s01_body | full arm from the shoulder, seam at 80 % of the forearm |
| gloves_full 3.8k / gloves_short 4.0k | m03_body / p02_body | fabric gloves / hard knuckles, finger tips free |
| trousers_pads 5.6k | Military_Male_03, m03_body | cargo pockets, knee pads and their straps are in shape and normal map |
| trousers_plain 5.0k | Police_Male_02, p02_body | bloused over the boot, belt in the shape; left leg = mirrored right leg, UVs lie on top of each other |
| boots_tan 2.3k / boots_black 2.2k | m03_body / p02_body | laces in the normal map |

Good sets (`SETS` in test.py): long, rolled, heavy, scout. A whole man has 23k to 26k triangles, so 19k are left for gear at lod0 (45k). Delete covered faces (shirt under the carrier) to win more.
UV facts: eyes = u .21-.32, v 0-.13 of each head map (balaclava u .44-.56, v .88-1), both eyes share it: give it low roughness. Collar strip u .44-.56 v .30-.33 (a06) and waistband u .03-.23 v .86-.90 (m03) lie on plain cloth of the same map on purpose. Normal maps are green up (OpenGL), as three.js wants.
MUST GO when painting: flag, rank and unit patches on both sleeves (m05, m03 body maps), pixel camouflage. The Velcro field stays in the normal map and may carry an own mark.

## Measures (m, outer surface of the cloth)
| z | shirt: half width x, y back..front | |
|---|---|---|
| 1.56 | .19, -.071..101 | shoulder line, neck axis y .022 |
| 1.50 | armhole at x .19, -.093..133 | shoulder joint x .211 y .022 z 1.497 |
| 1.45 / 1.40 | .18 (without arm), -.10..151 / -.104..164 | chest, widest to the front |
| 1.30 | .159, -.100..158 | |
| 1.20 | .157, -.082..153 | |
| 1.10 | .155, -.071..144 | waist |
Belt line z 1.09-1.13. trousers_pads there: x .174, y -.082..159. trousers_plain: x .188, y -.103..153. Hips z 1.00: x .209, y -.117..142. Crotch z .865.
Thigh holster (outer side, z .80): x .235, y -.068..128. Knee z .555, x .154: front of the pad y .136. Calf z .40: outer x .256. Boot top z .26-.28, length y -.07..25.
Head (buzz and all _slim): top z 1.852; z 1.80 half width .075, y -.034..155; z 1.77 .077 (hair up to .083), y -.043..162; z 1.74 with ears .092 (beard .10), y -.044..168. Eyes z 1.743, front y .147, x +-.033. Nose tip y .182 z 1.71, mouth z 1.672 y .17, chin z 1.62 y .15. Not slim: top 1.872, back y -.063.
Wrist (hand bone): x .527 y .218 z 1.162; forearm runs forward and down from x .389 y .022 z 1.294.
Leave 3 mm air to soft cloth, a carrier plate 25 to 30 mm thick, straps 3 to 4 mm.

## Bones for gear
carrier front and back: spine_03 .7 + spine_02 .3, no arm or clavicle weight; shoulder straps up to .3 clavicle; cummerbund spine_02 .6 + spine_01 .4; belt and pouches: pelvis; holster and thigh straps: thigh_r / thigh_l; helmet, headset, glasses: head; shemagh and collar: neck_01 .5 + spine_03 .5; arm patch, elbow pad: upperarm_*, lowerarm_*; knee pad: calf .5 + thigh .5; watch, glove cuff: lowerarm.
Soft pieces that touch the body: transfer weights from the part below (Data Transfer, nearest face interpolated).

## Test a part
```
/home/user/ara/tools/test/heavy.sh /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I <here>/test.py out=<dir> parts=rolled add=/path/gear.blend:carrier,helmet
```
-> `<dir>/sheet.png`: front, side, back, rifle pose, with real poses of the game (`poses.json`, 50 of them, and the rifle at its real place).
`views=head,hands,rifle,rifle_side,rifle_back pose=fire@1` single pictures; `poses=stand@1,run@0.45,run@1,crouch@1,reload@0.7,strafe@1,up@1,down@1,dead@2.2 name=x size=1500x480` a row; `clay=1` shape only; `look=source` the untouched Rocketbox pictures; `parts=rolled,-head_beard,head_beard_slim` changes a set; two files: `add=a.blend:x;b.blend:y`.
Skinned objects need vertex groups with bone names. An object without groups hangs on the bone in its custom property `bone` (default spine_03), modelled in place in the rest pose. `multi.sh "args" "args"` makes several pictures in one queue slot.

## Licence
Microsoft Rocketbox, MIT, Copyright (c) 2020 Microsoft: keep the line and the licence text in docs/credits/characters.md. Avatars used: Military_Male_03, _04, _05, Police_Male_02, Police_Male_07, Sports_Male_01, Delivery_Male_01, Male_Adult_06.

Known: the waist of the shirt may show 5 mm above the trousers in strong bends, a belt at z 1.09-1.13 must cover it. The rim of the cap on head_beard_slim is a little rough behind the ears: hide it under cap, helmet or headset. The left hand of the game's rifle hold keeps the thumb stretched (animation, not the body).
Pictures: sheet_poses.png (this body in the poses of the game), shots/.
