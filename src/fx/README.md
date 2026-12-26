# ctx.fx - effects

| Folder | Content |
|---|---|
| `core/` | engine: particles, recipes, decals, bodies, flash lights, sheets, draw pass (team lead) |
| `defaults.js` | plain version of every contract call, used until a specialist file replaces it |
| `effects/<name>.js` | one file per specialist, found automatically |
| `assets/` | sheets: `<name>.json` + webp, found automatically |
| `tools/` | `build-sheet.mjs` packs frames into 4K and 2K sheets, `bake_base.py` made the base sheets |
| `dev/` | test range with one wall per surface: `node src/fx/dev/shot.mjs <outDir> --js file.js` |

Owners now: `gunfire.js` muzzle, tracer, shell; `impacts.js` impact, blood; `explosion.js`; `smoke.js`. Never let `cover` in a soft shader go above 1: the background would turn negative (black and orange spots).

## Writing an effect
`effects/impacts.js` (also `muzzle.js`, `blood.js`, `explosion.js`, `tracers.js`, `weather.js`):

```js
export async function create(fx, ctx) {
  const puff = fx.recipe({ sheet: 'dust', count: [5, 8], color: 0xb5aea3, size1: [0.4, 0.7] }); // build while loading
  return {
    impact(point, normal, surface) { puff.burst(point, normal); fx.decal(point, normal, `bullet_${surface}`); },
    update(dt, t) {}, clear() {},   // both optional
  };
}
```
Return any of `muzzle impact tracer blood explosion shell`. If the file fails to load, or a call throws, the default takes over and the error goes to `ctx.errors`.

Calls: `muzzle(pos, dir, weaponId, {view, id, ads, muzzle, barrel, world})` (own gun: its flames are put onto the node `muzzle` before every picture through `engine.beforeDraw`), `impact(point, normal, surface)` (places its own decal), `tracer(from, to, speed)`, `blood(point, normal)` (respect `fx.bloodEnabled`), `explosion(pos, {radius})`, `shell(pos, vel, kind, {port})`, `decal(point, normal, kind, {size, rotation, life, heat})`.
`view: true` means pos and dir are in viewmodel space (the player's own gun). The `explosion` event calls `fx.explosion` by itself; a call and an event for the same blast count once.

## Building blocks
- `fx.recipe(options)` - all options with defaults are at the top of `core/recipe.js`. `burst(pos, dir, scale, amount, velocity)` does not allocate.
- `fx.emitters.start(recipe, pos, dir, {rate, seconds, scale, taper})` - continuous smoke or steam; returns a handle with `stop()`, or null.
- `fx.light(pos, color, candela, seconds, range, view)` - pooled flash; also lights smoke. Never add a light yourself: every material would recompile.
- `fx.bodies.register(name, geometry, material, {count, radius, onBounce})`, `fx.bodies.spawn(name, pos, vel, {life, size, turn})` - bouncing shells and debris; the long axis is Z.
- `fx.add(layer, mesh)` - your own mesh or shader on a layer (rain, for example), with `fx.uniforms` and `fx.glsl.depth / noise / fire`. Output premultiplied colour.
- `fx.tier` - limits of the quality tier. `fx.time`, `fx.timeScale`, `fx.step(seconds)` - for exact stills.

Layers: `soft` smoke at reduced resolution with depth-aware upscale, `sharp` sparks at full resolution, `distort` heat haze, `view` inside the viewmodel scene.

## Sheets
- `sixway` (smoke, fire): `a` = light from right, top, viewer + coverage; `b` = light from left, below, behind + heat. Optional `motion` = motion vectors in RG, 0.5 = none, `motionScale` in cell units, positive = right and down.
- `color`: RGBA in `color`. `decal`: `color` (sRGB + alpha), `normal` (OpenGL), `orm`, plus `kinds` {kind: [cells]} and `sizes` {kind: [min, max] metres}.
- `still: [first, count]` in a recipe picks one random picture out of a part of a sheet (muzzle: 0 to 4 stars, 5 to 7 round, 8 and 9 shotgun, 10 and 11 side jets, 12 to 14 from the side, 15 glow; `tools/bake_muzzle.py`).
- Names in use: `smoke dust fire explosion steam mist splash`. A sheet with that name replaces the base one everywhere, without a code change. Sheets marked `4k` load on ultra, `2k` on the other tiers, `1k` on low and on phones if there is one.
- `frames / variants` = length of one animation. An animated sheet plays once over the particle's life.

## Rules
- Do not add a material with `transparent: true` to `ctx.scene`: the ambient occlusion pass would then draw the whole scene again. Use `fx.add`, or the blending of `core/decals.js`.
- Create recipes, bodies and meshes while loading, not on first use: the first drawn frame compiles all shaders.
