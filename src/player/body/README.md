# Own body of the player

`ctx.player.body` (wired in `src/player/index.js`, updated after movement and camera): legs, hips, boots and lower vest when looking down, a full shadow with weapon. `?nobody=1` switches it off.

- `index.js` hangs the soldier's skeleton below the eye. `LEAN` per stance sets the trunk, `POSES` the free legs (slide, air, mantle, prone). The hips sink as far as the standing legs need. Looking down moves the body back, so that the cut edge of the vest stays outside the picture.
- `feet.js` steps: a foot that carries weight is fixed in the world, the other flies to where the body will be.
- `shape.js` cuts uniform, boots and gear of soldier "a" (`models/characters`) at load time below `TOP`, without arms. Improved soldiers show up here by themselves. `sunOnly()` makes a mesh that only the shadow pass draws.
- `camo.js` lays the pattern of the sleeves over a plain uniform; a uniform with an own pattern stays as it is.
- Cost: 3 draws, only while the legs can be in the picture; shadow about 5 200 triangles plus the light weapon model. Phones and "low": no shadow. Start level 2 and 3 on a computer: nothing.

Files: `node tools/characters/self/shadow.mjs` (shadow.glb, again after the soldier's outline changed), `python -I tools/characters/self/camo.py` (camo.webp).
Check: `tools/test/heavy.sh node tools/characters/self/shots.mjs <out> [stand,walk,slide]` pictures from the eye and from outside plus the slip of the standing foot; `TRACE=1` lists slipping frames.
