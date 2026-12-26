"""Prisma 3x: short prism sight. Cast body with flat faces, armoured objective, small rail on top, battery drum on the left, two-bolt clamp."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
def build(m):
    m.node('tube', moves=True); T = 'tube'; ocular(m, -42, 17.6, 19.8, 65); foot(m, T, -24, 30, 8.0, w=14.2, lever=False, bolts=(-14, 20), sfx='p')
    # body: eight-sided section that grows towards the prism and shrinks towards the objective
    def sec(y, w, u, d, c): return [(x, y, z) for x, z in rnd([(-w, AX - d + c), (-w, AX + u - c), (-w + c, AX + u), (w - c, AX + u), (w, AX + u - c), (w, AX - d + c), (w - c, AX - d), (-w + c, AX - d)], 2.4, 4)]
    o = loft([sec(-21, 17.4, 17.4, 17.4, 8), sec(-16, 19.0, 18.6, 21, 7), sec(10, 19.0, 18.6, 21, 7), sec(20, 18.0, 18.0, 18, 8), sec(26, 17.4, 17.4, 17.4, 9)]); b = m.add(T, bevel(o, 0.5, 2), 'anodised', wear=1.15, label='body')
    side = rnd([(-22, 7.4), (-19, 12), (-17, 20), (20, 20), (22, 12), (27, 7.4)], [0, 3, 0, 0, 3, 0]); s0 = prism(side, 'x', -10.8, 10.8); s0 = cut(s0, join([prism(rnd([(-11, 10.8), (13, 10.8), (11, 15.4), (-9, 15.4)], 1.4), 'x', s * 8.8, s * 14) for s in (-1, 1)])); sd = m.add(T, bevel(s0, 0.7, 3), 'anodised', wear=1.0, label='saddle')
    for s in (-1, 1):                                                                    # plates screwed on the sides
        pl = prism(rnd([(-12, AX - 9), (-12, AX + 8), (8, AX + 8), (12, AX + 4), (12, AX - 9)], 1.8), 'x', s * 18.4, s * 20.0); m.add(T, bevel(pl, 0.4, 2), 'phosphate', wear=1.3, label='plate')
        for y, z in ((-9.4, AX + 5.4), (-9.4, AX - 6.4), (9.4, AX - 6.4)): m.add(T, screw((s * 19.95, y, z), (s, 0, 0), 1.5, 0.5, 'torx', 'button', 28), 'steel', wear=1.3, dens=1.3, tp=False, twin='plate')
    # objective with armour ring; eyepiece with focus ring
    m.add(T, lathe([(24, 13), (24, 17.0), (30, 17.2), (31, 16.5), (32.4, 16.5), (33.4, 18.2), (56.6, 18.8), (58, 18.0), (58, 16.8), (49, 15.9), (49, 13)], 64, (0, 0, AX), 'y', closed=True, r=[0, 0, .3, 0, 0, .6, .7, .3, .3, 0, 0], rn=2), 'anodised', wear=1.3, label='objective'); m.add(T, gear((0, 35.5, AX), (0, 1, 0), 19.1, 8.5, 26, 0.8, 0.2, duty=0.6, bore=16), 'rubber', wear=1.2, label='armour'); m.add(T, cyl(38, 39, 14, 'y', (0, 0, AX), 32), 'phosphate', dens=0.3, tp=False)
    fo = m.add(T, lathe([(-28.2, 15.6), (-28.2, 19.2), (-26.4, 19.2), (-25.8, 18.4), (-20, 17.6), (-20, 13), (-24, 13), (-24, 15.6)], 64, (0, 0, AX), 'y', closed=True, r=[.2, .4, 0, 0, 0, 0, 0, 0], rn=2), 'anodised', wear=1.2, label='eyepiece'); m.add(T, cyl(-24.6, -23.8, 15.8, 'y', (0, 0, AX), 40), 'phosphate', dens=0.3, tp=False)
    # short rail on top between two bolts, adjusters behind it and on the right
    m.add(T, move(rail(-9, 22, 0, 3.2, 0.3, first=-3.0), (0, 0, AX + 18.4 + 5.6)), 'anodised', wear=1.4, dens=1.1, label='toprail')
    turret(m, T, (0, -14.6, AX + 17.8), (0, 0, 1), 5.2, 5.0, 6.0, base=2.0, label='elev'); turret(m, T, (18.6, 0, AX), (1, 0, 0), 6.0, 5.4, 7.6, base=3.2, label='wind')
    d = m.add(T, orient(lathe([(-2, 0), (-2, 9.8), (3.8, 9.8), (4.2, 9.4), (4.2, 0)], 64, axis='z', r=[0, 0, .3, 0, 0], rn=2), (-19.4, 1, AX), (-1, 0, 0)), 'anodised', wear=1.2, dens=1.4, label='light_scale'); m.add(T, knurl((-23.5, 1, AX), (-1, 0, 0), 9.0, 5.8, 1.5, 0.45, 0.8), 'anodised', wear=1.5, dens=1.2, label='light_grip'); c = m.add(T, orient(lathe([(0, 0), (0, 7.2), (0.6, 6.8), (0.6, 0)], 48, axis='z'), (-29.2, 1, AX), (-1, 0, 0)), 'steel_dark', wear=1.3, dens=1.3, label='light_cap')
    for i in range(10): a = math.radians(90 - i * 36); v = Vector((0, math.cos(a), math.sin(a))); m.mark(marks.text(str(i) if i else 'O', 1.9), Vector((-21.6, 1, AX)) + v * 9.8, v, up=(-1, 0, 0), kind='engrave', color=RED if not i else IVORY, on=d, wrap=9.8)
    m.mark(marks.crystal(6), (-29.8, 1, AX), (-1, 0, 0), kind='laser', on=c); m.mark(marks.text('PRISMA 3x', 2.4), (-8.8, 1, 13.1), (-1, 0, 0), kind='engrave', color=IVORY, on=sd); m.mark(marks.text('ARA OPTIK NR. 30972', 1.5), (8.8, 1, 13.1), (1, 0, 0), kind='laser', on=sd)
    objective(m, 50.0, 18, 15.8); m.node('lens_rear', (0, 0, 0), T, moves=True); m.add('lens_rear', lens((0, -29.4, AX), 15.8, 1.4, (0, -1, 0), 48, 4), 'glass')
M = Model('prisma3', kind='attachment', size=2048, density=5.5)
if __name__ == '__main__': M.run(build)
