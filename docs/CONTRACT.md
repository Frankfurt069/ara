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
