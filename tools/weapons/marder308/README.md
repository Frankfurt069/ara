# Marder 308

`marder308.py` puts the gun together: `receiver.py` (upper receiver, dust cover, bolt carrier, charging handle), `lower.py` (lower receiver, controls), `front.py` (free-float tube, gas system, barrel, muzzle device), `furniture.py` (grip, stock, magazine). Shared measures: `dims.py`.
Build: `tools/weapons/kit/run.sh tools/weapons/marder308/marder308.py [mesh uv bake paint glb look]`.
Look: titanium-grey receivers and tube, bright fluted stainless barrel, black polymer, polished bolt carrier.

## For the parts and movements

- **Barrels** `kurz`, `lang`: `std_barrel` is the whole barrel from `sock_barrel` (y 184) to the thread. Keep a journal of radius 11.1 at y 449 to 484, or the gas block floats. The tube ends at y 540, so a short barrel needs its shoulder at y 556 or more. Keep the radius below 13.6 inside the nut (y 184 to 214) and below 15 elsewhere. Thread: radius 7.9, 16 long.
- **Stocks** `leicht`, `schwer`: `std_stock` holds buffer tube, sleeve, body, cheek rest and pad. `sock_stock` is the back of the end plate (y -56.6) on the bore; the end plate stays. Tube radius 14.8. The charging handle comes back to y -150 at z 102.8 and above: nothing may stand higher than z 102 in front of that.
- **Magazines** `gross`, `schnell`: `sock_mag` is the middle of the well at z 40. The well is 24.8 x 77.4 inside, its mouth lies at z 7 (front) to 15 (rear). Lips at z 76. The body may grow to 28 x 82 below the mouth.
- **Travel** (mm): bolt 98 back, charging handle 90 back, trigger 6 to 8 degrees, selector turns about X (rest: ready to fire, lever to the muzzle; 180 degrees back is safe), bolt catch about its rod along Y, release 2 to the left, dust cover rests open and closes by turning about 170 degrees round its rod (Y axis in the script, Z in the game).
- The cheek rest (`cheek_rest`, `cheek_pad`) belongs to `std_stock` and does not move in the game.
- The soldiers' file joins barrel and stock with the body (`light` in `marder308.py`).
- First-person file: at most 32,000 triangles. `lathe`, `cyl`, `screw`, `pin` in `dims.py` are lean; cut windows and grooves after `bevel` (the painted rounding does their edges); `split_y` keeps long faces with many openings clean. Factors for `lean` stand at the end of `marder308.py`.
- `part()` in `dims.py` gives inside walls their own low texel density.

Soldier file: labels in `SMALL` (marder308.py) are left out there. Keep the default `glb` limit: with `--tp 5950` the thinning tears holes and ends above 6000. After `cut()` on a flat face with many openings use `carve()` (dims.py), otherwise openings are closed again.
