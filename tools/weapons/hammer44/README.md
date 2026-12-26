# Hammer 44

`hammer44.py` puts the gun together: `frame.py` (frame, crane, release latch, back strap), `front.py` (barrel group, front sight, barrel nut), `cylinder.py` (cylinder, ejector, cartridges), `furniture.py` (grip, hammer, trigger, rear sight). Shared measures: `dims.py`.
Build: `tools/weapons/kit/run.sh tools/weapons/hammer44/hammer44.py [mesh uv bake paint glb look]`. The script turns the wood grain along the grip.

Nodes: `body` > `crane` > `cylinder` > (`ejector`, `rounds` > `bullets`), `hammer`, `trigger`, `release`, `sight` (rear only), `std_optic` (filler screws), `std_barrel` (with front sight), `std_muzzle` (barrel nut).

## For the movements (axes of the game: +X right, +Y up, -Z forward)

- **Crane** opens 100 degrees to the left: `crane.rotation.z = +1.745`. The hinge is parallel to the bore, clearance to the frame is built in. Everything of the cylinder comes along.
- **Cylinder** turns 60 degrees about its Z per shot; the chamber at the top fires. Turn it only while the hammer goes back.
- **Hammer**: rest is down. Cocked: spur back and down, `hammer.rotation.x = +0.75`.
- **Trigger**: `rotation.x` about -0.35 (blade to the rear) for a double action pull.
- **Release latch** slides 3 mm forward. **Ejector** (star and rod) slides 24 mm to the rear (+Z), `rounds` go with it and then fall. Hide `bullets` for fired cases.
- A speed loader sits on `sock_mag` (rear face of the cylinder, child of it): six chambers on a circle of radius 13.9 mm, one at the top.

## For the barrels `kurz`, `lang`

- `front.barrel(m, node, end)` builds the whole group for another length: `end` is the shoulder of the thread (standard 206; below 180 the side flutes are left out). Seat at `sock_barrel` y 85, bore z 78. Every barrel brings its own front sight, top edge z 103, and needs `muzzle` and `sock_muzzle`.
- Thread for muzzle devices: radius 8, 10 long. The sockets for lamp and laser lie under the lug at y 126, slots at 116, 126 and 136; a short barrel must keep them (end 180 or more) or move `sock_side` in `data.js`.

Stainless and bright steel are painted at about 0.6 of their real brightness (`stainless`, `steel` in `hammer44.py`): the sunlit side turned white in the game.
At most 32,000 triangles in first person: `lean(...)` after the step `glb`, see tools/weapons/lean.mjs. Soldiers: `lean_tp(...)` right after it, 5,900 triangles; the kit's own thinning pulled the wood off the back strap and left a gap.
Build with `OUT_DIR=<folder>`, look at it, then move model and textures into `public/` together. A plain sleeve under the barrel nut stands in for the thread.
