var e=`# Credits: harbour town of the wide landscape (\`src/map/vista/town.js\`)

Models: own work. Houses, church, chapels, fort, lighthouses, boats, trees, parasols and lamps are built in code by \`tools/vista/town/kit.mjs\`, streets, quay and moles by \`tools/vista/town/layout.py\`. The town, its plan and its buildings are invented and copy no real place.
No free building models were used: the CC0 kits on disk (Kenney, Quaternius) are flat-shaded and do not fit the photoreal look, Poly Haven has no houses of this kind.

Textures: \`public/vista/town/color.ktx2\` and \`aux.ktx2\`, 24 layers made by \`tools/vista/town/atlas.py\`. Surfaces come from these Poly Haven scans, https://polyhaven.com, licence CC0 1.0:

| Scan | Used for |
| --- | --- |
| grey_plaster_03 | plaster, painted metal |
| damaged_plaster | worn plaster |
| old_stone_wall | rubble bases, retaining walls, moles, fort |
| white_sandstone_bricks | dressed stone |
| clay_roof_tiles_02, clay_roof_tiles_03 | tiled roofs |
| cobblestone_floor_08 | streets and quay |
| wood_shutter | boards |
| white_plaster_rough_01 | earth in the yards |

Windows, shutters, doors, shop fronts, rails, washing, antennas and leaves are drawn as height fields by the same script (own work).

Tools: ktx2-encoder with the Basis Universal encoder (Apache 2.0 / MIT) for the texture arrays, three-mesh-bvh (MIT) for the occlusion bake.
`;export{e as default};