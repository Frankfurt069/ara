# Maps

How a map of ARA is built, what every file may contain, and what has to pass before players see it. Binding for everyone who works on a map.

Three maps exist: `salzwerk` (finished, the default), `gerbergasse` and `hallenbad` (playable as plain blocks, hidden until their folder says `ready: true`).

## Folder

```
src/map/maps/<id>/
  info.js      name, one line, picture, words for texts. Always loaded, keep it tiny: no imports
  layout.js    the whole level as plain data. No three.js, no browser: the checks read it in plain node
  look.js      sky, sun, fog, sounds, minimap, pause plan, menu scene. Numbers and names only
  base/*.js    simple versions made of blocks (one line each, from maps/shared/blockout.js)
  parts/*.js   the finished parts; parts/x.js replaces base/x.js
public/maps/<id>/      card.webp (960 x 400) and every picture or model that only this map uses
```

A new folder with `info.js` and `layout.js` is found by itself. The Salzwerk is older: its data and parts lie in `src/map/layout.js`, `src/map/parts` and `src/map/base`, its folder only points there.

Only the chosen map is loaded. Changing it stores `settings.map` and loads the page again, so the graphics memory of the old map is gone; the menu then opens where the player was.

| Address | Effect |
| --- | --- |
| `?map=<id>` | this map, finished or not; beats the stored choice |
| `?maps=all` | the menu offers unfinished maps too |
| `?base=all`, `?base=walls` | blocks instead of the finished part |
| `?skip=decals` | leaves a part out |

## info.js

```js
export const info = {
  id: 'hallenbad', order: 30, ready: false, name: 'Hallenbad',
  line: 'one or two short sentences', size: 'Klein',          // Klein, Mittel, Groß
  the: 'das Hallenbad', of: 'des Hallenbads',                 // "Halte das Hallenbad", "Lageplan des Hallenbads"
  picture: 'maps/hallenbad/card.webp',                        // below public/
  loading: { path: 'maps/hallenbad/loading', widths: [1600, 2560], tiny: 'data:image/webp;base64,...' }, // optional: loading-1600.webp ...; without it the Salzwerk picture is shown
  tips: ['a hint for the loading screen that is true on this map'],
};
```

Texts of a mode never name a map. They write `{the}`, `{of}` or `{map}` (`info.text`, or `fill(text, ctx.world.info)` from `src/modes/words.js`).

## layout.js

Metres, Y up, +X east, +Z south, yaw 0 looks north, positive yaw turns left. `makeLayout({...})` from `maps/shared/data.js` fills in the rest and adds `groundY(x, z)`, `zoneAt(x, z, y)`, `propsOf(part, kind)` and an invisible fence along the bounds. Helpers there: `wall`, `row`, `door`, `item`.

| Field | Content |
| --- | --- |
| `id name bounds` | bounds `{ x0, x1, z0, z1 }`; navigation, fence, safety floor, minimap and plan follow from it |
| `bottom` | lowest floor if it is below 0, for example -1.5 for an empty pool |
| `top` | height from which floors are searched, default 8. Set it when someone can stand higher |
| `safe` | `[x, y, z]` where a body lands that has fallen out of the world |
| `zones`, `zone` | `[name, x0, x1, z0, z1, y0?, y1?]`, first match wins; `zone` names the rest. Names appear in the HUD and choose the sound |
| `ground.areas` | floor plates that do not overlap: `{ x0, x1, z0, z1, y, mat, kind }`, kind `land`, `street` or `basin`. `y2` and `axis` make a ramp |
| `perimeter` | walls around the map |
| `buildings.<name>` | `footprint [x0,x1,z0,z1]`, `height`, `floorY`+`floorMat` (leave floorY out when the areas are the floor), `walls`, `partitions`, `slabs`, `stairs`, `rails`, `roofs`, `upperY` |
| `blocks` | houses nobody can enter: `{ x0, x1, z0, z1, h, mat }` |
| `kinds`, `props` | `kinds.van = [length, height, depth, material, 'round'?]`; a prop is `{ part, kind, x, z, rot, y, size, mat }`. `y` counts from the ground |
| `lamps` | `{ kind, x, y, z, intensity?, color?, range? }`; `kind: 'ceiling'` fixtures hum |
| `clips` | `[x, y, z, w, h, d]` from the base centre: stops bodies, not bullets. Put them on roofs next to climbable props |
| `lanes` | at least three named lists of points through the map. The tests walk them, the soldiers do not need them |
| `spawns` | `player` and `enemy`: `[x, z, yaw?, y?]`; give `y` on an upper floor |
| `play` | `near` metres a new opponent keeps away, `ideal` usual distance, `most` opponents alive at once |
| `goals` | places the tests must be able to walk to, every upper floor among them |
| `surfaces` | `[name, x, y, z, expected]`: looks down from there and compares the material |
| `views` | `name: [[x,y,z], [lookAt]]`: fixed cameras for pictures and comparisons |
| `rules` | limits of the checks, see below |

A wall runs along `axis` at `at`, from `from` to `to`, with openings `[from, to, bottom, top, kind]` in ascending order. The builder goes from opening to opening, so two openings may not lie above each other: put the window over a door into a second wall with `y` and `upper: true` (`facade: true` when there is no room behind it).

Materials without own textures: `asphalt yard concrete concreteDark brick brickOld plaster plasterTeal metal rust steel paintTeal paintOchre paintRed paintWhite paintGrey wood woodDark rock salt dirt`. New ones: `ctx.map.materials.set(name, material, surface)`. The surface word decides steps, bullet marks and sound.

## look.js

```js
export const look = {
  sky: { hdri, background, light, turn, picture }, // picture: optional sharp sky to look at, without ending (<picture>.4k.ktx2 and <picture>.webp); hdri then only gives the light
  sun: { dir, color, intensity }, shadow: { x, z, distance, far }, fog: { color, density }, // left out = Salzwerk
  fill: { sky, ground, intensity },          // soft light from everywhere, for indoor maps
  stages: [[...], ['vegetation', 'decals'], ['lighting'], ['optimise']],   // optional; by default every file of base/ and parts/ runs in stage 1 except those four
  sound: { rooms: { <zone key>: { indoor, rt, wet, pre, damp } }, beds: { <zone key>: 'amb.kontor' } },
  minimap: { range: 26, storey: 2.4, area },                // metres across, height that counts as upstairs
  plan: { labels: { Name: [x, z, turn] }, view },           // words on the pause plan
  menu: { hero: { x, z, yaw, y }, camera: { x, y, z, fov, intro }, look: { y }, frame, patrol, hall, wet, shots },
};
```

Zone key: the zone name in small letters, umlauts written out, everything else `_` ("Hinterhöfe" is `hinterhoefe`). Every zone needs an entry in `rooms`, otherwise it sounds like open air.
The box of `shadow` must hold the whole map seen from the sun, and not much more: a tighter box gives sharper shadows for the same price.
`menu` places the soldier of the main menu. `hall` (sun beams), `wet` (mirror floor) and `patrol` are optional. Without `hero` the camera travels through `shots` or `views`.

## Parts

`export async function build(ctx, layout)` returns `{ objects, colliders, batches, update, dispose }`; the builder (`ctx.map.builder()`) and all rules are described in `src/map/README.md`. Read sizes and places from the layout, never type a position twice. `colliders: 'base'` keeps the blocks as collision and changes only the picture, which is the safest way. A part that throws is replaced by its base version, so a broken file never leaves a hole.

## Design rules

1. **Every place has a reason.** Decide first what the place was used for and draw a floor plan that would work in reality: doors where people went, a yard behind a house, pipes next to pumps. Then take away and shift until it plays well. Never strew props.
2. **Three lanes**, joined by at least two cross ways, so that no position has fewer than two ways in and nobody has to walk back the way he came. A short loop around the centre takes under 15 seconds.
3. **One centre** everybody recognises (fountain, basin), seen from both side lanes through doors and windows but not controlled from one single spot. Any strong position has a second entrance behind it.
4. **Sightlines.** Longest view: gerbergasse 46 m, hallenbad 30 m, at most 1 % of all views longer. Break long streets with something that belongs there: a house that stands forward, a van, a corner. Doors opposite each other are shifted.
5. **Cover rhythm.** A step from cover to cover is 3 to 6 m, never over 6.5 m (hallenbad 5 m). Mix heights: 1.0 to 1.2 m to shoot over, over 1.9 m to hide behind. Leave at least 1.2 m to walk, 1.5 m in doors, 2 m on main routes.
6. **Travel times** at a run (5.4 m/s): first contact after 3 to 9 s on gerbergasse, 2 to 7 s on hallenbad.
7. **Spawns out of sight.** The first player place sees no enemy place. Every player place has at least three enemy places that are out of sight and farther than `play.near`. Enemy places lie at doors, corners and behind houses, in all three lanes. Nobody appears in front of the camera.
8. **Readable at a glance.** Every zone has its own colour, light or landmark, so that "Gerberei, oben" is enough as a call. Playable openings are lighter than dead ones. Closed houses look closed: no open door without a room behind it.
9. **Bounds make sense.** The map ends at house fronts, walls or a locked gate, never at an invisible wall in the open.
10. **Own work.** No floor plan, name, sign or picture from an existing game or a real company. Sources go to `docs/credits/<task>.md`.

## Budgets

In view at quality "high": under 250 draw calls, 1.5 million triangles, 600 MB of textures. On a phone (tier `mobil`): 150 draw calls, 250,000 triangles, 350 MB. Collision under 40,000 triangles per map. The Salzwerk is measured without a browser by `tools/maps/salzwerk/weight.mjs`, see `src/map/salzwerk/README.md`, Budget. Prefer materials that the Salzwerk already loads. Lights: at most 8 point lights without shadow; further light belongs into emissive surfaces and baked maps. Shaders follow `docs/status/shaders.md` and `docs/GPU-SAFETY.md`.

## Tests

```
node src/map/check-layout.mjs map=<id>|all [--map] [--lanes]   seconds, reads only layout.js
node src/map/test.mjs map=<id>|all [base=all]                  half a minute, builds the map without a browser
bash tools/test/heavy.sh node tools/maps/shots.mjs <outDir> --map <id> [--steps menu,picker,views,play,pause,switch:salzwerk] [--q quality=low] [--card]
```

`rules` in the layout: `sight` longest view in metres, `share` of all views that may be longer, `cover` metres to the next cover, `meet` [least, most] seconds to the first contact, `seen` enemy places the first player place may see (0; the Salzwerk keeps 1).

**Before `ready: true`:** both checks pass; every picture of `shots.mjs` was looked at, with `quality=low` and with the default quality; no part comes from `base/` that a player would notice; card, tips and plan labels are right; one whole match with five rounds was played through by script without an error.

## Who owns what

| Files | Owner |
| --- | --- |
| `src/map/maps/<id>/**`, `public/maps/<id>/**` | the agent of this map, alone |
| `src/map/maps/index.js`, `src/map/maps/shared/**`, `src/map/{index,registry,kit,builder,environment,nav,collision}.js`, `src/map/*.mjs`, `tools/maps/shots.mjs`, this file | map system |
| `src/map/{layout.js,parts,base}`, `src/map/maps/salzwerk/**` | Salzwerk |

A map agent who needs something in a shared file writes it into the notes, or adds it in the own folder. New fields in `layout.js` are free as long as the fields above keep their meaning.

## Other systems

They read the map of the page and never a file of a certain map: `ctx.world.id`, `.info`, `.layout`, `.look`, `.zoneAt(pos)`, `.nav`, `.raycast`, `.spawns`. Before the world exists: `currentMap()` and `playableMaps()` from `src/map/maps/index.js`. A record belongs to a mode on a map (`settings.menu.best['wellen@hallenbad']`; the Salzwerk keeps the plain name).
