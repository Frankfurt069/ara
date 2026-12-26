# Weapon kit

Shared Blender kit for every weapon, part and attachment. It turns a short Python script into the files docs/ARSENAL.md asks for: `<id>.glb`, `<id>.tp.glb` and the texture set in 4K, 2K and 1K, in three finishes.
Code: `tools/weapons/kit/`. Do not edit it from a weapon task; put wishes into your notes. Finished example: `tools/weapons/kit/sample.py`.

## Start

```python
# tools/weapons/falk7/falk7.py
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
def build(m):
    m.node('body'); m.node('bolt', (0, 30, 60), 'body')
    side = rnd([(-40, 45), (-40, 78), (94, 78), (94, 45)], 3)                     # (y, z) outline, corners rounded
    o = prism(side, 'x', -15, 15)
    o = cut(o, cyl(-60, 120, 11.2, 'y', (0, 0, 60)))                              # boolean
    r = m.add('body', bevel(o, 0.55), 'anodised', wear=1.1)                       # bevel LAST, then add
    m.add('body', rail(-38, 93, 84.5), 'anodised', wear=1.3, dens=1.2)
    m.add('body', screw((-15, 80, 52), (-1, 0, 0), 3, 1.6, 'torx'), 'steel')
    m.mark(marks.text('FALK 7', 3.2), (-15, 40, 55), (-1, 0, 0), on=r)            # engraved
    m.sock('sock_optic', (0, 40, 84.5), 'body')
M = Model('falk7')                                                                # kind='attachment', size=2048 for attachments
if __name__ == '__main__': M.run(build)
```
```
tools/weapons/kit/run.sh tools/weapons/falk7/falk7.py mesh clay          # shape, seconds: repeat this until the shape is right
tools/weapons/kit/run.sh tools/weapons/falk7/falk7.py                    # everything: mesh uv bake paint glb look
tools/weapons/kit/run.sh tools/weapons/falk7/falk7.py paint:sand paint:salz
tools/weapons/kit/run.sh tools/weapons/falk7/falk7.py look --views "macro,fp" --finish sand
```
Finishes write `color` and `orm`: announce `{ sand: { main: ['color', 'orm'] }, salz: { main: ['color', 'orm'] } }`. `--normal 1` adds an own normal map; that costs about 3 MB per finish.
`run.sh` takes a slot of `heavy.sh` for each step by itself; do not wrap it again. Results between steps lie in `work/arsenal/kit-out/<id>-<set>/`, pictures in `look/` there.
After `mesh` changed, run `uv bake paint glb` again. When only materials, colours, wear, marks or patterns changed, `mesh paint` is enough. A new or removed piece needs all steps.

## Space

Script: **millimetres, x right, y forward to the muzzle, z up**, origin in the palm on the grip. The export turns this into metres, -Z forward, +Y up.
Outlines are 2D lists. In `prism(outline, axis, a, b)` they mean (y, z) for `'x'`, (x, z) for `'y'`, (x, y) for `'z'`.
`rail(...)`: `z` is the top of the lands. Line of sight is z + 38, on small pistol sights z + 17.

## Shapes (`geo.py`)

| Function | Use |
|---|---|
| `rnd(pts, r)`, `rect`, `slant`, `circle`, `superellipse`, `arc`, `mirror(half)`, `band(path, th)`, `smooth2(pts)` | outlines |
| `prism(outline, axis, a, b)`, `plate(..., bev, holes=[...])` | flat parts |
| `lathe([(along, radius)...], n, at, axis, r=.4)`, `tube`, `cyl(a, b, r, axis, at, c=chamfer)` | turned parts; `r` rounds the profile, `wob(i, n, along)` makes flutes. 64 to 96 sides for barrels |
| `loft(rings)`, `sweep(outline, path)`, `rod(path, r)` | free forms, wires, tubes |
| `cut(o, *cutters)`, `union(o, *others)` | booleans; `join([...])` many cutters into one, much faster |
| `bevel(o, w, seg=2, ang=35)` | edges. 0.3 to 0.8 mm on metal, 1 to 2 with `seg=3` on polymer |
| `move turn orient copy flipx bend subdiv` | place and deform |

- A bevel wider than about 40 % of the shallowest step cannot fit, nor one wider than the corner radius of a hole. The kit warns; use a smaller value or a deeper step.
- Never let two faces lie in one plane: sink parts at least 0.3 mm into each other. Buried faces are removed by themselves.
- What stays hard after the bevel is rounded in the normal map (`edge=0.3` mm).

## Parts (`parts.py`)

`rail` `slots_y` `slot_cutters` `recess_cutters` `vent_cutters` `shell` (handguards) · `screw` (hex torx slot cross spanner; cap button flat) `pin` `rollpin` `nut` `qd` · `knurl` (real diamonds or straight) `gear` (coarse ribs, turrets, barrel nuts) `thread` (real helix) `spring` · `cartridge(kind)` (`556 762x39 762x51 338 9 46 44`) returns case, bullet, primer; `shotshell` returns hull, head, primer · `grip(sections)` `trigger` `guard` `lens` (material `glass`).

## `m.add(node, object, material, ...)`

Materials: `anodised anodised_grey anodised_bronze phosphate nitride blued steel steel_dark aluminium chrome brass copper coat polymer rubber wood paint`. `coat`, `polymer`, `rubber`, `paint` take `color=(r, g, b)`, linear. Special, without texture: `glass reticle shade led_red led_green`.

| Option | Meaning |
|---|---|
| `wear` | 0 new, 1 used, 2 battered. Give handled parts 1.3 to 1.6: charging handle, selector, rail, magazine lips |
| `dens` | texel density compared with the model. Sights and receiver top 1.3 to 1.6, inside of the handguard 0.4 |
| `brush` | tool marks: `'x' 'y' 'z'` straight, `'rx' 'ry' 'rz'` turned round that axis. Use it on every bolt, pin and barrel |
| `twin='name'` | same shape shares one piece of the texture: screws, belt links, cartridges |
| `tp=False` | not in the soldiers' file: springs, screws, everything inside |
| `smooth` | edges sharper than this angle stay hard (50) |
| `dirt`, `rough`, `paint=False` | dust in corners, roughness offset, no sand paint on this part |

`both(node, obj, mat)` adds the part and its mirror image. `add` returns a piece:
`p.pattern('stipple', outline, 'x', depth=.3, border=1, side=-1)`. Kinds: `stipple checker ribs dots cubes knurl`. `cubes` is ARA's own grip surface. Without an outline it covers the piece. Axis `'ry'` wraps round a tube.

`m.mark(art, at, normal, up, kind)`: `engrave` (with `color` = paint filled), `emboss`, `laser` (bright on anodised), `print`. `wrap=radius` on tubes, `on=piece` keeps it off neighbours. Art: `marks.text('LINE\nLINE', height)`, `marks.crystal(size)` (ARA's sign), `marks.symbol('safe one burst auto arrow lock ...')`, `marks.code(size, seed)`, `marks.ticks`, `marks.stripe`, `marks.lines(own paths)`. **Own names only: no makers, no real proof marks.**

## Nodes, files, sets

- `m.node(name, pivot, parent)`, `m.sock(name, at, parent, rot)`. `sock_side` turns itself. All positions are in gun space, never relative to the parent. Meshes become `<node>_mesh` below the empty, as the arsenal demands.
- Known moving nodes (`bolt magazine trigger ...`) are baked alone, so that no shadow sticks to them. Others: `moves=True`.
- Several files with one texture set: `m.file('parts/lang')`, then nodes and pieces for that file. Barrels, magazines and stocks made by another agent: `Model('falk7', set='parts', size=2048, work=...)` and announce the set in `sets`. Files without pieces are not written, so the main gun stays untouched.
- `.tp.glb`: thinned to the budget by itself, same UVs. Check it; `glb --tp 4000` changes the limit.

## Few triangles

First-person guns should stay below 32,000 triangles. `from leanparts import *` after `from kit import *` (economical bevel, pin, screw, qd, rail) and `lean(m)` after the step `glb`, as in `tools/weapons/falk7/falk7.py`. `lean.mjs` simplifies every loose part with the same error; factors keep round parts near the eye finer: `lean(m, std_muzzle_mesh=.2)`.

## See it in three.js

`tools/test/heavy.sh node tools/weapons/kit/view.mjs <folder with the glb and tex/> <file.glb> <outDir> --views hero,fp --res 4k --finish sand` draws the packed files with the plain material of the game, before anything is announced. `swatches.py` shows every material and relief pattern side by side, `partsheet.py` every ready part. `turn:12` renders a turntable (sheet and animated WebP).

## Check the numbers

`mesh` prints triangles per node and the largest pieces. `uv` prints px per mm: aim for 7 on a gun. `bake` must not warn about overlapping UVs. Then run the validator of the arsenal, and look at the gun in the game with `shot.mjs`.
Time on this machine, sample part with 67,000 triangles at 4K: mesh 4 s, uv 25 s, bake 90 s, paint 27 s per finish, one picture 40 s. `bake --quick x` works at a quarter of the size for tries; repeat it in full before you deliver.

## How the textures are made

- Position, normal and tangents per texel come from an exact rasteriser; shadows, hollows and edge thickness from Cycles; hard edges are rounded by their true distance.
- Every layer is projected in 3D, so there are no seams. Wear: edges get polished first, then the coating breaks and shows metal. Finger marks, oil, scuffs and scratches vary the roughness.
- Normal maps are OpenGL (+Y). **The GLB carries tangents** and must keep them: the weapon material uses `normalScale (1, 1)`, and three.js would read the green channel upside down without tangents.
- Do not run other compressors over the files: `pack.mjs` keeps 16-bit positions and UVs, 12-bit normals.
