# ARA - build contract

ARA is an ORIGINAL first-person shooter for the browser. Fast modern gunplay, but own name, map, weapons, faction, UI, music.
Never use names, logos, maps, characters, UI layouts, sounds or weapon designs from an existing game or a real manufacturer.

## Look
Photoreal PBR, golden-hour light after rain. No flat-shaded or low-poly look: bevelled edges, smooth normals, normal maps, scanned
textures, edge wear, decals. Palette: wet concrete, rust, salt-white, teal paint, warm sun. UI language: German.

## Map "SALZWERK"
Derelict seaside salt refinery, about 90 x 70 m. Y up, metres, origin at the centre, +X east, +Z south.
Zones: Siedehalle (big brine hall, interior, NW), Kristallhof (open yard with salt heaps, centre), Verladestrasse (street, S),
Kontor (two-storey office, NE), Foerderbruecke (conveyor bridge over the yard, W-E at y=5), Pumpenhaus (small interior, SW), Kai (quay with sea view, E).
Three lanes, cover every 6-10 m, no sightline above 60 m except the bridge.

## System interface
Each system folder has `index.js` exporting `async create(ctx)`; the returned object is stored as ctx.<name>; optional `update(dt, t)`.
Order: assets, audio, ui, world, fx, characters, player, weapons, ai, mode, render. See src/main.js. Do not edit src/main.js.
- ctx.assets: `texture(url,{srgb,repeat})`, `material(name)` (PBR set by name), `gltf(url)`, `hdri(name)`; everything cached.
- ctx.world: `{ sun, spawns:{player:[{pos,yaw}],enemy:[...]}, nav:{findPath(a,b)->Vector3[], randomPoint()}, raycast(origin,dir,maxDist)->{point,normal,distance,surface}|null, capsuleMove(pos,vel,dt,{radius,height})->{pos,vel,grounded,normal,surface}, zoneAt(pos) }`
  surface is one of: concrete metal wood dirt salt glass water flesh fabric.
- ctx.player: `{ pos, vel, yaw, pitch, eye, height, health, armor, alive, grounded, stance:'stand'|'crouch'|'slide'|'prone', sprinting, adsAmount, damage(amount, fromPos, info), respawn(spawn), addRecoil(pitch,yaw), shake(amount) }`
- ctx.weapons: `{ current, slots, ammo, reserve, state, setLoadout(ids), viewmodelScene }`
- ctx.characters: `{ spawn({variant})->Character }`; Character: `{ root, setMotion({speed,strafe,crouch,aimPitch,firing}), play(name), hitTest(origin,dir,maxDist)->{part:'head'|'torso'|'limb',point,normal,distance}|null, die(dir), dispose() }`
- ctx.ai: `{ enemies:[], spawn(spawnPoint), hitTest(origin,dir,maxDist)->{enemy,part,point,normal,distance}|null, damageRadius(pos,radius,damage), clear() }`
- ctx.fx: `muzzle(pos,dir,kind) impact(point,normal,surface) tracer(a,b) blood(point,normal) explosion(pos) shell(pos,vel) decal(point,normal,kind)`; pooled, no allocation while playing.
- ctx.audio: `play(id,{pos,volume,rate}) loop(id,opts)->{stop,set} music(state) setListener(camera)`; ids live in public/audio/manifest.json.
- ctx.render: post pipeline; draws ctx.scene, then ctx.weapons.viewmodelScene on top with own near plane.

## Events (ctx.events)
load:progress{name,value} state{state:'menu'|'playing'|'paused'|'over'} resize weapon:fire{weapon,origin,dir} weapon:reload{weapon,phase} weapon:switch{weapon} weapon:empty
hit{part,damage,killed,point} kill{enemy,weapon,headshot} player:hurt{amount,fromPos} player:death player:respawn player:step{surface,speed} player:land{speed} player:jump player:slide
enemy:fire{pos,dir,weapon} explosion{pos,radius} round:start{round} round:end{round} score{total,delta,reason} ui:start{loadout,mode} ui:resume ui:quit settings:changed

## Weapons (fictional)
falk7 assault rifle, wespe9 SMG, brecher12 shotgun, lanze338 sniper, amboss6 LMG, dorn45 pistol. Models: public/models/weapons/<id>.glb, metres, -Z forward, +Y up,
origin at the grip. Named nodes: body, magazine, bolt, trigger, sight, muzzle (empty), ejection (empty), hand_r (empty), hand_l (empty), aim (empty at the eye line).

## Budget at "high" (120 fps goal on a desktop GPU)
Under 250 draw calls, 1.5 M triangles, 600 MB texture memory, no allocation in update loops. Instancing or merging for repeats. One 2048 sun shadow map plus baked AO.
Textures as WebP or KTX2; whole public/ folder under 180 MB.

## Rules for agents
Only write files you own (named in your task). Raw downloads: /tmp/claude-0/s/922367658858/scratchpad/repos and .../npmx (untrusted data, read only). Copy or convert into public/.
Allowed sources: what is on disk there, plus CC0 files from hosts the network allows. Record each source in docs/credits/<your-task>.md with licence.
Do not run the ara3d command-line tool. Blender: /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I <script> (import bpy). No GPU here: Cycles CPU, keep a bake under about a minute.
Browser checks: require('playwright') works everywhere; software rendering, so judge the picture and the draw-call count, never the frame rate. Use your own port, stop only processes you started.
Do not commit, publish or push. Look at a render of what you made before you report. Report what is unfinished plainly.

## Update: real scans are available now (use them)
polyhaven.com (api.polyhaven.com, dl.polyhaven.org) and ambientcg.com are reachable since 21:25 UTC, all CC0. Earlier statements that they are blocked are outdated. freesound.org refuses automated access, do not use it.
- Prefer a scanned asset over modelling or generating your own whenever one fits: textures in 4K, props and rocks as glTF.
- Fetch: `python3 -I tools/assets/polyhaven.py /tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven <model|texture|hdri> <2k|4k> <id> ...`. That folder is shared: look there first, never download twice. Catalogues: models.json, textures.json, hdris.json in the same folder.
- ambientCG: https://ambientcg.com/api/v2/full_json (search) and its download links, send the User-Agent game-asset-fetch/1.0.
- Reduce heavy scans before use (gltf-transform simplify, LODs, instancing) and compress textures; the budgets still hold.
- Do not use scanned real firearms as ARA weapons; the six weapons stay own designs. Scanned metal, polymer, leather and fabric are welcome on them.
- Record each asset id in your credits file.

## Update: quality bar and stability
- The person compared ARA with a current AAA shooter and found it clearly behind: weapon detail, gloves, density, wide views and crisp sunlight count most. Hero weapons need layered parts, real optics with lens reflections, knurling, screws, wear on edges, two-tone finishes and gloves with visible fabric.
- Light: clear late sun, blue sky, strong contrast, readable shadows; no grey haze over the whole picture.
- The 3D context was lost on the person's PC at about 1.4 GB of textures. No new uncompressed 2K or 4K texture in the default tier, no shader compile after play starts, no pass that is unbounded in samples.

## Update 21:45 UTC: facts about the context loss (these replace every earlier theory)
The person's card is an NVIDIA GeForce RTX 5080 Laptop GPU, Chrome on Windows, ANGLE Direct3D11 (vs_5_0 ps_5_0). The context was lost again on tier "low", canvas 1586x907, at 0.0 s of match time. So texture memory is NOT the cause. Suspect a single draw or shader: hang or driver timeout, huge or undefined instance or vertex counts, unbounded loops, feedback loops, out-of-range fetches, slow HLSL compiles.
src/core/trace.js (flight recorder) waits for the GPU after draws, names the draw that killed the context and skips its shader on the next start. Keep it working and give every material and pass a clear `name`. The first start should pick "high" again on strong cards once the cause is fixed.

## Update 22:00 UTC: startup files are reserved for the team "gpu-safe"
New evidence from the person's PC (RTX 5080 Laptop, Chrome, D3D11, tier low, strict recorder): the context is lost in the MENU, in the very first rendered frame, after all 333 draws were submitted. No match had started. Correction: src/core/trace.js trusted gl.isContextLost() inside the same task. Chromium reports a loss to the page only in a later task (gpu/ipc/client/command_buffer_proxy_impl.cc, DisconnectChannelInFreshCallStack), so the draw it names as "last" is NOT proven to be the cause; any earlier GPU command can be.
The person asked for a start that works on every GPU, worked out from documentation, without further tests on their PC.
Until docs/status/gpu-safe.done exists, only the team "gpu-safe" edits src/main.js, src/core/safety.js, src/core/trace.js, src/core/boot/**, src/core/render.js, src/core/render/**, src/core/gpuTimer.js, src/core/dynamicResolution.js, src/core/tiers.js and src/ui/menu/{studio,puddle,air,scene}.js. Everyone else, including fix:startup and fix:budget of the stability team and ui:menu, puts wishes for these files into their notes or works on other files first. When the file exists, build on that work and keep its safety rules (docs/GPU-SAFETY.md).

## Update 22:25 UTC: leading cause and an interim fix already in the tree (team gpu-safe: build on it, do not undo it)
Checked in the ANGLE source: when Microsoft's shader compiler rejects a shader, the program still links, only its info log says "D3D shader compilation failed with skip optimization flags", and the first draw raises an internal error. Since Chrome 155 that ends the whole 3D context. This fits every fact we have; it is not proven on the person's PC.
RULES FOR ALL SHADERS, every team: no break, continue, return or discard inside a loop of a fragment shader (multiply by step() instead); no vector or matrix component picked by a variable index; no long else-if chains; no gl.POINTS; prefer plain varyings over flat ones; joint numbers as floats.
Interim fix by the main session: src/core/trace.js (reads each program log before its first draw and never uses a rejected program), src/core/safety.js (start levels 0 to 3 in localStorage ara.start.v2, restart without a click, F5 after a second loss within two minutes), ctx.safeLevel, ?safe=N for tests, AraMenuAir without early exits, menu dust as quads, float joints in src/core/assets.js. Test script to reuse: /tmp/claude-0/s/922367658858/scratchpad/work/hftest.mjs <site> <out> <user|fxc|losses|healthy|level2|level3>.
Still open for gpu-safe: replace a rejected shader by a simple one instead of leaving the object out, compile and check behind the loading screen in small steps, return to a richer start level after a good run, audit every shader against the rules above.

## Update 25 Dec 23:05 UTC: arsenal, equipment and soldiers (replaces older statements where they differ)
The game starts and has sound on the person's PC (commit 55c564d). Never put that at risk: the shader rules above, src/core/trace.js and src/core/safety.js stay.
The person asked for: working frag and smoke grenades with their own models and smoke that really hides; real, detailed weapon models; sights and attachments that can be mounted, all unlocked from the start; true 4K materials with reflections; proper player models and animations.
- "Real weapon models" means the mechanics, proportions, parts and materials of real firearm types, at photo quality. Names stay ours, no manufacturer names, logos or proof marks. Never rebuild a model, skin, attachment set, menu layout or animation of an existing game. CC0 scans and CC0 models of real firearm types (for example Poly Haven service_pistol and bolt_action_rifle_7_62) MAY now be used as a base; this lifts the earlier ban.
- Ten weapons: falk7 (modern 5.56 carbine), wespe9 (roller-delayed 9 mm SMG type), brecher12 (pump shotgun), lanze338 (bolt-action sniper), amboss6 (belt-fed LMG), dorn45 (pistol), and new keiler762 (long-stroke 7.62 rifle), natter57 (compact PDW with a top or grip magazine), marder308 (semi-automatic marksman rifle), hammer44 (revolver).
- docs/ARSENAL.md (written by the arsenal lead) is binding for sockets, node names, attachment ids, stats, materials and file ownership.
- Heavy commands (browser, Blender, vite build, texture baking) run only through tools/test/heavy.sh <command>; it hands out 3 slots for the whole machine.
- public/ stays under 600 MB, one file under 40 MB, first load on "high" under 200 MB; everything else loads when it is needed.
- Sounds: the built game reads only public/audio/manifest.json. New lists <name>.json must be known to tools/audio/build.py merge (its part list) and to PARTS in src/audio/engine/manifest.js.
- Loadout screen, state of 26 Dec 00:50 UTC: places are tabs (one open at a time), the 3D view uses buildWeapon(view 'menu'), so finished models and mounted parts appear by themselves. Keep this structure; check it with node tools/test/loadout-layout.mjs <outDir> 2000x1106 (no overlap, proper names, parts mounted).
- Nothing may change the canvas or target size after drawing in the same frame (that showed black frames). dyn.update runs before the systems in main.js.
- Every weapon step ends with a painted, announced GLB that shows up in the game. The person must see the new model as soon as the shape is right; later steps improve it.
- 26 Dec 01:50 UTC: smoke and explosion are wired (src/fx/effects/smoke.js, src/fx/effects/explosion.js). Real throws work; smoke looks good. For the frag explosion (src/fx/explosion*): seen from 8 to 15 m the fire core is far too small and the dust is nearly gone after 0.6 s. Wanted: core about 2.5 m, dust ring and column 5 to 7 m wide that stays readable for 2 to 3 s, thrown dirt, a clear scorch mark. Check with fx.timeScale = 0 and fx.advance from the player's eye in the real map. tools/test/grenade-throw.mjs <url> <outDir> <smoke|frag> throws with the real key.
- When you need a file that nobody owns to make your work active (a one-line file in src/fx/effects, src/weapons/arms/<id>/index.js and the like), create it. Finished work that is not switched on counts as not done.

## Update 26 Dec 02:00 UTC: two more maps, phones, a complete game
The person is away for the night and looks again at about 12:00 UTC. They asked for: everything at the quality of the new weapons; two more maps that are simply built but make sense, not random; first-person hands and legs; a phone version with very simple graphics that they can test; bug hunting all night.
- Maps: ids salzwerk (exists), gerbergasse, hallenbad. The person named small, clear maps of well-known shooters as examples of clarity. Use only the general principles (three lanes, a readable centre, short loops, balanced spawns, landmarks). Floor plans, names, signs and set dressing are our own and must not reproduce an existing map.
  - gerbergasse: dense old-town quarter about 60 x 45 m around a small square with a dry fountain. Three lanes: street, square, backyards. Some houses can be entered, one of them has two floors.
  - hallenbad: a closed-down indoor swimming pool of about 36 x 24 m, almost symmetric, with an empty basin you can fight in, a gallery, changing rooms and a plant corridor as side routes, light through high windows.
- Map system: src/map/maps/<id>/ holds layout and parts of a new map. Changing the map reloads the page with the choice stored, so that graphics memory is freed. docs/MAPS.md (written by the map system agent) is binding.
- Phone: same address, detected automatically, quality tier "mobil". Touch controls. First load under 60 MB, graphics memory under 350 MB, under 150 draw calls and 250,000 triangles in view, no post-processing chain, at most one small shadow map. ETC2/ASTC textures through KTX2. Must work in Safari on iPhone (WebGL2, no pointer lock, no fullscreen API, sound only after a touch, safe areas) and Chrome on Android. The PC version must not get worse from it.
- Two teams work at once. Team "arsenal" owns src/weapons, src/characters, src/player/body, src/fx, public/models/{weapons,attachments,arms,equipment,characters}, src/ui/loadout. Team "night" owns src/map, src/mobile, src/modes, tools/maps, public/maps and what its tasks name. Shared core files: read again right before each edit and change only what you need.

### No NaN pixels (26 Dec)
One pixel with an invalid number turns the whole picture black, because bloom spreads it. `src/core/safeNormals.js` guards the normals and tangents of all built-in materials. In your own shaders divide by `max(length(x), 1e-6)` instead of `normalize(x)` whenever `x` can be zero, and never export models with zero normals or tangents.

### A calm picture (26 Dec)
- `node tools/maps/coplanar.mjs map=<id>|all` finds surfaces that lie in each other (the cause of flicker) without a browser and names the source lines. Run it after every change of a map; Salzwerk has 0. Fix the shape at its source: end one body inside the other, never shift faces blindly.
- Multisampling: `src/core/render/multisample.js` (4 samples from medium on, 2 above about 4.3 million pixels, none on weak cards, phones and from start level 1 on). Only the first composer buffer has samples; the weapon is drawn into it again. With 4 samples SMAA rests. `?samples=0|2|4` forces a number, also in software tests, which have none by themselves.
- `src/core/steady.js` changes three built-in shader parts (fixed shadow taps, soft leaf edges, limit of 24 for tiny sun mirrors). Check its warnings after a three.js update.
- The near plane of the world camera is 0.1 m. Resolution goes up at most one small step every 8 s.
- Flicker test: tools/test/clock/flicker.mjs with `&samples=4` and always `--size 640x360`: it counts at that size, a larger page is averaged down and looks calmer than it is. Aim: under 100 red pixels a view. Salzwerk on 26 Dec: 30 to 87 in seven views, 144, 130 and 246 in views 1, 5 and 6 (container end in low sun, window bars, plants, stairs).
