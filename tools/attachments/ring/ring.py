"""Ringvisier: holographic sight. Flat window 34 x 28 mm in a protecting hood on a long housing with battery drawer, keys and throw lever."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
def build(m):
    for n in ('housing', 'lens_front', 'lens_rear', 'reticle'): m.node(n, moves=True)
    m.node('aim', (0, -100, AX)); H = 'housing'; foot(m, H, -34, 30, 7.5, bolts=(-12,), sfx='r')
    # lower housing: long body with sloped nose, laser channel and battery drawer across the front
    side = rnd([(-43, 8.6), (-43, 17.5), (-40, 21.2), (-12, 22.0), (34, 22.0), (44, 18.5), (46, 14), (46, 8.6), (42, 6.4), (-39, 6.4)], [1.5, 2.5, 2.5, 6, 4, 4, 2.5, 1.5, 1.5, 1.5]); b = prism(side, 'x', -18.2, 18.2)
    b = cut(b, join([prism(rnd([(s * 19, -46), (s * 15.4, -46), (s * 16.6, -31), (s * 19, -26)], 1), 'z', 0, 30) for s in (-1, 1)]), join([prism(rnd([(-24, 10.2), (20, 10.2), (17, 17.4), (-24, 17.4)], 1.6), 'x', s * 17.2, s * 22) for s in (-1, 1)]), prism(rnd([(-11, 20.6), (11, 20.6), (13, 24), (-13, 24)], 0.6), 'y', -36, -13)); body = m.add(H, bevel(b, 0.75, 3), 'anodised', wear=1.15, dens=1.1, label='body')
    # hood: outer shape with cut corners, a window cut through, slots at the sides
    W, h0, h1 = 17.0, AX - 13.6, AX + 14.2
    out = rnd([(-20.0, 18.6), (-20.0, h1 - 5.6), (-14.2, h1 + 3.2), (14.2, h1 + 3.2), (20.0, h1 - 5.6), (20.0, 18.6)], [0, 3.5, 3.5, 3.5, 3.5, 0], 5); inn = rnd([(-W, h0), (-W, h1 - 6.4), (-12.6, h1), (12.6, h1), (W, h1 - 6.4), (W, h0)], [1.5, 3, 3, 3, 3, 1.5], 5)
    hood = prism(out, 'y', -7, 33); hood = cut(hood, prism(inn, 'y', -9, 35)); hood = cut(hood, prism([(-8, h1 + 9), (-8, 25), (-6.0, 27), (3.0, h1 + 9)], 'x', -30, 30)) # sloped rear edge
    hood = cut(hood, join([prism(slant(13 + i * 8.4, AX + 0.5, 3.6, 11, 4.2, 1.7), 'x', s * 15, s * 24) for s in (-1, 1) for i in range(2)])); hd = m.add(H, bevel(hood, 0.6, 2), 'anodised', wear=1.4, dens=1.25, label='hood')
    m.add(H, bevel(prism(rnd([(-9.5, h1 + 2.9), (-8.2, h1 + 4.2), (8.2, h1 + 4.2), (9.5, h1 + 2.9)], [0, .6, .6, 0]), 'y', 9, 30), 0.3, 2), 'rubber', dens=1.2, label='pad')
    for s in (-1, 1):
        for y in (8.5, 29): m.add(H, screw((s * 19.9, y, 22.8 if y < 20 else 24.5), (s, 0, 0), 1.9, 0.9, 'torx', 'button', 30), 'steel', wear=1.3, dens=1.2, tp=False, twin='hood')
    # inner frame that carries the window
    fr = prism(rnd([(-W - .3, h0 - .3), (-W - .3, h1 - 6.3), (-12.7, h1 + .3), (12.7, h1 + .3), (W + .3, h1 - 6.3), (W + .3, h0 - .3)], [1.5, 3, 3, 3, 3, 1.5]), 'y', 23.6, 27.0); fr = cut(fr, prism(rnd([(-W + .8, h0 + .8), (-W + .8, h1 - 6.7), (-12.3, h1 - .8), (12.3, h1 - .8), (W - .8, h1 - 6.7), (W - .8, h0 + .8)], [1.2, 2.5, 2.5, 2.5, 2.5, 1.2]), 'y', 20, 30)); m.add(H, bevel(fr, 0.3, 1), 'phosphate', wear=0.4, label='windowframe')
    # keys at the rear, battery drawer with latch in front, adjusters on the right
    for i, k in enumerate(('minus', 'plus')):
        x = -6.6 + i * 13.2; m.add(H, bevel(prism(rnd([(x - 4.8, 11.0), (x - 4.8, 17.4), (x + 4.8, 17.4), (x + 4.8, 11.0)], 1.8), 'y', -44.6, -42), 0.55, 3), 'rubber', dens=1.3, label=k)
        m.mark(marks.lines([[(0.2, 1.5), (2.8, 1.5)]] + ([[(1.5, 0.2), (1.5, 2.8)]] if i else []), 3, 3, 0.45), (x, -44.6, 14.2), (0, -1, 0), kind='print', color=IVORY, wear=0.2)
    m.add(H, bevel(prism(rnd([(-19.4, 9), (-19.4, 18.6), (19.4, 18.6), (19.4, 9)], 3.0), 'y', 33.5, 42.6), 0.8, 3), 'anodised', wear=1.4, dens=1.1, label='drawer'); m.add(H, bevel(prism(rnd([(35, 11), (35, 16.8), (41.4, 16.8), (41.4, 11)], 1.4), 'x', -21.6, -19.0), 0.6, 3), 'phosphate', wear=1.6, dens=1.2, label='latch'); m.add(H, knurl((19.2, 38, 13.8), (1, 0, 0), 4.0, 2.6, 1.2, 0.35, 0.5), 'phosphate', wear=1.5, dens=1.2, label='latchknob')
    for y in (-3.5, 8.0): m.add(H, orient(lathe([(-1.5, 3.9), (0.5, 3.9), (0.8, 3.5), (0.8, 2.9), (-1.5, 2.9)], 40, axis='z', closed=True), (17.4, y, 13.8), (1, 0, 0)), 'anodised', dens=1.2, tp=False); m.add(H, screw((17.0, y, 13.8), (1, 0, 0), 2.8, 0.8, 'slot', 'cap'), 'steel', wear=1.3, dens=1.3, tp=False)
    for s in (-1, 1): m.add(H, screw((s * 13.6, -34, 21.35), (0, 0, 1), 1.7, 0.5, 'torx', 'button', 28), 'steel', dens=1.3, tp=False, twin='top')
    m.mark(marks.text('RING 2-65', 2.8), (-17.25, -10, 14.8), (-1, 0, 0), kind='engrave', color=IVORY, on=body); m.mark(marks.text('ARA OPTIK  NR. 40416', 1.5), (-17.25, -7, 11.8), (-1, 0, 0), kind='laser', on=body); m.mark(marks.crystal(5.2), (-17.25, 14.2, 13.7), (-1, 0, 0), kind='laser', on=body)
    m.mark(marks.text('H', 1.8), (17.25, -9.2, 13.8), (1, 0, 0), kind='engrave', color=IVORY, on=body); m.mark(marks.text('S', 1.8), (17.25, 13.4, 13.8), (1, 0, 0), kind='engrave', color=IVORY, on=body)
    pane = rnd([(-W + .4, h0 + .4), (-W + .4, h1 - 6.6), (-12.4, h1 - .4), (12.4, h1 - .4), (W - .4, h1 - 6.6), (W - .4, h0 + .4)], [1.2, 2.5, 2.5, 2.5, 2.5, 1.2], 4); m.add('lens_front', prism(pane, 'y', 24.6, 26.0), 'glass'); m.add('reticle', loft([[(x, 24.4, z) for x, z in pane], [(x * .998, 24.3, z) for x, z in pane]]), 'reticle')
M = Model('ring', kind='attachment', size=2048, density=5.5)
if __name__ == '__main__': M.run(build)
