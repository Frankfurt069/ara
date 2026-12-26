# Characters: how the pieces fit

`ctx.characters.spawn({ variant, weapon, pos, yaw })` returns a `Character` (character.js). Yaw is the player's yaw: 0 looks along -Z.
`setMotion({ speed, strafe, crouch, aimPitch, aimYaw, sprint, firing })` (speed = m/s forward, strafe = m/s to the right), `play('reload'|'hit')`,
`hitTest(origin, dir, maxDist)`, `die(dir)` (dir = flight direction of the shot, world), `muzzle(out)`, `headPosition(out)`, `setWeapon(id)`, `dispose()` (back to the pool).

Look at it alone (about 10 s): `node src/characters/dev/shot.mjs <out> --q "soldiers=stand,walk,run,crouch,dead" --view a:1.6,1.5,4.2:0,0.95,0` (options in the file header, poses in lineup.js,
`stand:<variant>`, `hitboxes=1`, `quality=ultra`, `--times 0.1,0.2` for motion). In the game: `node tools/test/shot.mjs <out> --q "autostart=1&noai=1&soldiers=stand,run" --view a:0,31.5,5.5:0,30.95,0` (stage 30 m above the map, `&at=x,y,z` moves it).

## The soldiers since 26 Dec
One man (`man.glb`: uniform, boots, gloves, balaclava) plus one file of equipment per kind (`kit_<kind>.glb`), each with levels of detail `_lod0..2`; lod/index.js shows one. Kinds and names: variants.js.
`spawn({ kit })` with the AI's kit name (rifle, rusher, breacher, gunner) or a weapon picks the kind, `spawn({ friend: true })` or `c.wear('f')` gives the friendly look (sand, blue bands), `c.wear('a')` the enemy look.
Texture sets `base_a`, `kit_a` (all maps) and `base_f`, `kit_f` (colour only). Built by tools/characters/soldier (README there). The old parts `*_a.glb` below are only used by src/player/body through `library.prepare('wache')`.

## Files to replace, no code needed
- `public/models/characters/<slot>_<id>.glb`, slots body, uniform, boots, gear, headgear, extra. Skinned to the 53-bone rig, rest pose of the pipeline, faces -Z.
- Material name in the GLB = slot of the material (skin, eye, uniform, boots, gear, headgear); its texture set is `<slot>_<id>`.
- `public/models/characters/textures/<4k|2k>/<set>/{color,normal,orm}.webp`, `textures/shared/...`. Ultra loads 4k, everything else 2k, each falls back to the other.
- A new soldier: one file in `variants/` (see variants.js). 

## Hooks (hooks.js lists the members)
`materials/ locomotion/ aim/ death/ lod/ gear/ showcase/`, each with `index.js` exporting `create(shared)`; shared = the characters system (ctx, library, materials, active, spawn).
Per frame: lod.tick -> locomotion.update (else poseLegs.js) -> aim.update (else poseArms.js); when dead death.update (else poseDeath.js). Return false for "not handled".
Keep per-soldier state on `c.<hookname>`; reset it in attach(c), pooled soldiers are reused. No allocation in update.
`c.rig` (rig.js): reset, turn, add, move, refresh, ik, aimHand, curl, setWorldQuat, rest (rest transforms in model space). `c.motion` is smoothed input, `c.socket` holds the weapon,
`c.weaponPoints` = hand_r, hand_l, butt, muzzle in weapon space. Clips: tracks named `<bone>.quaternion` fit every variant because all bodies share the bone roll rule.

## Blender pipeline (`pipeline/`)
`fetch_sources.sh` -> `python -I build_soldier.py a [--no-textures] [--preview dir]`. mhlib.py: Human (targets, mesh from groups, fitted .mhclo, armature, weights), weight transfer, export, preview.
garments.py: cloth-simulated uniform, boots. uvtools.py: unwrap, repack, UV rasteriser. texbase.py: first 2K sets and AO bake. standin_gear.py: plain vest and helmet, to be replaced by the gear specialist.
