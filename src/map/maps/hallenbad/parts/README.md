One file per part: `export async function build(ctx, layout)`. See docs/MAPS.md. Collision always comes from `base/` (`colliders: 'base'`), the parts are pictures only.

- `../shapes.js` bench(ctx): builder with cheap bevelled boxes, pipes, lathes with a matrix; one mesh per material for the whole map. `../models.js` instanced scans. `../signs.js` lettering.
- `../surface/materials.js` all materials (`hb...`, `tile...`), `shader.js` tiles and paint that wear by place, `glass.js`.
- `lighting.js` reads `public/maps/hallenbad/light.bin`. After a change of walls, windows, lamps or sun run `tools/test/heavy.sh node tools/maps/hallenbad/light.mjs` again (about 90 s).
- Quick pictures without the game: `tools/test/heavy.sh node tools/maps/hallenbad/render.mjs <outDir> --views hall,basin|all`.
- `../surface/mirror.js` reflections of the hall in every glossy material, from `public/maps/hallenbad/probe.webp`. After larger changes of light or walls: `tools/test/heavy.sh node tools/maps/hallenbad/probe.mjs <tmpDir>`. Phones do without.
- `../surface/sheet.js` foil, cardboard, bubble foil, worn paint, dry leaves, water. `shafts.js` sun beams. Water in the deep end: picture in `ground.js`, sound and splashes in `../base/ground.js`.
- Pictures in the running game: `tools/test/heavy.sh node tools/maps/hallenbad/game.mjs <outDir> --views hall,basin [--phone]`.
