# Map SALZWERK: how the parts fit together

This file is about the Salzwerk and the helpers all maps share. Format, rules and tests for every map: `docs/MAPS.md`.

| File | Purpose |
| --- | --- |
| `layout.js` | The level as plain data: walls with openings, floors, stairs, props, lamps, spawns, lanes, camera views. Lead only; ask for a change instead of hard-coding a position. |
| `registry.js` | List of parts, build stages, loading with fallback. |
| `parts/<name>.js` | One file per specialist. More files go into `parts/<name>/`. New files are found automatically. |
| `base/<name>.js` | Simple stand-in, used while the part is missing or throws. Do not build on it and do not delete it. |
| `kit.js`, `builder.js`, `materials.js` | Shared helpers, available as `ctx.map`. |
| `environment.js`, `collision.js`, `nav.js`, `index.js` | Sky and sun, collision, navigation, assembly of `ctx.world`. |

## A part

```js
export async function build(ctx, layout) {
  const b = ctx.map.builder();
  b.box('concrete', x, y, z, w, h, d, { bevel: 0.03, rotY: 0 });      // standing on x,y,z; collides unless collide:false
  return b.result({ objects: [mesh], update(dt, t) {}, dispose() {} }); // or simply { objects, colliders }
}
```

- `objects`: any Object3D in world space. `colliders`: `[{ geometry, surface, matrix?, only? }]`, world space or with `matrix`, closed and simple (aim below 5,000 triangles per part). `only:'move'` stops bodies, `only:'shot'` stops bullets. `colliders:'base'` keeps the stand-in's collision and changes only the picture.
- Geometry given to the builder is merged over all parts by material name and 30 m cell. Prefer it to many own meshes. `ctx.map.instanced(geometry, material, matrices)` is for repeats.
- `ctx.map`: `material(name)`, `materials.set(name, material, surface)`, `random(seed)`, `place(item)` (matrix of a `layout.props` entry), `pose(...)`, `model(url)` (null when missing), `tier`, `tiered(url2k, url4k)`, `env` (sun, sunDir, sky), `root`, `parts`.
- `ctx.map.raycast(origin, dir, max)` and `ctx.map.nav` work from stage 2 on (vegetation, decals, lighting, optimise). Colliders returned there are ignored.
- 4K sets lie in `public/textures/<set>/4k/`, 2K sets in `public/textures/<set>/`.
- `ctx.audio`, `ctx.fx` and the player do not exist yet while the map is built. Use them only inside `update`, guarded.

## Who draws what

| Part | Draws | Leaves to others |
| --- | --- | --- |
| walls | `layout.perimeter`, every `buildings.*.walls`, trims around openings | window frames and glass (building's part), inner `partitions` (kontor) |
| siedehalle, kontor, pumpenhaus | interior, frames, glass, stairs, catwalks, slabs, doors | outer walls, roof |
| roofs | roofs, gutters, chimney, `layout.outside` | trusses and skylight glass over `roof.open` (siedehalle) |
| ground | yard, street, kerb, building floors, apron outside | road paint, docks (verladestrasse), quay wall and rails (kai) |
| pipes_cables | fixtures at `layout.lamps` | their light (lighting) |
| props_* | the `layout.props` entries with their part name, within `layout.kinds` size | everything else |
| optimise | runs last over `ctx.map.root`; merged meshes carry `userData.static` | |

## Checks

- `node src/map/check-layout.mjs [--map] [--lanes]`: overlaps, blocked lanes, buried spawns, sightlines, cover distance.
- `node src/map/test.mjs [base=all] [skip=decals]`: builds the level without a browser, walks lanes, stairs and paths, tries to escape.
- In the browser: `?base=walls,roofs` or `?base=all` shows stand-ins, `?skip=decals` leaves a part out, `__ARA.world.parts.<name>.source` says what was used. Fixed cameras are in `layout.views`.
