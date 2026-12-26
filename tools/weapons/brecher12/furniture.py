"""Walnut: pistol grip with its steel collar (stays on the gun), butt stock (std_stock)."""
from kit import *
from shapes import *
from dims import *
STAIN = (.33, .175, .105)
def grip_(m):
    # horizontal slices from the cap to the top of the wrist: (z, rear y, front y, width, exponent)
    rows = [(-77.0, -56.6, -21.5, 26.6, 2.4), (-73.0, -58.2, -19.6, 29.6, 2.4), (-64.0, -57.0, -16.2, 30.4, 2.4), (-48, -52.8, -12.4, 30.8, 2.4), (-30, -47.0, -6.6, 31.6, 2.35), (-14, -41.4, -1.0, 31.4, 2.35), (0, -37.4, 5.0, 30.2, 2.35), (10, -36.2, 10.0, 29.4, 2.4), (19, -37.6, 14.6, 29.6, 2.5), (26, -41.0, 16.0, 30.4, 2.7), (32, -46.0, 13.0, 30.6, 3.0), (38, -52.4, 8.0, 31.6, 3.4), (44, -58.4, 4, 32.4, 4.0), (50, -60.0, 2, 32.8, 4.6), (60, -60.0, 2, 33.0, 5), (70, -60.0, 2, 32.6, 5), (76, -60.0, 2, 30.6, 5), (81, -60.0, 0, 25.6, 5), (84.6, -60.0, -2, 17.6, 5), (86.2, -60.0, -4, 8, 5)]
    R = [[(x, y, z) for x, y in superellipse(0, (a + b) / 2, w, b - a, p, 52)] for z, a, b, w, p in profile(rows, 3)]; o = loft(R); o = cut(o, prism(rect(-80, 60, 46.2, 60), 'x', -30, 30), prism([(-7.6, 28.4), (40, 28.4), (40, 100), (-7.6, 100)], 'x', -30, 30)); o, h = split(o, lambda c, n: (n.y < -.99 and c.y < -56.7 and c.z > 30) or (n.z > .99 and 28 < c.z < 29 and c.y > -7.7) or (n.y > .99 and c.y > -7.7 and c.z > 28)); bpy_del(h)
    p = m.add('body', o, color=STAIN, wear=1.25, rough=-.08, dens=0.95, label='grip', **WOOD); area = rnd([(-27, 13), (-1, 13), (-5, -6), (-14, -34), (-20.5, -58), (-25, -62), (-49, -62), (-46.5, -48), (-40.5, -28), (-33.6, -8)], 5)
    for s in (-1, 1): p.pattern('checker', area, 'x', pitch=1.7, depth=.36, border=1.1, side=s)
    c = prism(superellipse(0, -39, 27.8, 36.6, 2.4, 56), 'z', -80.2, -76.4); cp = m.add('body', bevel(c, .7, 3, 50), 'steel_dark', wear=1.4, dens=.8, label='gripcap'); m.add('body', screw((0, -39, -80), (0, 0, -1), 4, .9, 'slot', 'button'), 'steel', wear=1.2, tp=False)
    # steel collar at the end of the wrist: the stock screws against it
    out = rnd([(-17.4, 42), (17.4, 42), (17.4, 78), (10, 87.6), (-10, 87.6), (-17.4, 78)], [9, 9, 8, 7, 7, 8], 6); co = m.add('body', bevel(prism(out, 'y', STOCK, STOCK + 6.6), .7, 2, 40), 'steel_dark', wear=1.5, dens=1.1, brush='y', label='collar')
    for s in (-1, 1): m.add('body', pin((s * 17.2, STOCK + 3.3, 62), (s, 0, 0), 1.8, .4, False), 'steel', twin='colpin', tp=False)
    # flat bridge from the receiver over the wrist
    t = prism(rnd([(-32, 84.6), (-8.4, 84.6), (-8.4, 80), (-32, 80)], .5), 'x', -5.5, 5.5); m.add('body', bevel(bend(t, lambda x, y, z: (x, y, z + 2.2)), .5, 2), 'blued', wear=1.5, dens=1.1, label='tang'); m.add('body', screw((0, -23, 86.7), (0, 0, 1), 3.2, .6, 'slot', 'button'), 'steel', wear=1.3, dens=1.2, tp=False, label='tang_screw')
def stock(m):
    # upright slices from the collar to the pad: (y, bottom, top, width, exponent)
    N = 'std_stock'; rows = [(-60.4, 43.4, 86.2, 33.0, 2.9), (-68, 42.6, 86.2, 33.0, 2.8), (-84, 38.0, 87.0, 32.6, 2.6), (-108, 26, 88.0, 33.4, 2.45), (-140, 9, 87.6, 35.4, 2.4), (-180, -10, 86.0, 37.4, 2.35), (-220, -27, 84, 38.6, 2.35), (-256, -41, 82, 39.4, 2.4), (-284, -51, 80.4, 39.8, 2.45), (-288.4, -52.6, 80.2, 39.8, 2.45)]
    R = [[(x, y, z) for x, z in superellipse(0, (a + b) / 2, w, b - a, p, 60)] for y, a, b, w, p in profile(rows, 3)]; o, h = split(loft(R), lambda c, n: abs(n.y) > .98 and (c.y > -60.8 or c.y < -288)); bpy_del(h)
    p = m.add(N, o, color=STAIN, wear=1.25, rough=-.08, dens=.62, label='butt', **WOOD)
    def slab(y0, y1, k, e): return loft([[(x, y, z) for x, z in superellipse(0, 13.8, 39.8 * q, 132.8 * (1 - (1 - q) * .3), 2.45, 64)] for y, q in ((y0, k), (y0 - e, k + (1 - k) * .75), (y0 - 2 * e, 1), (y1 + 2 * e, 1), (y1 + e, k + (1 - k) * .75), (y1, k))])
    m.add(N, slab(-288.2, -291.4, .985, .3), 'steel_dark', wear=1.2, dens=.5, label='spacer'); pad = slab(-291.2, BUTT, .93, 1.6); pad = cut(pad, join([prism(rect(-299.4, z, 5.4, 9, 1.6), 'x', -30, 30) for z in lin(-30, 58, 8)])); q = m.add(N, bevel(pad, .5, 1, 40), 'rubber', dens=.55, label='pad'); q.pattern('ribs', [(-16, 74), (16, 74), (16, -46), (-16, -46)], 'y', pitch=3.4, depth=.5, side=-1)
    # oval steel plate with a push-button sling socket on the left, stud below
    m.add(N, bevel(prism(superellipse(-226, 38, 40, 22, 2.4, 48), 'x', -20.4, -17), .6, 3), 'steel_dark', wear=1.4, dens=.8, label='sling_plate'); m.add(N, qd((-20.4, -226, 38), (-1, 0, 0), 6.4, 4.8, 9, 32), 'steel', wear=1.3, dens=.8, label='qd')
    for s in (-1, 1): m.add(N, screw((-20.3, -226 + s * 14, 38), (-1, 0, 0), 2.2, .7, 'slot', 'button'), 'steel', twin='platescrew', tp=False)
    m.mark(marks.crystal(20), (18.8, -226, 38), (1, 0, 0), depth=.35, on=p); m.mark(marks.text('SALZWERK', 5), (18.8, -226, 22), (1, 0, 0), depth=.3, on=p)
