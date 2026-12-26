# Soldier animation

    node tools/animations/build.mjs <folder with the source GLBs>     clips -> public/animations/soldier.bin (seconds, needs no browser or Blender)
    node tools/animations/check.mjs                                   foot sliding, broken numbers, jumps, hands on the weapon, falls; exit code 1 on failure
    node tools/animations/preview.mjs out.png walk:speed=1.5 fall:die=0/1,from=1.1,to=3,view=70      picture strips of the real graph (seconds, no browser)

Sources: `git clone --depth 1 https://github.com/Mesh2Motion/mesh2motion-app`, folder `static/assets/human/animations` (CC0).
**Run build.mjs again whenever the skeleton of `body_a.glb` changes.** Another body: second argument; for check and preview `BODY=<file>`.

- New clip: one line in `clips.mjs` (`LOOPS`, `SHOTS` or `ADDS`). `measure.mjs` prints speed and seam of a source clip.
- Runtime: `src/characters/anim/library.js` (file, sampling), `src/characters/anim/graph.js` (states, layers, aiming, events).
  The hooks `src/characters/{locomotion,aim,death}/index.js` are thin and may be replaced; `sharedGraph(shared)` hands out the same graph. If the clips do not load, the old pose files run.
- `c.motionState.phase`: left foot lands at 0, right foot at about 0.5 (the audio system listens to it).
- Events: `graph.on('step', fn)`, also `ctx.events` `soldier:step { character, side, pos, speed, crouched }`; `graph.on('release', fn)` when a thrown grenade leaves the hand (0.5 s after `play('throw')`). The event object is reused, copy what you keep.
- `src/characters/anim/layers.js`: stance, kneeling (still and crouched), lean into starts, stops and turns, hits by body part, feet on uneven ground (near soldiers), hand signals. `src/characters/anim/fall.js`: picks a fall with room between the walls, momentum, body laid on slopes and steps.
- `setMotion({ lean })`: -1 left .. 1 right, set by `src/ai/body.js` while firing round a cover; `ready: 0` = weapon low (quiet patrol).
- `play('hit' | 'stagger', { part, point, dir })` finds the body part; `play('signal', 'halt' | 'forward' | 'point' | 'aside')`, also started by `enemy:callout` (`aim/index.js`); firing ends it.
- `play`: `reload hit stagger throw signal alert notice`. Running above 4.4 m/s straight ahead without firing lowers the weapon by itself.
