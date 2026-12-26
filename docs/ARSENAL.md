# Arsenal: weapons, attachments, finishes

Binding for everyone who builds a weapon, an attachment, an animation or a menu for them. docs/CONTRACT.md and the shader rules in docs/GPU-SAFETY.md still apply.
Until a finished model is announced, the game shows a stand-in with the same nodes, so every part can be worked on alone.

**Start here:** find your row in section 1, build to sections 2 to 5, announce your files (section 6), run the check (section 7), look at your screenshots.

## 1. Who owns what

Write only inside your row. Nobody edits a shared list: folders announce themselves.

| Job | Files it owns |
|---|---|
| Gun `<id>` | `tools/weapons/<id>/*` (not `parts/`, `anim/`, `finish/`), `public/models/weapons/<id>/<id>.glb`, `<id>.tp.glb`, `tex/<set>/<size>/{color,normal,orm}.webp`, `src/weapons/arms/<id>/index.js`, `docs/credits/weapon-<id>.md` |
| Parts of a gun (barrels, magazines, stocks) | `tools/weapons/<id>/parts/*`, `public/models/weapons/<id>/parts/*`, `src/weapons/arms/<id>/parts.js` |
| Finishes of a gun | `tools/weapons/<id>/finish/*`, `public/models/weapons/<id>/tex/<set>/<size>/*.sand.webp` and `*.salz.webp`, `src/weapons/arms/<id>/finishes.js` |
| Movements of a gun | `tools/weapons/<id>/anim/*`, `src/weapons/arms/<id>/anim.js` |
| Attachment `<att>` | `tools/attachments/<att>/*`, `public/models/attachments/<att>/*`, `src/weapons/attachments/<att>/*`, `docs/credits/attachment-<att>.md` |
| Lead | `src/weapons/{data,machine,index,hooks,viewmodel,placeholder}.js`, the files directly in `src/weapons/attachments/`, `src/weapons/tests/*`, this file |
| Packer (one agent, last) | `public/textures-gpu/**`, `tools/compress/*` |

- Weapon ids: `falk7 wespe9 brecher12 lanze338 amboss6 dorn45 keiler762 natter57 marder308 hammer44`.
- Shared attachments, one model for all weapons: `kimme punkt ring prisma3 stufe6 fern8 schraeg`, `daempfer bremse kompensator`, `griff_senkrecht griff_schraeg zweibein`, `laser lampe`.
- Built per weapon, because the mechanics differ: `kurz lang gross schnell leicht schwer`. They belong to "Parts of a gun". The folder `attachments/leicht/` may hold a shared version; a weapon's own part wins over it.
- One agent may hold several rows, for example gun and finishes. Two agents never hold the same row.
- Wrong numbers or a missing field in `data.js`? Put it into your notes; do not edit it. View and node positions can be corrected in your own `index.js` (section 6).

## 2. Space

- Metres. **+Y up, -Z forward, +X to the right of the shooter.** In Blender: Y forward, Z up, exported with "+Y up". Apply all scales and rotations.
- Origin of a gun: middle of the right palm on the grip, on the middle plane. Bore, sights and rails lie on x = 0.
- **Line of sight: 0.038 m above the top of the rail**, for open rail sights and all rail optics. Small sights on pistols (`mini`): 0.017 m.
- Real sizes of the firearm type. Top rail with 5.23 mm slots every 10.01 mm, 21.2 mm wide.
- All parts stand in rest position: bolt closed, magazine in, hammer down, nothing pressed.

### Sockets: empties named `sock_*`
Axes as above (-Z forward, +Y up), unless stated.

| Node | Where | What goes there |
|---|---|---|
| `sock_optic` | top of the rail, middle of the optic | `punkt ring prisma3 stufe6 fern8` |
| `sock_rear`, `sock_front` | top of the rail, far back and far front | the two halves of `kimme` |
| `sock_canted` | top of the rail in front of the optic | `schraeg` |
| `sock_muzzle` | shoulder of the barrel thread, on the bore | muzzle devices, reaching to -Z |
| `sock_barrel` | where the barrel leaves the receiver, on the bore | `kurz`, `lang` |
| `sock_under` | underside of the handguard; on `brecher12` a child of `pump` | grips, bipod; they hang towards -Y |
| `sock_side` | right rail, **+Y points away from the gun** (turned by -90 degrees about Z). Pistols: under the barrel, not turned, the device hangs towards -Y | `laser`, `lampe` |
| `sock_mag` | child of `magazine`, same place | `gross`, `schnell` |
| `sock_stock` | back of the receiver | `leicht`, `schwer` |
| `sock_grip` | origin | reserved |

`dorn45`: `sock_optic` is a child of `bolt` (the slide), so the sight moves with it.

## 3. Nodes of a gun

**Every node in this list is an empty; the mesh is its child** (`bolt` > `bolt_mesh`). Mesh compression rewrites the transform of mesh nodes and would move the pivot. The pivot lies where the part really turns or slides. Names are unique in the file, without dots.

- Always: `body`, `trigger`, `magazine` (not `hammer44`), `bolt` (part that moves with each shot: carrier, slide, bolt; not `hammer44`), `muzzle` (front end including the standard flash hider), `ejection`, `hand_r`, `hand_l` (palm contact points, -Z along the forearm direction, +Y out of the back of the hand), `aim` (eye point: on the line of sight, about 0.1 m behind the grip, 0.3 m for pistols), `butt` (contact with the shoulder).
- When the gun has it: `charge` (charging handle), `pump`, `cylinder`, `crane` (parent of `cylinder`), `hammer`, `cover` (feed cover), `belt`, `safety`, `catch` (bolt catch), `release` (magazine release), `dustcover`.
- `sight`: open sights, only on guns with their own (`wespe9 brecher12 amboss6 dorn45 keiler762 hammer44`). The other four get `kimme` on the rail.
- **Parts that attachments replace** are separate nodes: `std_barrel`, `std_muzzle`, `std_magazine` (child of `magazine`), `std_stock`. The code hides them. Nothing may gape when `std_muzzle` is off: the threaded barrel end is visible then.
- Handguard and gas system stay in `body` and must look right with `kurz` and `lang`.

## 4. Budgets

| File | Triangles | Draws | Notes |
|---|---|---|---|
| `<gun>.glb` first person | 60,000 to 120,000 | up to 24 | spend them on what is seen from behind and above: receiver, sights, controls, screws, muzzle |
| `<gun>.tp.glb` soldiers | 3,000 to 6,000 | up to 3 | `body` with everything fixed, `magazine`, all sockets, `hand_r hand_l muzzle butt`; same UVs as the big one |
| optics | 8,000 to 30,000 | up to 8 | `.tp.glb` 200 to 800, one draw |
| other attachments, parts of a gun | 3,000 to 25,000 | up to 4 | `.tp.glb` 100 to 800, one draw |

- All edges bevelled, weighted normals, no visible corners on round parts (barrel 48 sides or more). Threads, screws, knurling and rail slots near the eye are geometry; fine grain comes from the normal map.
- GLB: geometry only, no pictures. Compress with `npx gltf-transform meshopt in.glb out.glb`. Do not use `optimize`: it merges parts and removes empties.
- LODs: first person has one. Soldiers use the `.tp.glb` at every distance.

### Textures
- `tex/<set>/<4k|2k|1k>/<map>.webp`. Maps: `color` (sRGB), `normal` (OpenGL, +Y), `orm` (R occlusion, G roughness, B metalness). Not flipped, as glTF expects.
- One set `main` per gun. A second set only with a reason, then at most 2K. Shared attachments: one set `main`, 2K at most.
- Paint in 4K; `orm` may be 2K in the 4K folder. Aim for 7 px per mm at 4K on everything the shooter sees; hidden sides get less. Mirror only what is never seen together.
- Size on disk: gun with parts and finishes at most 24 MB, attachment at most 5 MB, all sizes and compressed files together. WebP quality 88 for colour, 92 for normal, 85 for orm.
- `high` and `ultra` use 4K once the packer has made KTX2 files (1 byte per pixel on the card); until then `high` shows 2K. `low` and `medium` show 1K. Soldiers always use 1K.
- The packer adds `{ dir: 'models/weapons', flip: false }` and `{ dir: 'models/attachments', flip: false }` to `ROOTS` in `tools/compress/recipes.mjs`, runs `build.mjs`, then removes the 4K WebP files when all fit the limit of public/. **Nobody else runs it:** two runs at once lose entries.

### Materials
A mesh names its material; the code builds it (`src/weapons/attachments/materials.js`).

| Name in the GLB | Result |
|---|---|
| `main` (or another set) | PBR from the texture set |
| `glass` | clear coated lens with strong reflections |
| `reticle` | drawn by the reticle shader |
| `led_red`, `led_green` | small lights |

Values: anodised aluminium metalness 1, roughness 0.45 to 0.6; phosphated steel 1, 0.55 to 0.75; polished steel on wear and bolts 1, 0.2 to 0.35; polymer 0, 0.55 to 0.8; rubber 0, 0.85. Base colour of black parts 0.02 to 0.05, never 0. **Roughness must vary**: fingerprints, oil, rubbed spots. That, bevels and occlusion make metal look real.
No `transmission`, no own lights inside a model. A material with other maps than these three is a new shader and has to be compiled behind the loading screen.

## 5. Attachments

Data: `src/weapons/attachments/catalog.js`. Everything is unlocked. One part per category; an empty rail means open sights.

| Category | Ids | Gives | Costs |
|---|---|---|---|
| Visier `optic` | `kimme` | fastest to raise | coarser aim |
| | `punkt` red dot | steadier, clear view | slightly slower |
| | `ring` holographic | steadiest at automatic fire | slower |
| | `prisma3` 3x | magnification | narrow view, slower |
| | `stufe6` 1x and 6x, mouse wheel switches | both ranges | slow |
| | `fern8` 8x | longest reach | slowest, bad up close |
| Zweitvisier `canted` | `schraeg`, mouse wheel switches | 1x next to a scope | weight |
| Mündung `muzzle` | `daempfer` / `bremse` / `kompensator` | silent / less climb / less drift | range / hip spread / slower |
| Lauf `barrel` | `kurz` / `lang` | handling / range | range / handling |
| Vorderschaft `under` | `griff_senkrecht` / `griff_schraeg` / `zweibein` | climb / raise time / steady aim | sprint-out / hip spread / mobility |
| Seitenschiene `side` | `laser` / `lampe` | hip spread / light, sprint-out | visible beam / mobility |
| Magazin `magazine` | `gross` / `schnell` | rounds (`big`) / reload | reload, mobility / reserve |
| Schulterstütze `stock` | `leicht` / `schwer` | handling / recoil | recoil / handling |

| Weapon | Does not take | Sizes (optic, muzzle, side) | Factory fit |
|---|---|---|---|
| falk7 | fern8 | rail, m, rail | punkt |
| wespe9 | stufe6 fern8 schraeg bremse zweibein | rail, s, rail | kimme |
| brecher12 | prisma3 stufe6 fern8 schraeg zweibein schnell | rail, l, rail | kimme |
| lanze338 | punkt ring griff_* lampe | rail, l, rail | fern8 zweibein |
| amboss6 | stufe6 fern8 | rail, m, rail | kimme zweibein |
| dorn45 | all but kimme punkt daempfer kompensator lang laser lampe gross schnell | mini, s, mini | kimme |
| keiler762 | stufe6 fern8 | rail, m, rail | kimme |
| natter57 | all but kimme punkt ring daempfer kompensator kurz lang laser lampe gross schnell | rail, s, rail | ring |
| marder308 | nothing | rail, m, rail | prisma3 |
| hammer44 | all but kimme punkt bremse kompensator kurz lang laser lampe schnell | mini, l, mini | kimme |

**Sizes in one file.** Where sizes differ, the GLB holds one empty per size: `fit_s fit_m fit_l` for muzzle devices (9 mm class; 5.56 and 7.62; .338, 12 gauge and .44), `fit_rail fit_mini` for `punkt`, `laser` and `lampe`. All nodes inside end in the size: `muzzle_s`, `aim_mini`, `reticle_mini`. The code keeps one and drops the ending. Same textures for all sizes.

### Nodes of an attachment
Origin = the point that sits on the socket. Pivots are empties here too.

| Attachment | Nodes |
|---|---|
| 1x sights | `housing`, `lens_front`, `lens_rear` (material `glass`), `reticle` (one flat mesh filling the window, facing +Z, material `reticle`), `aim` (on the optical axis, 0.1 m behind) |
| scopes | the same, plus `tube` (everything but the eyepiece; hidden while aiming), `ocular` (short black eyepiece ring, stays), `reticle` in the eyepiece, `aim` at the eye relief: 0.07 m for `prisma3`, 0.09 m for the others. The code adds the black surroundings when there is no `shade` mesh |
| `kimme` | `flip_rear` and `aim` at the origin; `front` > `flip_front` for the front rail. Pivot at the hinge, upright in rest position. `punkt` and `ring` fold both down |
| `schraeg` | the whole sight turned by -45 degrees about Z in a parent node, `aim` inside it. The code rolls the gun by itself |
| muzzle devices, barrels | `muzzle` at the front end; barrels also `sock_muzzle` |
| grips | `hand_l` where the palm closes; stocks: `butt` |
| `zweibein` | `leg_l`, `leg_r`, folded in rest position, pivots at the hinge |
| `laser`, `lampe` | `beam` where the light leaves, -Z along the beam |

### State of 26 Dec: all finished
- `kurz lang gross` are made at run time from the weapon's own `std_barrel` and `std_magazine` (`derive.js`, one line of numbers per gun). They keep textures and finishes and cost no download. A file announced in `arms/<id>/parts.js` still wins.
- `leicht schwer schnell` are shared models. `seat` in an attachment's `index.js` corrects place, angle and size per gun; `keeps: true` leaves the standard part visible.
- Laser dot, beam and lamp cone: `emitters.js`, called from `src/weapons/index.js`. One spot light exists from the start (not on phones). Action `light` (L) switches them.
- Look at any fit: `tools/attachments/fits.mjs` (contact sheet), `ingame.mjs`, `loadout.mjs`. After a changed model run `node tools/arms/grips.mjs`.

### Finishes
`werk` (as made, signs of use), `sand` (sand-coloured paint over it, chipped at edges and grips), `salz` (bleached and rusted by sea air). Every gun has all three. Only maps that differ get own files: `color.sand.webp`, `orm.salz.webp`. Shared attachments keep their colour.

## 6. Code

Announce finished files. Without this the stand-in stays, and nothing missing is ever requested.

```js
// src/weapons/arms/falk7/index.js
export default { model: true, third: true, sets: { main: 4096 },        // sets: longest edge per texture set
  view: { hip: [0.105, -0.155, -0.31] },                               // optional corrections of data.js
  create(weapon, ctx) { return { update(dt, s) {}, dispose() {} }; } }; // optional
// src/weapons/arms/falk7/parts.js
export default { kurz: { third: true }, lang: { third: true }, gross: {}, schnell: {}, leicht: {}, schwer: {} };
// src/weapons/arms/falk7/finishes.js
export default { sand: { main: ['color', 'orm'] }, salz: { main: ['color', 'orm'] } };
// src/weapons/attachments/punkt/index.js
import { createOptic, DRAW } from '../optic.js';
export default { model: true, third: true, sets: { main: 2048 },
  create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.punkt, extent: 0.005, color: 0xff2a14, gain: 6 }) };
// src/weapons/arms/falk7/anim.js, see hooks.js
export function create(weapons, ctx) { return { phases: (kind) => undefined, update(dt) { return false; }, on(name, a, b) {} }; }
```

- `create(part, ctx)` of an attachment: `part.find('leg_l')` gives a node by its plain name, `part.view` is `first` or `menu`. `update(dt, s)` gets `s.ads` 0..1, `s.active` (this sight is in use), `s.mag`, `s.on`. No allocation in it.
- Reticles stand at infinity (`src/weapons/attachments/optic.js`). `extent` is an angle in the world: 0.001 is 10 cm at 100 m. Own marks: a `draw(g, n)` that paints white on a canvas; use `size: 1024` for scopes. Do not write another reticle shader.
- While looking through a scope with magnification only the scope is drawn. `weapons.rig.scoped` is true then: **arms and hands must hide too.**
- Magnification zooms the whole picture. No second render of the world.
- **Never add or remove a light, or change what makes a shader different, after loading.** `lampe` needs a light that always exists at intensity 0; the owner of `lampe` agrees that with the world lights and measures the cost. `laser`: a thin additive mesh and a spot at the hit point, no light.
- `anim.js`: `update` replaces reload.js while the gun is in hand; return `false` to leave a frame to it. Move only `rig.parts.*`, `rig.hands.*` and `rig.layers.action`, always as an offset from the rest pose. Times and rounds belong to `machine.js`.
- `ads.js`: put `rig.model.local.aim.pos` on the camera axis. Read it every frame, it moves when the sight changes. Do not touch `rig.cant`.

### For soldiers and menus
```js
import { buildWeapon } from '../weapons/attachments/index.js';
const w = await buildWeapon(ctx, 'falk7', { attachments: ['ring', 'daempfer'], finish: 'sand', view: 'third' }); // or 'menu', full detail
hand.add(w.root); w.points();            // { hand_r, hand_l, muzzle, butt } in model space
await w.equip(['punkt']); await w.setFinish('werk'); w.anchor('muzzle'); w.dispose();
```
Leave `attachments` out for the factory fit; soldiers use that. Geometry and textures are shared between copies.
- `src/characters/weaponProp.js`: replace its loader with `buildWeapon(..., { view: 'third' })`. The old path `models/weapons/<id>.glb` is no longer used.
- `src/ui/loadout`: build with `view: 'menu'` and call `equip` and `setFinish`. Category names and texts: `CATEGORIES`, `ATTACHMENTS[a].plus` and `.minus`, `FINISHES`, `WEAPONS[id].name` and `.class` from `src/weapons/data.js`. Up to 21 attachments per gun: show one category at a time.
- Until then the present loadout screen works with the stand-ins (`att_<id>` nodes).

### Saving
`settings.loadout = { primary, secondary, attachments: { <gun>: [ids] }, finish: { <gun>: id } }`. Write it through `ui.prefs.commit`. `settings:changed` applies attachments and finish at once, also in the pause menu; other guns come with the next start. Old ids are translated. No entry means factory fit, an empty list means open sights.

Events: `weapon:sight {weapon, sight, mag}`. Input action `sight` switches like the wheel once someone binds a key to it.

## 7. Check before you report

1. `node src/weapons/tests/check-glb.mjs <id>`: nodes, sizes, budgets, pictures. No `FAIL`.
2. `node --test src/weapons/tests/*.test.mjs`
3. Pictures through `tools/test/heavy.sh node tools/test/shot.mjs <out> --q "autostart=1&noai=1&weapon=<id>" --js "__ARA.weapons.debug.freeze({ weapon:'<id>', attachments:['punkt'], ads:1 })"`. Look at hip, aiming, reload (`action:'reload', kind:'empty', t:0.4`), and every attachment that fits. `errors` must be empty.
4. Judge it as a customer at 4K: would this pass next to a current military shooter? Improve at least twice.

What the real types do (for orientation, never copy a maker's shape one to one): falk7 short-stroke or direct gas carbine, rotating bolt; wespe9 roller-delayed, charging handle on the left above the handguard; brecher12 tube magazine, pump; lanze338 three-lug bolt, chassis stock; amboss6 belt from a box on the left, feed cover; dorn45 tilting barrel, hammer or striker; keiler762 long-stroke piston, side-mounted lever, curved steel magazine, stamped or milled receiver; natter57 bullpup with the magazine flat on top, cases fall down; marder308 like falk7 but larger; hammer44 double action, cylinder swings out to the left, six cases are thrown out together.
