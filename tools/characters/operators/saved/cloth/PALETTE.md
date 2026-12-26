# Colours and surfaces of the four operators
Binding for clothing, carrier, belt and head gear. The table lives in `palette.py` (python) and `palette.json` (anything else); picture: `palette.png`. Change a value THERE, then `python -I palette.py; python -I mkmd.py`.
All hex values are sRGB, clean cloth, mean colour. Folds, dirt and wear come on top (they darken by about 10 %).

## The idea
- **f = own team**: warm, light, green and brown (ranger green, coyote, sand). **a = Salzwacht**: cold and dark (black, dark grey), ochre. At 40 m only two things count: light and warm against dark and cold, and the accent (blue / ochre). So do not paint enemy gear lighter than `4A4B4A`, and own gear not darker than `3E4034` over large areas (small black plastic is fine).
- The accent is the only saturated colour. Clothing has it as a band on both upper arms (in the sleeve texture). Gear: at most one more small spot (helmet band or marker strip).
- One man never wears one single tone: jersey, sleeves, trousers, carrier and pouches differ by at least one step.
- No pure black (`1A` is the darkest) and no pure white. No flags, no letters of real units, no brand names, no skulls. Own signs: thin bars, numbers 1 to 4, colour `patch_mark`.

## How to use it
1. Paint your part however you like, in colour or grey, only light and dark counts (stitches, scratches, weave).
2. Save an 8 bit grey `<set>_id.png`, value = slot number, hard borders, png.
3. `<venv>/bin/python -I tint.py ids=vest_id.png detail=vest_color.png orm=vest_orm.png normal=vest_normal.png out=<dir>` writes `<set>_color_<operator><team>.png` for all eight; `fix=1` also moves the roughness into the range of the slot. Options `ops= teams= dirt=0..1 wear=0..1`. Slot 40 keeps your own colour (skin, eyes). Or `from tint import tint`.
4. Colour maps have no baked light. Occlusion goes into R of the orm (R occlusion, G roughness, B metal). Normal maps: green up. Skin: metal .4 in the orm marks skin for the shader of the game.

## Roughness
Matte cloth never below .80, so that it does not look like plastic. What makes the figure rich is the DIFFERENCE between neighbours: cordura .86, webbing .77, polymer .5, painted metal .5, lens .08.
Worn rims of polymer: lighter and .10 rougher. Greasy spots (grip, chin strap, holster mouth): .10 smoother. Dust: roughness .95. Weave in the normal map: jersey 1 mm rib, ripstop 5 mm grid, cordura 1.2 mm threads, webbing 25 mm wide with cross ribs of 1.5 mm.

| Slot | Name | Roughness | Metal | For |
| --- | --- | --- | --- | --- |
| 0 | none | 0.80..0.90 | 0 | free texels |
| 1 | cordura_main | 0.80..0.92 | 0 | carrier, chest rig, belt: matte nylon 1000D |
| 2 | cordura_second | 0.80..0.92 | 0 | pouches that differ from the carrier, dump pouch, backpack |
| 3 | webbing | 0.70..0.84 | 0 | MOLLE bands, straps, slings: a little smoother and lighter than cordura |
| 4 | elastic | 0.76..0.88 | 0 | shock cord, elastic loops, cummerbund |
| 5 | polymer_black | 0.42..0.62 | 0 | buckles, radio, headset cups, goggle frame; scratches rougher and lighter |
| 6 | polymer_team | 0.45..0.65 | 0 | magazines, holster, hard knuckles, knee pad caps in the team colour |
| 7 | metal_painted | 0.45..0.62 | 0 | NVG shroud, helmet bolts; paint, edges show slot 8 |
| 8 | metal_bare | 0.28..0.45 | 1 | worn edges, snap hooks, magazine lips |
| 9 | rubber | 0.62..0.80 | 0 | soles, cable jackets, PTT, ear cushions |
| 10 | helmet_shell | 0.55..0.72 | 0 | painted shell with fine grain |
| 11 | helmet_cover | 0.84..0.94 | 0 | fabric cover, uses the camouflage |
| 12 | rail | 0.48..0.62 | 0 | helmet rails |
| 13 | lens | 0.05..0.12 | 0 | ballistic glasses, goggles; dust makes it .35 at the rim |
| 14 | foam | 0.88..0.96 | 0 | pads inside helmet and carrier, microphone windscreen |
| 15 | leather | 0.55..0.75 | 0 | glove palm, boot |
| 16 | knit | 0.88..0.97 | 0 | balaclava, cap, half mask |
| 17 | scarf | 0.88..0.96 | 0 | shemagh ground |
| 18 | scarf_mark | 0.88..0.96 | 0 | shemagh pattern |
| 19 | accent | 0.72..0.86 | 0 | THE team colour: arm band, helmet band, marker strip. The only saturated colour |
| 20 | tourniquet | 0.70..0.82 | 0 | tourniquet band and windlass, black or orange-brown |
| 21 | chemlight | 0.25..0.40 | 0 | chem light tube |
| 22 | velcro | 0.92..0.98 | 0 | loop fields |
| 23 | patch_mark | 0.80..0.90 | 0 | own signs: thin bars and numbers, never flags or logos |
| 24 | cap | 0.84..0.94 | 0 | cap fabric |
| 25 | hood | 0.86..0.95 | 0 | hood of the scout |
| 30 | jersey | 0.82..0.93 | 0 | shirt torso |
| 31 | camo | 0.82..0.93 | 0 | sleeves, trousers, helmet cover: pattern, see CAMO |
| 32 | trousers | 0.82..0.93 | 0 | plain combat trousers |
| 33 | pad_shell | 0.46..0.66 | 0 | knee pad caps |
| 34 | boot | 0.60..0.82 | 0 | boot leather and suede |
| 35 | glove | 0.72..0.88 | 0 | glove cloth |
| 40 | keep | - | 0 | left as it is painted (skin, eyes, teeth) |

## Colours
| Slot | f1 leader | f2 assault | f3 heavy | f4 scout | a1 leader | a2 assault | a3 heavy | a4 scout |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cordura_main | 7A684B | 555A44 | 665A43 | 4F543F | 2B2D2F | 262829 | 393C3F | 303234 |
| cordura_second | 565B45 | 6E6048 | 4C503E | 7A684B | 3B3D3F | 303234 | 292B2D | 4A4234 |
| webbing | 77684C | 606550 | 77684C | 5C614B | 35383A | 35383A | 44474A | 35383A |
| elastic | 3F4136 | 3F4136 | 3F4136 | 3F4136 | 242628 | 242628 | 242628 | 242628 |
| polymer_black | 26282A | 26282A | 26282A | 26282A | 1F2123 | 1F2123 | 1F2123 | 1F2123 |
| polymer_team | 6E6048 | 4B4E3E | 6E6048 | 6E6048 | 34373A | 34373A | 34373A | 34373A |
| metal_painted | 34363A | 34363A | 34363A | 34363A | 2C2E31 | 2C2E31 | 2C2E31 | 2C2E31 |
| metal_bare | 8E8C86 | 8E8C86 | 8E8C86 | 8E8C86 | 85847F | 85847F | 85847F | 85847F |
| rubber | 242527 | 242527 | 242527 | 242527 | 202123 | 202123 | 202123 | 202123 |
| helmet_shell | 6A6750 | 565A46 | 5D5A44 | 6A6750 | 3A3D40 | 303336 | 2B2D30 | 3A3D40 |
| helmet_cover | 6F6B52 | 6F6B52 | 6F6B52 | 6F6B52 | 3C3F41 | 3C3F41 | 3C3F41 | 3C3F41 |
| rail | 2B2D2E | 2B2D2E | 2B2D2E | 2B2D2E | 242628 | 242628 | 242628 | 242628 |
| lens | 3A3428 | 3A3428 | 3A3428 | 3A3428 | 2A2622 | 2A2622 | 2A2622 | 2A2622 |
| foam | 202123 | 202123 | 202123 | 202123 | 1C1D1F | 1C1D1F | 1C1D1F | 1C1D1F |
| leather | 6E573C | 6E573C | 6E573C | 6E573C | 332E29 | 332E29 | 332E29 | 332E29 |
| knit | 4A4B3E | 4A4B3E | 2E302B | 4A4B3E | 26282A | 26282A | 26282A | 26282A |
| scarf | A08F6C | A08F6C | A08F6C | 6C7058 | 8C6D3A | 84683A | 84683A | 84683A |
| scarf_mark | 4B4F40 | 4B4F40 | 4B4F40 | 4B4F40 | 2A2A29 | 2A2A29 | 2A2A29 | 2A2A29 |
| accent | 2F5788 | 2F5788 | 2F5788 | 2F5788 | 9C7128 | 9C7128 | 9C7128 | 9C7128 |
| tourniquet | 1F2022 | 1F2022 | 1F2022 | 1F2022 | 1D1E20 | 1D1E20 | 1D1E20 | 1D1E20 |
| chemlight | 7FA6B8 | 7FA6B8 | 7FA6B8 | 7FA6B8 | B08A3C | B08A3C | B08A3C | B08A3C |
| velcro | 4E503F | 4E503F | 4E503F | 4E503F | 2A2C2E | 2A2C2E | 2A2C2E | 2A2C2E |
| patch_mark | B7AE95 | B7AE95 | B7AE95 | B7AE95 | 8F887A | 8F887A | 8F887A | 8F887A |
| cap | 6F6248 | 6F6248 | 6F6248 | 5A5D48 | 303234 | 303234 | 303234 | 4C4334 |
| hood | 565A44 | 565A44 | 565A44 | 565A44 | 34373A | 34373A | 34373A | 3A3936 |
| jersey | 5C6049 | 7F7256 | 50543F | 8C7F62 | 26282B | 3A3D40 | 232527 | 4A4338 |
| trousers | 85775A | 6B6A50 | 585C46 | 7A7055 | 46484A | 3E4143 | 2B2D30 | 4A4B4A |
| pad_shell | 4A4536 | 4A4536 | 45443A | 4A4536 | 26282A | 26282A | 26282A | 26282A |
| boot | 7C6446 | 6A583F | 3A332A | 7C6446 | 2A2826 | 2A2826 | 1F1F1F | 2A2826 |
| glove | 5B543F | 3E4034 | 34352E | 5B543F | 2B2D2F | 2B2D2F | 2B2D2F | 2B2D2F |
| camo ground | 8D8061 | 74725A | 5E624B | 93866A | 4A4D4F | 3F4244 | 303335 | 4B4C4B |
| camo fields | 6A6849 | 575C44 | 4A4E3B | 74705A | 36393B | 2C2F31 | 25272A | 35373A |
| camo branches | 4C4F39 | 7E6C4D | 6A5E45 | 5B5D46 | 5D5A52 | 565450 | 40423F | 5C4C36 |
| camo cracks | 2F3127 | 2C2F26 | 2A2C25 | 3A392E | 1E2022 | 1A1C1E | 17191B | 1F2021 |
| camo chips | A89A78 | 978B6D | 7C765B | B0A383 | 6E6A5E | 666356 | 50504A | 6B6357 |
| sleeves / trousers | camo / trousers | camo / camo | trousers / trousers | jersey / camo | camo / trousers | camo / camo | trousers / trousers | jersey / camo |

Dust f `9C8C6E`, a `7E786C`; mud `3E342A`; wet or greasy cloth = colour x 0.62, roughness -.12.
