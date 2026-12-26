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
| `lamps.js`, `blobs.js` | two moving lamps, spots under soldiers |
| `touch.js` | stick, buttons, looking, help with aiming |
| `frame.js` | landscape hint, fullscreen and landscape lock (Android), screen stays awake, pause when the app is left |
| `mobile.css` | sizes and places of buttons, HUD and menus |

Settings of the phone: `settings.phone = { look: 1, assist: true, haptics: true }`. New starts use 60 pictures a second as the goal, aiming by tap and a field of view of 80.

## Controls
Left half: stick under the thumb, pushed far forward = sprint. Right half: look; a quick swipe turns further. The fire button also turns the view while the thumb slides. Second fire button on the left. Aim and crouch switch on and off with a tap. Grenades: hold, turn, let go. Near a visible soldier the view turns slower and follows a little.

## Test
`tools/test/heavy.sh node tools/test/phone.mjs <built site> <outDir>`: about 80 s, exit code 1 when something fails. It uses real touch events with several fingers. It cannot show frame rate, heat, Safari or the feel of the controls.
