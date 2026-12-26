"""Kimme und Korn: folding iron sights. Rear: ghost ring with windage drum; front: post between two protecting wings. Hinges at z = 9."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
HZ = 9.0
def base(m, node, front):
    foot(m, node, -10.5, 10.5, 5.2, w=13.4, waist=12.6, lever=False, sfx=node); d = -1 if front else 1
    for s in (-1, 1):                                                                    # ears that hold the hinge pin
        e = prism(rnd([(-7 , 4.6), (-6.2, HZ + 1.2), (-3, HZ + 4.2), (3, HZ + 4.2), (6.2, HZ + 1.2), (7, 4.6)], [0, 2, 3, 3, 2, 0]), 'x', s * 9.0, s * 12.4); m.add(node, bevel(e, 0.5, 2), 'anodised', wear=1.4, dens=1.2, label='ear')
        m.add(node, pin((s * 12.35, 0, HZ), (s, 0, 0), 2.6, 0.7), 'steel_dark', wear=1.4, brush='rx', dens=1.2, twin='hinge' + node)
    m.add(node, orient(knurl((0, 0, 0), (0, 0, 1), 3.0, 1.6, 1.0, 0.25, 0.35), (-13.0, 6.3 * d, 1.6), (-1, 0, 0)), 'phosphate', wear=1.4, dens=1.2, tp=False, label='catch')
def build(m):
    m.node('housing', moves=True); m.node('flip_rear', (0, 0, HZ), moves=True); m.node('aim', (0, -50, AX)); m.node('front', moves=True); m.node('flip_front', (0, 0, HZ), 'front', moves=True); R, F = 'flip_rear', 'flip_front'
    base(m, 'housing', False); base(m, 'front', True)
    # rear leaf: hinge barrel, two legs, head with the ring
    leg = rnd([(-8.6, HZ - 3.2), (-8.6, 22), (-6.4, 26.5), (-9.4, 31.0), (-9.4, 42.2), (-5.2, 47.4), (5.2, 47.4), (9.4, 42.2), (9.4, 31.0), (6.4, 26.5), (8.6, 22), (8.6, HZ - 3.2)], [1.2, 3, 2, 2, 2.4, 2.4, 2.4, 2.4, 2, 2, 3, 1.2], 5); o = prism(leg, 'y', -2.7, 2.7)
    o = cut(o, prism(rnd([(-5.8, 14.2), (-5.8, 20.6), (-3.8, 24.2), (3.8, 24.2), (5.8, 20.6), (5.8, 14.2)], 1.6), 'y', -5, 5), cyl(-5, 5, 7.75, 'y', (0, 0, AX), 56)); o = cut(o, box((0, 2.9, 20), (13.4, 1.2, 60)) ) if False else o
    a = m.add(R, bevel(o, 0.6, 2), 'anodised', wear=1.35, dens=1.3, label='leaf'); m.add(R, cyl(-8.85, 8.85, 3.6, 'x', (0, 0, HZ), 32, 0.4), 'anodised', wear=1.4, label='barrel')
    m.add(R, lathe([(-1.5, 6.1), (-1.7, 6.8), (-1.5, 7.5), (-0.9, 8.05), (1.6, 8.05), (1.6, 7.0), (0.2, 6.1), (-0.9, 5.95)], 64, (0, 0, AX), 'y', closed=True, r=[.15, .2, .3, 0, 0, .2, .2, .15], rn=2), 'phosphate', wear=0.7, dens=1.6, label='ring')
    m.add(R, orient(lathe([(-2, 0), (-2, 4.8), (1.0, 4.8), (1.4, 4.4), (1.4, 0)], 40, axis='z', r=.15), (9.2, 0, AX), (1, 0, 0)), 'anodised', wear=1.2, dens=1.3); w = m.add(R, knurl((10.6, 0, AX), (1, 0, 0), 5.0, 4.6, 1.3, 0.35, 0.6), 'phosphate', wear=1.6, dens=1.4, label='windage'); cp = m.add(R, orient(lathe([(0, 0), (0, 3.7), (0.45, 3.4), (0.45, 0)], 36, axis='z'), (15.15, 0, AX), (1, 0, 0)), 'steel_dark', dens=1.4, wear=1.2)
    m.mark(marks.symbol('arrow', 3.2), (15.6, 0, AX), (1, 0, 0), kind='engrave', color=IVORY, on=cp); m.mark(marks.ticks(7, 1.1, 2.0, 1.1, 3), (0, -2.75, 26.9), (0, -1, 0), kind='engrave', color=IVORY, on=a)
    m.mark(marks.text('ARA', 2.2), (0, -2.75, 11.6), (0, -1, 0), kind='laser', on=a) if False else None
    for s in (-1, 1): m.add(R, screw((s * 7.0, -2.65, 18.0), (0, -1, 0), 1.25, 0.35, 'slot', 'button', 24), 'steel_dark', dens=1.3, tp=False, twin='leafscrew')
    # front leaf: post in a round base, wings bent outwards
    half = [(0, HZ - 3.2), (8.6, HZ - 3.2), (8.6, 17), (10.2, 27), (11.4, 37), (10.4, 46.5), (7.9, 46.5), (8.3, 38), (7.2, 29.5), (4.6, 24.6), (0, 24.2)]; o = prism(rnd([(-x, z) for x, z in half[1:-1]] + [(x, z) for x, z in reversed(half[1:-1])], [1.2, 2, 6, 6, 1.1, 1.1, 5, 4, 2] + [2, 4, 5, 1.1, 1.1, 6, 6, 2, 1.2], 4), 'y', -3.6, 3.6)
    o = cut(o, prism(rnd([(-5.0, 13.6), (-5.0, 19.8), (5.0, 19.8), (5.0, 13.6)], 1.6), 'y', -6, 6)); b = m.add(F, bevel(o, 0.6, 2), 'anodised', wear=1.35, dens=1.2, label='wings'); m.add(F, cyl(-8.85, 8.85, 3.6, 'x', (0, 0, HZ), 32, 0.4), 'anodised', wear=1.4, label='barrel_f')
    m.add(F, gear((0, 0, 23.9), (0, 0, 1), 3.5, 2.0, 12, 0.5, 0.12), 'steel_dark', wear=1.2, dens=1.4, label='post_base'); m.add(F, lathe([(24, 0), (24, 1.7), (30, 1.55), (31.2, 1.15), (AX, 1.1), (AX, 0)], 24, axis='z', r=[0, 0, 0, 0, .06, 0]), 'phosphate', wear=0.4, dens=1.8, label='post')
    m.mark(marks.text('HOCH', 1.6), (0, -3.65, 21.9), (0, -1, 0), kind='engrave', color=IVORY, on=b)
    m.mark(marks.crystal(5), (0, 3.65, 21.9), (0, 1, 0), kind='laser', on=b)
M = Model('kimme', kind='attachment', size=2048, density=8)
if __name__ == '__main__': M.run(build)
