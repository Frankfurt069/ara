Finished parts of the Gerbergasse. `parts/x.js` replaces `base/x.js`; format in docs/MAPS.md.

- The plan is in `../layout.js`. `layout.places` tells for every place who used it, what happened there, its light and what it is for in play; every prop has `why` and `place`. Follow them, add small things of the same trade, never move a prop without running the checks.
- `layout.kinds` is the size of an object and its collision. The finished model fits inside; roofs, awnings and crowns above 2.2 m may be wider. `colliders: 'base'` keeps the collision.
- `layout.blocks`: closed houses with `use` (who lives there), `front` (visible sides), `fach` (timber framing), `sign` (trade sign), `gate`. `layout.lines`: washing and pennants, always above 2.2 m so that they never hide anybody.
- Call `materials(ctx)` from `../blockout/materials.js` first: it registers cobble, paving, fieldstone, rooftile, lime*, timber, sandstone, earth, silt, leather, shutter, cloth*, and keeps the number of batches small. Textures: `public/maps/gerbergasse/textures`, 1024 px.
- `../blockout/houses.js` has roofs, windows, shutters, doors, framing and gates, all placed from the layout.
- Checks: `node src/map/check-layout.mjs map=gerbergasse`, `node src/map/test.mjs map=gerbergasse`, `node tools/maps/gerbergasse/walk.mjs [plan.svg]` (times, loops, ways into every room, view over the square, enemy places; draws the plan).
- Weight of the blocks: about 375,000 triangles and 145 draw calls in the fullest view, on a phone 125,000 and 127.
