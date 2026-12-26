# Hallenbad: sources

| What | Source | Licence |
| --- | --- | --- |
| `public/maps/hallenbad/models/*.glb` | Poly Haven: cement_bag, hand_truck, plastic_monobloc_chair_01, metal_office_desk, plastic_crate_02, lifebuoy, trashbag, cardboard_box_01, metal_toolbox, industrial_pastic_container, plastic_broom, medical_box, korean_fire_extinguisher_01, television_02, wheelchair_01, SchoolChair_01, wooden_ladder, bleach_bottle, wooden_bucket_01, desk_lamp_arm_01, bench_vice_01, Barrel_01, portable_welding_cart, fern_02, grass_medium_01, weed_plant_02, nettle_plant, dry_branches_medium_01. Reduced with `tools/maps/hallenbad/models.mjs` | CC0 1.0 |
| `textures/{board,sack,rubble,leaves,plywood,leather}` | Poly Haven: rough_wood, hessian_230, rubble, dry_decay_leaves, plywood, fabric_leather_01 | CC0 1.0 |
| `textures/{tile,mosaic,screed,paint,flake,form,floor}` | made with `tools/maps/hallenbad/textures.py`: tiles calculated; plaster, concrete and glaze use the Poly Haven scans concrete_floor_damaged_01, concrete_wall_008, cracked_concrete_wall, plastered_wall_04, scuffed_cement | own work, CC0 1.0 |
| `signs.webp`, `signs.2k.ktx2` | own words and layout (also the prints on cartons, big bags, foil and the plates of the plant), `tools/maps/hallenbad/signs.py`, `signs.mjs`, font Inter Display | own work, font SIL OFL 1.1 |
| print on `models/cement_bag.glb` | own words over the Poly Haven picture, `tools/maps/hallenbad/bag.py`, `bag.mjs` | CC0 1.0, font Inter SIL OFL 1.1 |
| `probe.webp` | picture of our own hall, `tools/maps/hallenbad/probe.mjs` | own work |
| `light.bin` | own calculation, `tools/maps/hallenbad/light.mjs` | own work |

Floor plan, architecture, furniture, machines and scaffold are own geometry in code (`src/map/maps/hallenbad`).
