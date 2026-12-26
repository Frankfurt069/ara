# Muzzle flames, hits, blood, cases

Files: `src/fx/effects/gunfire.js`, `src/fx/effects/impacts.js`, `src/fx/assets/{base_decals,muzzle,dust}.*`.

No outside pictures, models or code. Everything is made in this project:
- Bullet marks, blood marks and muzzle flames: noise and height fields, `python -I src/fx/tools/bake_impacts.py src/fx/assets`.
- Dust puffs: cut from the blast simulation of the frag grenade (see frag-fx.md), `src/fx/tools/cut_dust.py`.
- Cases: turned outlines with the measures of common cartridges, built in code.
