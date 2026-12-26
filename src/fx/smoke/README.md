# Grenade smoke

A real volume, no sprites. `field.js` works out on the processor where the smoke is (grid of 40 x 20 x 40 cells, 24 cm each at radius 6), `shader.js` marches through it, `../smoke.js` ties both together.

**Wiring.** One new file, `src/fx/effects/smoke.js`; the loader in `core/hooks.js` finds it by itself:
```js
export { create } from '../smoke.js';
```
After that `ctx.fx.smoke(pos, radius)` exists.

| Call | Meaning |
|---|---|
| `ctx.fx.smoke(pos, radius = 6, { seconds = 14, follow })` | starts a cloud at the pot; `seconds` it stays thick, `follow` = live position of a rolling pot. Radius 6 of the rules gives a cloud about 6 m wide and 3 m high (`SIZE` in `../smoke.js`). Returns `{ seconds, density(x, y, z), stop() }`: how long it blocks the view, how thick it is at a point (0..1, the soldiers ask this, so they see what the player sees) and an early end. At most three at once; a fourth replaces the oldest |
| `ctx.fx.smokeBetween(a, b)` | metres of thick smoke between two points, holes included. About 1.3 m block the view. No allocation |
| event `smoke { pos, radius, seconds }` | for enemies and sound. Sent by the cloud itself only when the call has no third argument; with options the caller sends it |

**Timing:** swells for 2 s, stays thick until 14.5 s, gone at 20.5 s (`TIMES` in `field.js`). The pot hisses until about 13 s, so it should stay on the ground that long. The jet leaves at `pos` and points up.

**Behaviour**
- Flows from cell to cell through open sides, so it goes around corners and through doors, never through a wall. The amount is fixed: a small room is filled to the ceiling and the rest comes out of the door. Walls are found with `ctx.world.raycast`, at most about 70 rays per frame after the first.
- `weapon:fire` and `enemy:fire` tear a tunnel up to the first wall; it closes in about 1.5 s. `explosion` tears a hole of 4 to 5 m for about 3 s.
- Light: sun and sky are weakened cell by cell through the smoke, buildings cast their shadow on the cloud, the cloud casts one on the ground, muzzle flashes light it up.

**Cost:** one draw per cloud, 128 KB per grid (sent every second frame once the cloud has grown), 1.2 MB for the noise. Steps per pixel: 34 low, 44 medium, 60 high, 76 ultra, in the half-size smoke layer. All shaders are compiled while loading. If the driver rejects the shader, `plainShader` takes over.

**Limits:** tracers and sparks are drawn after the smoke layer and shine through it (`core/pass.js`). The first-person weapon is not veiled.

Test: `node --test src/fx/smoke/field.test.mjs`
