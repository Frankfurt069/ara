var e=`# Characters: sources and licences
| What | Source | Licence |
|---|---|---|
| Base mesh hm08, shape targets, game-engine rig and weights, face masks | https://github.com/makehumancommunity/mpfb2 (src/mpfb/data) | CC0 1.0 (LICENSE.ASSETS.md) |
| Eye mesh "high-poly", eye texture (recoloured) | https://github.com/makehumancommunity/makehuman (makehuman/data/eyes) | CC0 1.0 (LICENSE.ASSETS.md) |
| Uniform, boots, vest, helmet, stand-in rifle, all other textures, poses, code | made for ARA (src/characters) | own work |

Uniform and boots start from the CC0 helper surface of the base mesh. No code of MakeHuman or MPFB (AGPL/GPL) is used, only the data files.
The makehuman-assets repository (skins, clothes) was not reachable from the build session and is not used.

## New soldiers (26 Dec, tools/characters/soldier)
Body shape, skeleton, weights and helper surface for the cloth: MakeHuman / MPFB data as above (CC0 1.0). Skin round the eyes and eye picture: painted for ARA from the same CC0 sources (tools/characters/body).
Cloth simulation, pockets, boots, gloves, balaclava, vest, pouches, armour, helmet, headset, cap, hat, scarf, respirator, camouflage and all textures: own work, no scans or foreign models.

## Operators (26 Dec, common body)
Heads, hands, shirt, trousers and boots start from the Microsoft Rocketbox avatars, https://github.com/microsoft/Microsoft-Rocketbox, MIT License, Copyright (c) 2020 Microsoft (Military_Male_03, _04, _05, Police_Male_02, _07, Sports_Male_01, Delivery_Male_01, Male_Adult_06). Reshaped to the ARA skeleton; flags, badges, names and camouflage are not used.
Vests, belts, pouches, armour, radio, holster with pistol and pack of the operators (operators/vests): own work, procedural shapes and pictures, no scans, foreign models or logos.

Heads of the operators: skin photographs of the Rocketbox men above, cleaned of light and painted over for ARA. Eyes, lashes, beard tufts, balaclava, half mask, hood, shemagh, dirt and sweat: own work, no foreign pictures.
`;export{e as default};