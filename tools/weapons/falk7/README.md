# Falk 7

`falk7.py` puts the gun together: `receiver.py` (receivers, controls, bolt group), `front.py` (handguard, gas system, barrel, flash hider), `furniture.py` (grip, stock, magazine). Shared measures: `dims.py`.
Build: `tools/weapons/kit/run.sh tools/weapons/falk7/falk7.py [mesh uv bake paint glb look]`.

## For the parts and movements

- **Barrels** `kurz`, `lang`: `std_barrel` is the whole barrel from `sock_barrel` (y 161) to the thread; `std_muzzle` is separate. Keep a journal of radius 9.6 under the gas block at y 384 to 410, or it floats. The handguard ends at y 490, so a short barrel needs its shoulder at y 505 or more. Thread: radius 6.35, 15.5 long.
- **Stocks** `leicht`, `schwer`: `std_stock` holds buffer tube, castle nut, body and pad. `sock_stock` is the back of the end plate (y -55.5), on the bore; the end plate and its ring stay. Tube radius 14.8, castle nut 18.6.
- **Magazines** `gross`, `schnell`: `sock_mag` is the middle of the well at z 40. The well is 23.6 x 64.4 inside; the body may grow to 26 x 64.4 below z 13. Lips at z 76. Curve: straight to z 18, then radius 400 forward (`furniture.magazine`).
- **Travel** (mm): bolt 88 back, charging handle 80 back, trigger 8 to 10 degrees, selector turns about X (rest: automatic, lever pointing to the muzzle; 90 degrees up is single, 180 back is safe), bolt catch pivot on its pin along Y, release 2 to the left, dust cover rests open and closes by turning 170 degrees about its rod (Y axis in the script, Z in the game).
- The soldiers' file joins barrel and stock with the body (`light` in `falk7.py`).
- `split()` in `dims.py` gives inside walls their own low texel density. Always look at the px per mm that `uv` prints.
- **Few triangles** (at most 32,000 for the first-person file): `tools/weapons/leanparts.py` replaces the kit's bevel, pin, screw, socket and rail; the step `glb` then runs `tools/weapons/lean.mjs`, which spreads the same small error over the whole gun. Textures are baked from the fine shape and stay the same.
- Build in a folder of your own with `OUT_DIR=<folder>` set for all steps, look at it, then move model and textures into `public/` together. A model with the textures of another build looks torn.
- Under the flash hider the barrel is a plain cylinder with thread ribs in the normal map. Magazine numbers count what is left: 10 at the top, 30 at the bottom.
