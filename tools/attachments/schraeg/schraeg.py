"""Schraegvisier: the small reflex sight on a 45 degree arm that clamps the rail."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
def build(m):
    m.node('base', moves=False); foot(m, 'base', -15, 15, 6.0, lever=False, bolts=(0,), sfx='c')
    A = rot('Y', 45); M4 = Matrix.Translation((24, 0, 12)) @ A; R = [list(r)[:3] for r in A.to_3x3()]
    m.node('tilt', (24, 0, 12), rot=A.to_3x3())
    for n in ('housing', 'lens_front', 'reticle'): m.node(n, (24, 0, 12), 'tilt', rot=A.to_3x3(), moves=n != 'housing')
    p = M4 @ Vector((0, -160, 17)); m.node('aim', tuple(p), 'tilt', rot=A.to_3x3())
    arm = prism(rnd([(-13.4, 5.2), (-8, 8.4), (8, 8.6), (13.5, 21.0), (15.6, 19.2), (31.8, 3.0), (34.2, 0.8), (31.6, -1.6), (27.0, -1.0), (18.0, 5.2)], [1, 4, 6, 1, .5, .5, 1, 2, 4, 4]), 'y', -14, 16); arm = cut(arm, prism(rnd([(-7, 8.6), (-7, 20), (9, 20), (9, 8.6)], 0.1), 'z', 50, 51)) if False else arm
    arm = cut(arm, cyl(-20, 20, 4.4, 'y', (17.2, 0, 10.4), 28)); ar = m.add('base', bevel(arm, 0.6, 2), 'anodised', wear=1.3, label='arm')
    for y in (-9, 11): m.add('base', screw((-4, y, 8.0), (0, 0, 1), 2.4, 1.4, 'torx'), 'steel', wear=1.3, dens=1.2, tp=False, twin='arm')
    mini(m, '', M=M4); m.mark(marks.text('45', 2.6), (4.5, 1, 8.4), (0, 0, 1), up=(0, 1, 0), kind='engrave', color=IVORY, on=ar)
M = Model('schraeg', kind='attachment', size=2048, density=8)
if __name__ == '__main__': M.run(build)
