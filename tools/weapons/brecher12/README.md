# Brecher 12

`brecher12.py` puts the gun together: `receiver.py` (receiver, trigger group, bolt, lifter, shell carrier, rear sight), `front.py` (barrel, shield, tube, clamp, pump, muzzle), `furniture.py` (grip, stock). Measures: `dims.py`. Build: `tools/weapons/kit/run.sh tools/weapons/brecher12/brecher12.py [mesh uv bake paint glb look]`.

## For parts and movements (mm, script space: y forward, z up)

- **Travel:** pump 95 back; bolt 95 back with it; safety 4 back along the slope (rest = ready, red dot open; back = safe); trigger about 8 degrees; `catch` (slide release) turns 6 degrees about X. `lifter` (extra node, not in the list of the arsenal, find it by name) turns up about 9 degrees about X at its rear pivot when the bolt goes forward or a shell is pushed in from below.
- **Loading:** port in the underside, y 114..204, width 24, z 29. Shells enter there and go forward into the tube (axis z 44). Six shells stand in the carrier on the left: y 57.6 + 25.1 i, x -31.5, brass up; they are part of `body`.
- **Barrels** `kurz`, `lang` replace `std_barrel` (from y 197 inside the receiver to the thread). Heat shield and clamp stay: radius at most 14.0 between y 234 and 568 and exactly 11.0 between y 586 and 622; shoulder at y 632 or more. Bore axis z 75, thread radius 11.4.
- **Magazine:** the standard cap (`std_magazine`) starts at y 622; the tube ends at y 630 inside it. `gross` is an own part (`parts/gross.glb`, `big_tube` in `front.py`, origin = `sock_mag`): coupling, tube with inspection slots, cap. It ends at y 666, because suppressors need the room from y 668 on. There is no `schnell`.
- **Stocks** `leicht`, `schwer`: `sock_stock` = rear face of the steel collar (y -60, z 62), a plate 34.8 wide from z 42 to 87.6. The wooden grip stays.
- **Sights:** the own ghost ring looks along z 114, optics along z 141. The rear ring (`std_optic`) disappears with an optic, the front blade stays.

`wood.py`: walnut figure for grip, stock and fore-end, on top of the kit veneer.

## Triangles

`thin.mjs` thins the finished first-person file from about 120,000 to 85,000 triangles with at most 0.07 mm of deviation; the open sights stay whole. The Lanze 338 uses it too. At 32,000 the ring sight, the muzzle and the receiver show corners and smears.
`--out <folder>` writes a build somewhere else (give it with `mesh`, the later steps remember it).
