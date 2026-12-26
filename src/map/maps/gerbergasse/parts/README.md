Finished parts of the Gerbergasse. `parts/x.js` replaces `base/x.js`; format in docs/MAPS.md.

- The plan is in `../layout.js`. `layout.places` tells for every place who used it, what happened there, its light and what it is for in play; every prop has `why` and `place`. Follow them, add small things of the same trade, never move a prop without running the checks.
- `layout.kinds` is the size of an object and its collision, which always comes from `base/` (`arch/skeleton.js`). The picture fits inside; roofs, awnings and crowns above 2.2 m may be wider.
- `arch/`: walls, openings, roofs, rooms. `dress/`: everything that stands around. `recipes.js` (streets, square, tools and shared forms), `rooms.js` (inn, workshops, yards, ditch), `van.js`, `posters.js`, `dressing.js` (list THINGS of loose objects, bills, greenery, ivy, litter; nothing there is solid), `models.js` (scanned models from one GLB and one atlas).
- New scanned model: line in `tools/maps/gerbergasse/models.py`, then `models.mjs <work> glb`, `lo` and each `<atlas>.<map>`.
- `dress/seen.json` says which details no eye can reach from a cell. **After every change of walls, props or dressing run `node tools/maps/gerbergasse/see.mjs`** (slow: up to 15 minutes for `phone` and 45 for `pc`, which can be given as a word to run one of them; also prints draws and triangles of every view; `--check` only prints).
- `../blockout/materials.js` registers all materials and cuts details into cells; textures in `public/maps/gerbergasse/textures`.
- Checks: `node src/map/check-layout.mjs map=gerbergasse`, `node src/map/test.mjs map=gerbergasse`, `node tools/maps/gerbergasse/walk.mjs [plan.svg]`.
- `dress/foliage.js`: linden and ivy as cards with painted twigs (`tools/maps/gerbergasse/foliage.py`).
- Light twins: chamfered and thin blocks get a version without chamfers (`userData.lo` in `arch/shapes.js`); `blockout/materials.js` puts them into `=<material>.far` batches, `dress/seen.js` changes whole cells at 8 m.
- Pictures without HUD: `tools/maps/gerbergasse/look.mjs`. Phone: small things in SPARE (`dress/models.js`) are left out, some normal maps are dropped; check with `tools/test/phone.mjs <site> <out> map=gerbergasse` (346 of 350 MB, so nothing large may be added).
