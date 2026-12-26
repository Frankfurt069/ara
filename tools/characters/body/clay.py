"""Quick pictures of the bare shapes: run.sh clay.py <out dir> [ids]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bodies import *; from mhlib import *
out = sys.argv[1]; ids = sys.argv[2] if len(sys.argv) > 2 else 'abc'; os.makedirs(out, exist_ok=True)
for i in ids:
    reset(); h = Human(BODIES[i]); rig = h.armature(); top = h.co[:13380, 2].max(); J = lambda n: rig.data.bones[n].head_local
    print(i, 'height %.3f' % (top - h.lift), 'shoulder %.3f' % (J('upperarm_r').x - J('upperarm_l').x), 'neck z %.3f' % J('neck_01').z, 'head z %.3f' % J('head').z, 'hand', tuple(round(x, 3) for x in J('hand_r')), 'thigh %.3f' % J('thigh_r').z)
    b = h.mesh('body', ['body']); e = h.fitted('eyes', 'makehuman/makehuman/data/eyes/high-poly/high-poly.mhclo', lambda u, v: not (u > .87 and v < .14))
    m = b.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2; b.data.materials.append(material('skin', (.55, .36, .28), .5)); e.data.materials.append(material('eye', (.7, .7, .7), .2))
    ang = [0, 40, 90] if 'q' not in sys.argv else [25]
    for a in ang: preview(f'{out}/{i}_{a}.png', target=(0, .02, top - .14), dist=1.25, yaw=a, height=top - .13, size=(520, 640), lens=85, samples=12)
    preview(f'{out}/{i}_full.png', target=(0, 0, .95), dist=5, yaw=20, size=(420, 640), samples=8)
