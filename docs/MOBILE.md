# ARA on phones

Same address as on the computer. A phone or tablet is recognised in `src/mobile/detect.js` before anything else runs. `?phone=1` forces the phone version on a computer, `?phone=0` the computer version on a phone. A computer never loads `src/mobile/` except the tiny `detect.js`.

## For every other team
- `ctx.mobile` is true on a phone, `ctx.tier.id === 'mobil'`. `ctx.tier.name` and `settings.quality` stay `'low'`, so a part that does not know phones builds its simplest form. Nobody can choose another quality there.
- `ctx.render.composer` and `.pipeline` are `null`: no picture passes, no depth texture, no extra targets. Effects draw as part of the scene, as on start level 2 (`ctx.safeLevel` is 2 on phones, 3 for ten minutes after a lost context).
- Tone mapping is part of every material (`CustomToneMapping` in `src/mobile/render.js`: AgX, more contrast and colour). A ShaderMaterial of your own needs `#include <tonemapping_fragment>` and `<colorspace_fragment>`.
- The sun shadow is drawn once after loading, 1024 px. Things that move cast no shadow; soldiers get a soft spot on the ground. Call `ctx.render.shadows()` after something large was moved for good.
- Lamps: every PointLight, SpotLight and RectAreaLight of the level is switched off, two pooled lights follow the nearest ones (`lamps.js`). Do not animate them on phones.
- Limits, checked by the test: first load 60 MB, graphics memory 350 MB, 150 draw calls, 250,000 triangles with three soldiers in view. New maps: use plain boxes instead of rounded ones, no distant scenery, props with a small model.
- Input: buttons arrive through `input.down('fire')` and `input.pressed(...)` as usual. `down('forward')` may be a number between 0 and 1 (stick). `input.locked` is true while playing, without pointer lock. A new action needs a button in `src/mobile/touch.js`.

## Small files
`public/mobile/` holds small copies under the same names (pictures 512 px, weapon pictures 1024, sky 1024, models with about a seventh of the triangles) and the list `files.json`. `src/mobile/files.js` puts them in place for every three.js loader and for `fetch`, so no system has to do anything. A picture without a copy is scaled down to 1024 px after loading, but still costs its full download.

**After adding or changing textures, models or sounds** run `tools/test/heavy.sh node tools/mobile/build.mjs [start of path]`. It only makes what changed; the rules are at the top of that file. It stops after 85 s and says when it has to run again. A changed source with an old copy shows the old look on phones.

## Files
| File | Job |
|---|---|
| `detect.js` | phone or not |
| `index.js` | start: small files, sound with the ring switch off, settings |
| `files.js` | small copies, size limit |
| `surface.js` | level materials: colour and normal map only |
| `render.js` | the picture, built behind the loading screen |
| `shapes.js` | the map builder without rounded edges |
| `options.js` | the settings page: touch instead of mouse and keys |
| `seen.js` | leaves out the triangles nobody can see |
| `lamps.js`, `blobs.js` | two moving lamps, spots under soldiers |
| `touch.js`, `layout.js` | stick, buttons, looking, help with aiming; places and sizes of the buttons |
| `pace.js`, `sound.js` | even picture rate, little sound memory |
| `frame.js` | landscape hint, fullscreen and landscape lock (Android), screen stays awake, pause when the app is left |
| `mobile.css` | sizes and places of buttons, HUD and menus |

Settings of the phone: `settings.phone = { look, lookY, swift, sprintLock, assist, haptics, fireLeft, size, alpha, layout }`, all on the page Einstellungen, Touch; aiming has its own `settings.adsSensitivity`. New starts use 60 pictures a second as the goal, aiming by tap and a field of view of 80.

## Controls
Left part: stick under the thumb, pushed far forward = sprint, pushed on to the lock and let go = keeps running until the stick is touched. Right part: look; a quick swipe turns further (`swift`). The fire button also turns the view while the thumb slides. Second fire button on the left. Aim and crouch switch on and off with a tap. Grenades: hold, turn, let go. Near a visible soldier the view turns slower and follows a little.
Places and sizes are written for a picture 390 points high in `mobile.css` (`--x`, `--y`, `--s`); `layout.js` scales them with `--k` (also `--thumb` on the root, so the HUD keeps clear) and lets the player move and resize every button.

## Even pictures, memory, leaving and coming back
- `pace.js` skips beats of 90 to 144 Hz screens, so 60 or 30 come evenly. Below 42 pictures for 20 s at the lowest resolution it changes the goal to 30, once.
- `render.js` builds the shaders of everything new in the menu and at the start of a match. The test fails when a shader is built later.
- `sound.js`: one channel, half the sample rate for surroundings, voices and distant bangs, fewer variants, own weapon sounds only for the two weapons carried, unheard files are given back above 50 MB.
- At most 3 GB of memory, or a lost picture during the last day: 512 px pictures and fewer pixels (`thin()` in `index.js`).
- `frame.js`: leaving the app, turning upright, the back button and leaving fullscreen pause the match. iPhones get a tip about the home screen once.

## Test
`tools/test/heavy.sh node tools/test/phone.mjs <built site> <outDir>`: about 80 s, exit code 1 when something fails. It uses real touch events with several fingers. It cannot show frame rate, heat, Safari or the feel of the controls.

`tools/test/heavy.sh node tools/mobile/screens.mjs <built site> <outDir> 740x340,930x430,1024x768 menu,modes,settings,touch,edit,loadout,play,pause,death`: pictures of all screens in several sizes and a list of what is cut off, too small to hit or to read, with draws, triangles and sound memory. `QUERY="map=gerbergasse"` chooses the map.

`PUBLIC=public tools/test/heavy.sh node tools/mobile/match.mjs <built site> <outDir> <map> <tdm|wellen> [seconds]`: a whole match in about a minute with enemies, shooting, dying and grenades; counts draws, triangles, graphics memory and late shaders, leaves the app and comes back, starts a second match. `PARTS=1` lists what costs the most.

## Hidden triangles
`public/mobile/seen/<map>.json` lists every triangle of the level that can be seen from any place a player can reach. The phone draws only those (a quarter to a third fewer), after the shadow was drawn once with everything. **After changing walls, props or dressing of a map** build the site and run `PUBLIC=public tools/test/heavy.sh node tools/mobile/seen.mjs <built site> <map>` until it says "kept" (exit code 2 = run again). Until then a changed mesh is simply drawn whole; `match.mjs` prints how much of the level the list still knows. `?whole=1` switches it off.

Small copies of models must keep their material names: the glass of a sight is found by its name (`keepUniqueNames` in `tools/mobile/build.mjs`).
