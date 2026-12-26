"""Stufe 1-6x: straight 30 mm tube, power ring with throw lever, covered turrets with bright ring, one-piece forward mount."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
def build(m):
    m.node('tube', moves=True); T = 'tube'; ocular(m, -107, 19.5, 22.4, 90)
    ft = foot(m, T, -36, 34, 9.0, w=14.2, lever=True, bolts=(-18, 22), sfx='s')
    # bridge that carries both rings, open in the middle
    side = rnd([(-34, 8), (-34, 13.5), (-28, 17), (56, 17), (66, 21), (71, 21), (71, 15), (58, 11.5), (34, 8)], [0, 3, 3, 6, 2, 1.5, 2, 6, 0]); b = prism(side, 'x', -10.4, 10.4); b = cut(b, prism(rnd([(-6.4, -12), (-6.4, 40), (6.4, 40), (6.4, -12)], 4), 'z', 9.6, 30)) if False else b; b = cut(b, join([prism(slant(-6 + i * 17, 13.4, 9.5, 4.4, 3, 1.4), 'x', s * 8.6, s * 14) for s in (-1, 1) for i in range(3)])); br = m.add(T, bevel(b, 0.6, 1, warn=False), 'anodised', wear=1.15, label='bridge')
    for y in (-24, 62): scopering(m, T, y, 15, 15.2, 16, col=10.6, sfx=str(y))
    e = m.add(T, lathe([(-93.2, 18.6), (-93.2, 22.0), (-83, 22.0), (-82, 21.2), (-81, 21.2), (-81, 12), (-84, 12), (-84, 18.6)], 64, (0, 0, AX), 'y', closed=True, r=[.2, .4, .4, 0, 0, 0, 0, 0], rn=2), 'anodised', wear=1.1, label='eyepiece')
    pr = m.add(T, lathe([(-80.8, 14), (-80.8, 21.9), (-72.4, 21.9), (-71.8, 21.4), (-71.8, 14)], 64, (0, 0, AX), 'y', closed=True, r=[0, .4, .3, 0, 0], rn=2), 'anodised', wear=1.3, dens=1.3, label='powerscale'); m.add(T, gear((0, -72.0, AX), (0, 1, 0), 22.5, 10.5, 40, 0.9, 0.2, bore=16), 'anodised', wear=1.6, dens=1.1, label='powergrip')
    fin = rnd([(-5.2, AX + 20.5), (-3.6, AX + 25), (-3.0, AX + 35), (3.0, AX + 35), (3.6, AX + 25), (5.2, AX + 20.5)], [0, 5, 2.4, 2.4, 5, 0]); f = prism(fin, 'y', -70.6, -63); f = cut(f, join([box((s * 3.4, -66.8, AX + 27.5 + i * 1.9), (1.2, 12, 0.8)) for s in (-1, 1) for i in range(4)])); m.add(T, move(turn(bevel(f, 0.6, 2), 'Y', 62, (0, 0, AX)), (0, 0, 0)), 'anodised', wear=1.6, dens=1.2, label='throwlever')
    numbers(m, pr, -76.4, 21.9, ['1', '2', '3', '4', '5', '6'], 2.6, 146, 26, up=(0, 1, 0))
    m.add(T, lathe([(-61.6, 12), (-61.6, 20.6), (-55, 19.2), (-47, 15.8), (-44, 15.2), (-44, 12)], 64, (0, 0, AX), 'y', closed=True, r=[0, .5, 5, 5, 0, 0], rn=3), 'anodised', wear=1.0, label='cone'); m.add(T, tube(-46, 122, 15.2, 13, 64, (0, 0, AX)), 'anodised', wear=1.0, label='maintube')
    m.add(T, lathe([(119, 13), (119, 15.5), (124, 16.0), (127, 17.6), (142, 17.8), (143, 17.2), (144.2, 17.2), (145, 18.0), (148, 18.0), (148, 16.3), (139, 15.6), (139, 13)], 64, (0, 0, AX), 'y', closed=True, r=[0, 0, 2, 2, .3, 0, 0, .4, .4, .3, 0, 0], rn=2), 'anodised', wear=1.3, label='bell'); m.add(T, cyl(130, 131, 14, 'y', (0, 0, AX), 32), 'phosphate', dens=0.3, tp=False); m.add(T, cyl(-85, -84.2, 18.9, 'y', (0, 0, AX), 40), 'phosphate', dens=0.3, tp=False)
    b = prism(rnd([(-16.6, AX - 8), (-16.6, AX + 8), (-8.5, AX + 16.6), (8.5, AX + 16.6), (16.6, AX + 8), (16.6, AX - 8), (8.5, AX - 16.0), (-8.5, AX - 16.0)], 4), 'y', 4, 32); blk = m.add(T, bevel(b, 1.5, 3), 'anodised', label='block')
    turret(m, T, (0, 18, AX + 16.2), (0, 0, 1), 9.6, 9.5, 11.4, base=4, label='elev'); turret(m, T, (16.2, 18, AX), (1, 0, 0), 9.6, 9.5, 11.4, base=4, label='wind')
    # brightness drum on the left
    d = m.add(T, orient(lathe([(-3, 0), (-3, 11), (4.6, 11), (5.0, 10.6), (5.0, 0)], 64, axis='z', r=[0, 0, .3, 0, 0], rn=2), (-16.2, 18, AX), (-1, 0, 0)), 'anodised', wear=1.2, dens=1.3, label='light_scale'); m.add(T, knurl((-21.1, 18, AX), (-1, 0, 0), 10.2, 6.6, 1.9, 0.45, 0.8), 'anodised', wear=1.5, dens=1.2, label='light_grip'); c = m.add(T, orient(lathe([(0, 0), (0, 8.6), (0.6, 8.1), (0.6, 0)], 48, axis='z'), (-27.6, 18, AX), (-1, 0, 0)), 'steel_dark', wear=1.3, dens=1.3, label='light_cap')
    for i in range(11): a = math.radians(90 - i * 32.7); v = Vector((0, math.cos(a), math.sin(a))); m.mark(marks.text(str(i) if i else 'O', 2.0), Vector((-18.9, 18, AX)) + v * 11, v, up=(-1, 0, 0), kind='engrave', color=RED if not i else IVORY, on=d, wrap=11)
    m.mark(marks.crystal(7), (-28.2, 18, AX), (-1, 0, 0), kind='laser', on=c); m.mark(marks.text('STUFE 1-6x24', 2.5), (-10.4, 44, 14.0), (-1, 0, 0), kind='engrave', color=IVORY, on=br)
    objective(m, 140.2, 18, 15.5); m.node('lens_rear', (0, 0, 0), T, moves=True); m.add('lens_rear', lens((0, -94.4, AX), 18.8, 1.6, (0, -1, 0), 56, 4), 'glass')
M = Model('stufe6', kind='attachment', size=2048, density=4.5)
if __name__ == '__main__': M.run(build)
