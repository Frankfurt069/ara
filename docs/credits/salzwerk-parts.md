# Salzwerk: weeds, drums, sacks, things at the walls (26 Dec)
No new files. `src/map/parts/{vegetation,props_industrial}.js` reuse the reduced scans in `public/maps/hallenbad/models` (Poly Haven, CC0, listed in the credits of the Hallenbad):
grass, weed_a, weed_b, nettle, fern_a, branches, Barrel_01, cement_bag, cardboard_box_01, trashbag, wooden_bucket_01, plastic_crate_02, metal_toolbox, wooden_ladder.
Buttresses, window bars, rain pipes (`src/map/parts/walls.js`) and the wear of the floors (`src/core/assets/surface.js`) are own code.

## Shared helpers, models and materials of the Salzwerk

- Poly Haven (https://polyhaven.com), CC0, models, reduced by `tools/maps/salzwerk/models.mjs`: barrel_03, binder_notebook, clipboard, concrete_road_barrier, concrete_road_barrier_02, drawer_cabinet, drill_press_01, fire_alarm, hanging_industrial_lamp, industrial_storage_cart, industrial_wall_lamp, life_jacket, metal_jerrycan_green, metal_stool_02, metal_tool_chest, metal_trash_can, modern_arm_chair_01, mounted_fluorescent_lights, office_notepads, oil_tin, old_military_compressor, old_military_crate, old_tyre, overhead_crane, power_box_01, propane_tank, retro_multimeter, rubber_boots, rusted_spade_01, security_light, stationery_supplies, steel_frame_shelves_01, tool_cart, utility_box_01, utility_box_02, vintage_electric_kettle, vintage_radio_transceiver, wall_clock, water_manhole_cover, wooden_bookshelf_worn, wooden_crate_02, wooden_military_crate, wooden_table_02, worn_metal_rack. The other models are those of the Hallenbad, see `hallenbad.md`.
- Poly Haven, CC0, textures, reworked by `tools/maps/salzwerk/textures.py`: old_linoleum_flooring_01 (lino), herringbone_parquet (parquet), metal_plate (checker).
- Drawn by our own script: wallpaper, ceiling panels. Letters from Liberation Sans Bold (SIL Open Font License), `tools/maps/salzwerk/letters.py`.
- Built by our own code: everything in `src/map/salzwerk/things.js`.

## Kontor (offices)

- `public/maps/salzwerk/kontor/papers.*` (forms, notices, plans, calendar, coast map, labels, rug): drawn by our own script `tools/maps/salzwerk/kontor/papers.py`, all texts, numbers and places made up. Letters from Liberation Sans (SIL Open Font License).
- House and furniture: own code in `src/map/parts/kontor/`. Tiles and worn paint reuse the texture sets of the Hallenbad, scans (chairs, desk lamp, kettle, ladder, armchair ...) the reduced Poly Haven models listed above (CC0). Nothing new was downloaded.

## Outside walls, roofs, conveyor bridge, pipes and lamps

- `src/map/parts/{walls,roofs,foerderbruecke,pipes_cables}.js` and `src/map/parts/steel/` are own code; signs, company names and the roof letters are made up. No new files: brick, stone, concrete and paint reuse texture sets that were already in the game, the few scans (extinguisher, spade, bucket) the reduced Poly Haven models listed above (CC0).

## Boiling hall and pump house

- `src/map/parts/{siedehalle,pumpenhaus}.js` and `src/map/parts/{siedehalle,pumpenhaus}/` are own code (pans, burners, pumps, valves, hoist, conveyor, steelwork); signs and labels are made up. No new files: surfaces reuse texture sets that were already in the project, shelves, tool cart, compressor, crates and small things are the reduced Poly Haven models listed above (CC0).

## Ground, quay, salt heaps and loading street

- Poly Haven (https://polyhaven.com), CC0, textures, reworked by `tools/maps/salzwerk/outdoor.py` and `outdoor.mjs`: concrete_floor_01 (`textures/aggregate`), asphalt_02 (`textures/street`).
- Made by the same scripts of our own: salt crystals (`textures/salt`) and waves (`textures/waves`). `textures/puddles*.webp` are pictures of our own map, taken by `tools/maps/salzwerk/puddles.mjs`.
- Crane, grab, barge, gates, hatches, weighbridge, bollards and heaps: own code in `src/map/parts/{ground,kai,kristallhof,verladestrasse}/`. Names on them (HALLIG 3, KRAN 1) are made up. Tyres, life rings, manhole covers and shovels are the reduced Poly Haven models listed above (CC0).

## Containers, goods and vehicles

- `src/map/parts/{props_cover,props_industrial,props_vehicles}.js` and `src/map/parts/props/` are own code: containers, barriers, sandbags, bricks, crates, sacks, gas rack, cable drums, lorry, fork-lift, goods wagon. Brands, number plates and wagon numbers are made up. Drums are the reduced Poly Haven models listed above (CC0); wood reuses a texture set that was already in the game. No new files, nothing downloaded.

## Sky, light and reflections

- Poly Haven (https://polyhaven.com), CC0: kloofendal_48d_partly_cloudy_puresky. Sun lowered, colours graded and packed by `tools/maps/salzwerk/sky.py` and `sky.mjs`: `public/maps/salzwerk/sky/sky.*`, `public/hdri/salzwerk_light.hdr`.
- `public/maps/salzwerk/light.webp` (baked light, `tools/maps/salzwerk/light.mjs`), `probes.*` (reflections, `probes.mjs`) and `card.webp` are calculated from or pictures of our own map.
