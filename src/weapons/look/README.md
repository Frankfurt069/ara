# Weapon look

Final materials, reflections and shadows for weapons, attachments, gloves and lenses in the first-person view.

## Use

```js
import { finalMaterial, finishObject, createLook } from '../look/index.js';
material = finalMaterial(ctx, material, { kind: 'weapon' });               // metal and polymer, told apart by the ORM map
material = finalMaterial(ctx, material, { kind: 'soft' });                 // gloves, sleeves, slings
material = finalMaterial(ctx, material, { kind: 'glass', coating: 'scope', mesh }); // punkt, ring, scope, amber, clear
finishObject(ctx, gltf.scene);                                             // a whole model; the kind comes from the material names
```

`grain`, `marks`, `oil`, `sheen` and `reflect` are strengths, 1 is normal. `view: 'third'` gives the cheaper version for other players.
Units are metres. Brushing runs along the local Z axis of the mesh, so apply rotations in Blender. Give every material a name.

## Wiring (three places, not done yet: the files belong to others)

1. `attachments/materials.js`: end `build()` with `return finalMaterial(ctx, m, { kind: 'weapon', view: third ? 'third' : 'first' })`; for `glass` in `dress()` use `finalMaterial(ctx, extra(name), { kind: 'glass', coating: file.dir.split('/').at(-2), mesh: o })`.
2. `viewmodel.js`: `this.look = createLook(ctx, this)` at the end of the constructor, `this.look.light(dt)` at the end of `syncLight`, and `this.look.warm()` instead of `renderer.compileAsync(this.scene, this.camera)` in `warm()`. compileAsync without a render target builds the sRGB variant, which the half-float composer never uses; the right one would then be built during play.
3. Loading screen, optional: `await ctx.weapons.rig.look.probes.capture(report)`. Without it the places are captured in the menu, one step per frame.

## Levels

`levels.js`. Low: plain material with sky reflections, no extra maps. Medium: detail normals, sun shadow, 5 places. High and ultra: clear-coat, anisotropic metal, prints and scratches, contact shadow, 10 or 12 places.
A change during a match waits until the match is over. After a lost 3D context the look steps down by itself.

## Checks (all through `tools/test/heavy.sh`)

- `tools/weapons/look/lab.mjs <out> --quality high --dump <dir> --shot 'name|{"name":"pieces"}'`: test bench; `quality`, `uniforms`, `noSun` and `paint` in a shot change the level, the strengths, the sun, or show a single term.
- `tools/weapons/look/fxc.mjs <dir>`: the dumped shaders in Microsoft's compiler.
- `tools/weapons/look/preview.mjs <out> --wire --quality high --model <name> --shot 'name|js'`: the real game, with the wiring above applied in memory.
- `tools/weapons/look/micro_maps.py`: makes the maps again.
