# Trees of the wide landscape

Runtime: `src/map/vista/trees.js`. Assets: `public/vista/trees/`. Everything can be rebuilt; `W` is any empty work folder.

```sh
export POLYHAVEN=<raw Poly Haven folder> ENCODER=<path of the npm package ktx2-encoder>   # MIT, encodes UASTC in WebAssembly
node cards.mjs $W          # 1. leaf card atlas from scanned twigs: albedo + coverage, normal + occlusion + leaf share
node grow.mjs $W           # 2. trees.bin: plants made of cards and round wood, near and middle version, openness to sun and sky per vertex
node impostors.mjs $W      # 3. pictures of every plant from 8 sides and of groves, far.json
node pack.mjs $W           # 4. *.ktx2
node preview.mjs $W out --lineup --view near:0,2.2,6:0,5,-30   # pictures without the game
```

`cards.mjs W none` and `impostors.mjs W none` only pack what was rendered before. `contact.mjs` shows the raw scans.
A new kind of plant needs an entry in `PLANTS` (grow), a row in `SHOTS` (impostors) and a line in `LOOK` (trees.js).
