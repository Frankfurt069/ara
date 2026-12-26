import sys,os; H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
from palette import *
r=lambda *c:'| '+' | '.join(map(str,c))+' |\n'
s='''# Colours and surfaces of the four operators
Binding for clothing, carrier, belt and head gear. The table lives in `palette.py` (python) and `palette.json` (anything else); picture: `palette.png`. Change a value THERE, then `python -I palette.py; python -I mkmd.py`.
All hex values are sRGB, clean cloth, mean colour. Folds, dirt and wear come on top (they darken by about 10 %).

## The idea
- **f = own team**: warm, light, green and brown (ranger green, coyote, sand). **a = Salzwacht**: cold and dark (black, dark grey), ochre. At 40 m only two things count: light and warm against dark and cold, and the accent (blue / ochre). So do not paint enemy gear lighter than `4A4B4A`, and own gear not darker than `3E4034` over large areas (small black plastic is fine).
- The accent is the only saturated colour. Clothing has it as a band on both upper arms (in the sleeve texture). Gear: at most one more small spot (helmet band or marker strip).
- One man never wears one single tone: jersey, sleeves, trousers, carrier and pouches differ by at least one step.
- No pure black (`1A` is the darkest) and no pure white. No flags, no letters of real units, no brand names, no skulls. Own signs: thin bars, numbers 1 to 4, colour `patch_mark`.

## How to use it
1. Paint your part however you like, in colour or grey, only light and dark counts (stitches, scratches, weave).
2. Save an 8 bit grey `<set>_id.png`, value = slot number, hard borders, png.
3. `<venv>/bin/python -I tint.py ids=vest_id.png detail=vest_color.png orm=vest_orm.png normal=vest_normal.png out=<dir>` writes `<set>_color_<operator><team>.png` for all eight; `fix=1` also moves the roughness into the range of the slot. Options `ops= teams= dirt=0..1 wear=0..1`. Slot 40 keeps your own colour (skin, eyes). Or `from tint import tint`.
4. Colour maps have no baked light. Occlusion goes into R of the orm (R occlusion, G roughness, B metal). Normal maps: green up. Skin: metal .4 in the orm marks skin for the shader of the game.

## Roughness
Matte cloth never below .80, so that it does not look like plastic. What makes the figure rich is the DIFFERENCE between neighbours: cordura .86, webbing .77, polymer .5, painted metal .5, lens .08.
Worn rims of polymer: lighter and .10 rougher. Greasy spots (grip, chin strap, holster mouth): .10 smoother. Dust: roughness .95. Weave in the normal map: jersey 1 mm rib, ripstop 5 mm grid, cordura 1.2 mm threads, webbing 25 mm wide with cross ribs of 1.5 mm.

'''
s+=r('Slot','Name','Roughness','Metal','For')+r(*['---']*5)
for k,v in SLOTS.items(): s+=r(k,v[0],f'{v[1]:.2f}..{v[2]:.2f}' if v[2] else '-',v[3],v[4])
s+='\n## Colours\n'+r('Slot',*[f'{t}{o} {OPS[o]}' for t in 'fa' for o in OPS])+r(*['---']*9)
for n in COL['f'][1]: s+=r(n,*[COL[t][o][n] for t in 'fa' for o in OPS])
for i,n in enumerate(('camo ground','camo fields','camo branches','camo cracks','camo chips')): s+=r(n,*[CAMO[t][o][i] for t in 'fa' for o in OPS])
s+=r('sleeves / trousers',*['%s / %s'%(WEAR[o]['sleeves'],WEAR[o]['trousers']) for t in 'fa' for o in OPS])
s+=f"\nDust f `{DUST['f']}`, a `{DUST['a']}`; mud `{MUD}`; wet or greasy cloth = colour x {SWEAT}, roughness -.12.\n"
open(H+'/PALETTE.md','w').write(s)
