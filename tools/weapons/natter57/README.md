# Natter 57

`natter57.py` puts the gun together: `chassis.py` (polymer body, grip, controls, bolt, folding front grip), `upper.py` (metal upper with the bridge, rails, cocking handle, barrel, flash hider), `magazine.py`. Shared measures: `dims.py`.
Build: `tools/weapons/kit/run.sh tools/weapons/natter57/natter57.py [mesh uv bake paint glb look]`. In `clay` and `look` add `--hide tp_mag`: that is the closed magazine for soldiers, it is not in the first-person file.

## For the parts, finishes and movements (mm, script axes)

- **Magazine** `gross`, `schnell`: `sock_mag` is the rear lower edge (0, -190, 88). Rests on the deck at z 84, 46 wide. The bridge leaves z 110.6 and 48.4 wide from y -27 to 62.6. The latch block starts at y -214. Out: tip the rear up about X by 6 to 8 degrees, then pull back and up; it has to slide out from under the bridge.
- `rounds`, `follower`, `mag_spring` are children of `std_magazine`. `src/weapons/arms/natter57/index.js` hides fired rounds from the front, moves the follower and stretches the springs. The clear shell is material `glass` and gets its smoky colour there.
- **Barrels** `kurz`, `lang`: from `sock_barrel` (y 138, bore z 66) to the shoulder y 186; radius 9.4 inside the ring nut up to y 149. Thread radius 6.35, 14 long.
- **Travel**: bolt 42 back; cocking handle `charge` 58 back, does not follow the bolt; trigger 8 to 10 degrees; `safety` turns about X (rest: automatic, lever to the muzzle; 90 degrees up is single, 180 is safe); `release` 3 back opens the magazine latch; `foregrip` turns about X by +90 degrees and lies under the barrel, `hand_l` is its child.
- Cases fall straight down out of the chute at `ejection`.
