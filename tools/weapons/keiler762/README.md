# Keiler 762

`keiler762.py` puts the gun together: `receiver.py` (receiver, cover, bolt group, controls), `front.py` (sights, handguards, gas system, barrel, brake), `furniture.py` (grip, stock, magazine). Shared measures: `dims.py`.
Build: `tools/weapons/kit/run.sh tools/weapons/keiler762/keiler762.py [mesh uv bake paint glb look]`.

## For the parts and movements (mm, gun space)

- **Travel:** `bolt` (carrier, piston, handle in one) 92 back, no hold-open on this type. `trigger` 8 to 10 degrees. `safety` (long lever right, thumb lever left, one shaft) rests on automatic; safe is front end up about 14 degrees, single shot about 10 down. `release` turns forward 12 degrees. `magazine` rocks out: bottom forward about 25 degrees round its upper front edge (y 157, z 66), then down.
- **Barrels** `kurz`, `lang`: `std_barrel` starts in the trunnion (y 170) and also carries cleaning rod and lug band. Keep a journal of radius 9 at y 379 to 413 under the gas block; the shoulder of a short barrel needs y 425 or more. Thread radius 7, 15 long.
- **Muzzle:** detent and collar belong to the barrel, so nothing gapes without `std_muzzle`.
- **Stocks:** `std_stock` holds wood, tang strap and pad. The receiver end is 34 wide, z 32 to 84, at y -64 (`sock_stock`, on the bore); a new stock must cover it.
- **Magazines:** `furniture.magazine(m, length, node)` builds other lengths. Body 25.8 x 66, straight to z 32, then radius 238 forward. Opening 27.4 x 69.
- **Sights:** own tangent sight and front post (`sight`), line of sight z 130, 13 above the rail (z 117).
- `Keiler._buried` keeps insides that were split off counted as closed; the soldiers' file joins everything fixed into `body`.
