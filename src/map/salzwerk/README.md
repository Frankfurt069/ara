# Helpers for the parts of the Salzwerk

A part is `src/map/parts/<name>.js`. Nothing in this folder collides: without `colliders` the bodies of `base/<name>.js` stay.

```js
import { bench, writing, cut, pane } from '../salzwerk/shapes.js';
import { models } from '../salzwerk/models.js';
import * as things from '../salzwerk/things.js';
export async function build(ctx, L) {
  const b = bench(ctx, 'kontor'), m = models(ctx), t = writing(ctx);        // the second word seeds b.random(a, b)
  const f = b.at(x, y, z, turn);                                            // the same helpers in the frame of a thing
  f.box('swGrey', 0, 0, 0, 0.8, 0.75, 0.4, { bevel: 0.004 }); m.put('kettle', m.at(0, 0.75, 0), { parent: f.matrix });
  t.put('PUMPE 2', x, y, z, 'south', { height: 0.12, color: 0xe8e2d0 });
  return b.done({ objects: [...await m.objects(), t.mesh('kontor')] });     // own bodies: b.colliderBox(...), then b.done({ colliders: b.colliders, ... })
}
```

`b.plain` is true on phones: leave small things out there. The y of a box is its lower side. Two faces that look the same way need 4 mm between them, or `tools/maps/coplanar.mjs` complains; paper on something: `swLabel`.

| Shapes | Example |
| --- | --- |
| box, cyl, lathe, pipe with bends | `b.pipe('swTeal', [[0, 1, 0], [2, 1, 0], [2, 3, 0]], 0.05)`; lathe profiles run from bottom to top |
| span, along, quad | `b.span('swPlaster', x0, x1, y0, y1, z0, z1)` |
| board: grain along the piece, own tone | `b.board('swCrate', x, y, z, 1.2, 0.1, 0.02)`, only with the wood materials |
| bolt, hinge, flange | `b.bolt('swSteel', [x, y, z], [0, 0, 1])`, `b.hinge('swSteel', [x, y, z])`, `b.flange('swTeal', [x, y, z], [1, 0, 0], 0.08)` |
| cable | `b.cable('swRubber', p, q, 0.012, { sag: 0.2 })` |
| sheet, corrugated | `b.sheet('paintTeal', x, y, z, 6, 2.4, { rotY })`; roof: `{ pitch: 0.076, deep: 0.018, round: true }` |
| grating | `b.grating('galvanised', x, yTop, z, w, d)`; about 700 triangles per m2 |
| wall pieces around openings, broken panes | `cut(wall, s0, s1, y0, y1, (a, b, lo, hi) => ...)`, `pane(...)` as in `../maps/hallenbad/parts/windows.js` |

**Things** (`things.radiator(b.at(x, y, z, turn), 12)`): radiator, gauge, wheel, valve, filingCabinet `{ open: [drawer, metres] }`, telephone, swivelChair, crate `(b, w, h, d, { open })`, pallet, cableDrum, bollard, ropeCoil, bookRow, fileRow, wallSwitch `{ socket, up }`, tubeLight `{ on }`, doorHandle.

**Models** (metres x, y, z; scans of Poly Haven, CC0; details in `models.json`). `m.put('desk', m.at(x, y, z, turn), { tint: 0xc0d0c0 })`

- floor (y = floor, middle): armchair 0.82 x 1.02 x 0.99, drawer_cabinet 1.13 x 1.54 x 0.49, steel_shelf 1.10 x 2.14 x 0.50, metal_rack 0.92 x 1.90 x 0.60, bookshelf 1.37 x 2.06 x 0.58, binder 0.17 x 0.02 x 0.20, clipboard 0.23 x 0.04 x 0.33, pens 0.30 x 0.16 x 0.08, papers 1.10 x 0.02 x 0.66, kettle 0.32 x 0.30 x 0.25, radio 0.55 x 0.33 x 0.41, stool 0.45 x 0.46 x 0.47, table 1.13 x 0.80 x 0.71, cabinet_electric 0.52 x 1.12 x 0.43, cabinet_electric_wide 0.92 x 1.12 x 0.43, multimeter 0.21 x 0.28 x 0.20, compressor 0.60 x 1.18 x 1.67, tool_cart 1.26 x 0.96 x 0.75, tool_chest 0.69 x 0.65 x 0.41, cart 1.57 x 1.38 x 1.07, drill_press 0.34 x 0.90 x 0.56, crate_long 0.53 x 0.46 x 1.16, crate_army 0.81 x 0.30 x 0.54, crate_flat 1.24 x 0.46 x 0.52, barrel_plastic 0.63 x 0.93 x 0.64, tyre 0.60 x 0.60 x 0.17, jerrycan 0.36 x 0.50 x 0.17, gas_bottle 0.33 x 0.55 x 0.33, oil_tin 0.11 x 0.20 x 0.15, trash_can 0.77 x 0.91 x 0.55, barrier 1.56 x 1.11 x 0.44, barrier_low 1.54 x 0.83 x 0.64, crane 12.22 x 5.09 x 2.11, manhole 0.69 x 0.07 x 0.69, spade 0.17 x 1.10 x 0.04, life_jacket 0.69 x 0.99 x 0.18, rubber_boots 0.29 x 0.37 x 0.27
- wall (back at z 0, looks to +z): wall_clock 0.32 x 0.32 x 0.05, lamp_wall 0.27 x 0.43 x 0.14, lamp_flood 0.32 x 0.53 x 0.41, fire_alarm 0.10 x 0.14 x 0.03, fuse_box 0.46 x 0.50 x 0.40
- hang (top at y): lamp_hall 0.55 x 1.35 x 0.55, lamp_tube 0.91 x 0.04 x 0.04
- from the Hallenbad, origin near the foot: desk 2.00 x 0.79 x 0.95, chair_school 0.57 x 1.00 x 0.67, chair_plastic 0.64 x 0.88 x 0.63, desk_lamp 0.20 x 0.89 x 0.61, television 0.40 x 0.41 x 0.35, toolbox 0.40 x 0.30 x 0.27, vice 0.20 x 0.28 x 0.40, hand_truck 0.58 x 1.40 x 0.69, welding_cart 0.84 x 1.56 x 0.66, extinguisher 0.28 x 0.66 x 0.37, medical_box 0.53 x 0.10 x 0.35, lifebuoy 0.78 x 0.84 x 0.15, ladder 0.96 x 1.33 x 0.50, drum 0.56 x 0.88 x 0.56, sack 0.46 x 0.18 x 0.70, carton 0.38 x 0.34 x 0.52, crate_plastic 0.51 x 0.25 x 0.41, bin 0.46 x 0.42 x 0.63, broom 0.42 x 1.20 x 0.56, trashbag 0.52 x 0.57 x 0.46, bucket 0.36 x 0.55 x 0.34, bottle 0.09 x 0.29 x 0.06

**Materials** (scale is true, pictures load only when used). `ctx.map.material(name)` works after `bench(ctx)` or `materials(ctx)`.

- Walls: swOffice, swOfficeOchre, swHallWall (oil dado 1.3 / 1.3 / 1.6 m above the floor, plaster behind), swPlaster, swWallpaper, swConcrete. Ceilings: swCeil, swPanel (62.5 cm panels, joints at multiples of 0.625 m of the world; build the rails).
- Floors: swLino, swParquet, swFloor (screed), swChecker, swSlab (5 m joints), swHallFloor (wet), swAsphalt (patches, puddles). `layout.leaks = [{ x, z, r }]` makes wet spots on the layered ones.
- Metal: swTeal, swOchre, swRed, swWhite, swGrey, swGreen, swCream, swBlack, swBlue, swPrimer (red lead brown) (chipped enamel), paintTeal, paintOchre, paintRed, paintWhite, paintGrey, rust, steel (corroded), galvanised, galvanisedOld, swSteel, swAlu, swBrass.
- Wood for `b.board`: swCrate, swCrateOld, swOak, swVeneer, swTimber, swPly. Cloth: swJute, swCanvas, swLeather, swRope, swFabric, swCarton, swFoil.
- Other: swSalt, swGlass (dirty), swGlassWired, swRubber, swBakelite, swPlastic, swPaper, swLabel, swDial, swShadow, swTar, swLampOn, swTubeOn, swLampOff.

**Pictures** (about 40 s): `tools/test/heavy.sh node tools/maps/salzwerk/render.mjs <outDir> --views hall,office --at "20,1.65,-26>34,1.2,-20;..." [--phone] [--fov 75] [--q "quality=low&skip=decals"]`. It prints draw calls, triangles in view, shader errors and the parts that still come from `base/`. `--samples all|things|models|materials` shows everything listed here.

New scans: line in `tools/maps/salzwerk/models.mjs`; textures: `textures.py`, then `encode.mjs`; letters: `letters.py`.

**Budget** (`src/map/parts/optimise.js`, last step of the map, PC only). It lays all parts together anew: one material for what differs only in colour or gloss, one mesh per material and room, small pieces dropped by distance, light versions far away, one mesh that casts all standing shadows, and what lies behind walls left out by the table `seen.json`. `?skip=optimise` shows the map without it, the two pictures must be the same.

**Light** (`src/map/parts/lighting.js`): light of sky, bounces and lamps is baked into a grid of 0.4 m, reflections come from five pictures (`maps/salzwerk/probes.js`). No point lights. `EYE` in lighting.js lifts the rooms. After changes to walls, roofs, windows, sun or lamps, each through `tools/test/heavy.sh node`: `tools/maps/salzwerk/light.mjs` (6 min), then `probes.mjs <tmpDir>`, then `puddles.mjs <tmpDir>`. Phones use the grid without direction.

After building on the map, in this order:

- `node tools/maps/salzwerk/weight.mjs high --views` (or `medium`, `phone`; `--textures`, `--parts`, `--list yardEast --top 30`): draws and triangles per view, memory of the pictures, without a browser, 30 s.
- `tools/test/heavy.sh node tools/maps/salzwerk/see.mjs`: the table of what is seen from where, about 10 minutes; then `node tools/maps/salzwerk/missed.mjs 160 --mend`, which tests it with ten times as many rays and adds what was missed. An old table is safe for new things (they are always drawn) but not for a wall or door that was taken away.
- `tools/test/heavy.sh node tools/maps/salzwerk/scans.mjs` after new scans: packs all scans into two sets of pictures. `tools/test/heavy.sh node tools/maps/salzwerk/pack.mjs` after new surfaces: 1K pictures as KTX2.
