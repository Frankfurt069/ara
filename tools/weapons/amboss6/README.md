# Amboss 6

`amboss6.py` puts the gun together: `receiver.py` (receiver, front block, trigger housing, bolt, charging handle, rear sight), `feed.py` (tray, cover, cover mechanism, belt, box), `front.py` (handguard, gas system, front sight, barrel, heat shield, carry handle, flash hider), `furniture.py` (grip, stock), `bipod.py` (own part file `parts/zweibein`). Measures and helpers: `dims.py`. Millimetres, x right, y to the muzzle, z up.
Build: `tools/weapons/kit/run.sh tools/weapons/amboss6/amboss6.py [mesh uv bake paint glb look]`.

`whole()` in `dims.py` repairs flat faces with several openings: the kit's triangulation filled some of them wrongly (black or missing areas); it names those it could not repair, all of them small or hidden. `Gun.add` runs it on every piece.

`LESS` in `amboss6.py` gives sides the shooter never sees up close fewer pixels (5.2 px per mm on average, 6 to 8 on cover, rail and sights). `Gun.run` joins barrel and stock with the body in the soldiers' file.
After `glb`, `thin.mjs` (also used by `dorn45.py`) brings the first-person file under 32,000 triangles: the same error in pixels from the player's views, less for parts named in `FINE`, `@x,y,z` for one loose part, `TOP=40` lists the parts. The bipod goes to 9,000.
Set `OUT_DIR` at EVERY step, `mesh` included, to build somewhere else than in `public/`; without it `mesh` already ties the output to the live folder.
Finishes: `paint:sand paint:salz`, announced in `src/weapons/arms/amboss6/finishes.js`.

## For the movements

Directions are those of this script; in the game y is -Z and z is +Y. Seen working in the game: cover, bipod legs (down, without spreading), folding sights, belt running out. The other values follow from the model and are not tried yet.

| Node | Rest | Travel |
|---|---|---|
| `cover` | closed | turns about X at its hinge in front, rear end up, about 75 degrees; in the game `rotation.x` NEGATIVE. Optic, second sight and rail are children and go with it. The inside is modelled |
| `belt` | rounds 0 to 2 on the tray and those inside the box are one mesh | children `round_3` .. `round_11` are single rounds with their link; round i moves to the place of round i-1. `index.js` does that after every shot and hides rounds when the belt runs out |
| `magazine` | box on its bracket | 12 back is blocked by nothing: it leaves downwards and forwards to the left. `std_magazine` is the box, `release` the tab at its back |
| `bolt` | closed (as the arsenal demands) | 105 back. The real gun waits with the bolt BACK and closes when firing: hold it 105 back while the cover is closed and rounds are left |
| `charge` | in front | 110 back along its slot, then forward again; the bolt stays behind |
| `trigger` | | 12 degrees |
| `safety` | automatic fire, levers forward | turns about X, 60 degrees down is safe |
| `sight` > `leaf_rear`, `leaf_front` | upright | +90 degrees about X folds both back. `index.js` does it when an optic is mounted |
| `handle` | folded to the left | turns about Y; about 95 degrees brings it upright |
| `leg_l`, `leg_r` (bipod; the meshes hang on `strut_l`, `strut_r` below them) | folded forward | -90 degrees about X in the game brings them down, then spread each by 18 degrees |

## For the parts

- **Barrels** `kurz`, `lang`: `std_barrel` starts in the front block (y 250, radius 15 up to y 286) and passes the handle block, two rings of the heat shield (inner radius 11.2) and the gas block: keep a journal of radius 10.4 at y 477 to 518. Heat shield, handle and front sight stay in `body`. Shoulder of a short barrel at y 560 or more, the legs of the bipod end at y 652. Thread radius 6.35, 14 long.
- **Boxes** `gross`, `schnell`: the belt comes out at x -58, z 38 to 48 (chimney 15.6 x 73 inside, middle y 194.6); keep that opening. Claws hold the bracket x ±16.6, z 38.6 to 43.4, y 146 to 236. Free space: y 144 to 250, down to about z -130.
- **Stocks** `leicht`, `schwer`: begin at the end plate, y -66; its outline is x ±21.4, z 42 to 100.
- Iron sights look along z 146, 18 above the rail; optics along z 166.
