"""Metal upper with the bridge over the magazine, rails, cocking handle, barrel, flash hider."""
from kit import *
from dims import *
from chassis import px, deep
def body(m):
    y0, y1 = ARCH; o = prism(mirror([(0, 117.4), (20, 117.4), (28, 109), (28, 53), (0, 53)]), 'y', y0, y1)
    o = cut(o, prism([(y0 - 9, 71), (92, 71), (103, 58), (103, 30), (y0 - 9, 30)], 'x', -50, 50), prism([(y0 - 9, 130), (-7, 130), (-9, 112), (y0 + 1.5, 88), (y0 + 1.5, 60), (y0 - 9, 60)], 'x', -50, 50), prism([(y1 + 5, 50), (y1 + 5, 60), (y1 - 9, 50)], 'x', -50, 50), prism([(y1 + 5, 122), (y1 - 6, 122), (y1 + 1, 108), (y1 + 5, 104)], 'x', -50, 50))
    o = cut(o, *sides(lambda s: prism([(s * 28.2, 66), (s * 22, 50), (s * 50, 50), (s * 50, 66)], 'y', -60, 200)))
    bevel(o, 1.0, 3, 25)
    o = cut(o, box((0, 0, 60), (47.4, 252, 48.6)), prism(rnd([(-24.2, 60), (24.2, 60), (24.2, 107), (20.5, 110.6), (-20.5, 110.6), (-24.2, 107)], [0, 0, 1, 1, 1, 1]), 'y', -80, 62.6))     # over the chassis, then the way of the magazine
    o = cut(o, join([px(slant(y, 98.4, w, 15.5, 7, 3), s, 18, 40) for y, w in ((-1.5, 17), (22.5, 21), (48.5, 21)) for s in (-1, 1)]))
    o = cut(o, join(sides(lambda s: px(rect(68, 78, 70, 7, 3.4), s, 18, 40)))); o = cut(o, join(sides(lambda s: px(rect(68, 78, 76, 13, 5), s, 27.2, 40))))
    o = cut(o, join([px(rect(y, 98, 25, 7, 3.4), -1, 21, 40) for y in (87, 118)])); o = cut(o, join([px(rect(y, 98, 29, 11, 5.4), -1, 27.3, 40) for y in (87, 118)]))
    o = cut(o, join([px(slant(112.5 + i * 7.4, 71, 3.6, 13 , 4, 1.75, 4), s, 25.5, 40) for i in range(3) for s in (-1, 1)]))
    o = cut(o, *[move(turn(prism(rect(0, 28, 2.4, 60, 1.19, 4), 'z', -1.0, 5), 'Y', s * 46.4), (s * 24.0, 0, 113.2)) for s in (-1, 1)] if False else [cyl(y1 - 3, y1 + 4, 14.8, 'y', (0, 0, B), 56)])
    bevel_at(o, .5, lambda x, y, z: abs(x) > 23.0 and z > 60, 2, 40); bevel_at(o, .5, lambda x, y, z: y < -5 and z > 84 and abs(x) < 24.6, 2, 40)
    o, inn = split(o, lambda c, n: (abs(c.x) < 23.6 and c.y < 136.5 and c.z < 84) or (abs(c.x) < 24.1 and 84 < c.z < 110.7 and c.y < 62.8 and c.y > -16)); u = m.add('body', o, 'anodised', wear=.8, dens=1.15, label='upper'); m.add('body', inn, 'anodised', wear=.4, dens=.35, tp=False, label='upper_in')
    m.add('body', rail(-11, 136.6, TOP, 5.6, first=slot(-6)), 'anodised', wear=.9, dens=1.35, label='rail')
    r = rail(72, 134.5, 0, 3.8, first=slot(2)); m.add('body', move(turn(r, 'Y', 90), (34.4, 0, 97.4)), 'anodised', wear=.9, dens=.9, label='siderail')
    for y in (slot(2), slot(6)): m.add('body', screw((31.6, y, 97.4), (1, 0, 0), 2.4, .8, 'torx', 'button', 28), 'steel_dark', twin='rs', tp=False)
    for y, z in ((-14, 77.5), (101, 63.2) if False else (111, 110.0) if False else (24, 109.4), (128, 78)):
        for s in (-1, 1): m.add('body', screw((s * 27.8, y, z), (s, 0, 0), 2.9 if z < 100 else 1.9, 1.0, 'torx', 'button', 30), 'steel_dark', twin='us' if z < 100 else 'us2', wear=1.2, dens=1.2, tp=False, label='upperscrew')
    # nose: ring nut, guide rod ends, barrel lock
    a = (0, 0, B); m.add('body', bevel(cut(orient(gear((0, 0, 0), (0, 0, 1), 14.2, 7.5, 14, 1.5, .4), (0, 135.5, B), (0, 1, 0)), cyl(130, 150, 9.6, 'y', a, 48)), .3, 1, warn=False), 'phosphate', brush='ry', wear=1.1, dens=.9, label='barrelnut')
    m.add('body', prism([(x, z) for x, z in rnd([(-22, 56), (22, 56), (23.4, 66), (23.4, 84), (-23.4, 84), (-23.4, 66)], 1)], 'y', 124, 135.6), 'phosphate', dens=.6, label='noseplate')
    for s in (-1, 1): m.add('body', lathe([(134, 0), (134, 4.2), (138.8, 4.2), (138.8, 2.4), (137, 2), (137, 0)], 32, (s * 18.6, 0, 78.5), r=.4), 'steel', brush='ry', dens=.9, tp=False, label='rodend')
    m.add('body', lathe([(134, 0), (134, 5), (139.4, 5), (139.4, 0)], 36, (0, 0, 98), r=.7), 'steel_dark', brush='ry', dens=.9, tp=False, label='plug') if False else None
    m.mark(marks.text('S-NR 57-002318', 2.4), (-28, 108, 87.4), (-1, 0, 0), kind='laser', on=u); m.mark(marks.code(6.5, seed=57), (28, 14, 83.5) if False else (28, -8, 84.4), (1, 0, 0), kind='laser', on=u)
    for k in (-4, 0, 4): m.mark(marks.text(str(k // 4 + 2), 2.5, .12), (0, slot(k) + P / 2, TOP), (0, 0, 1), (0, 1, 0), kind='print', color=(.55, .53, .48), wear=1.2)
    return u
def charge(m):
    """Cocking handle on both sides, does not move with the bolt. 58 mm back."""
    m.node('charge', (0, 96, 78), 'body')
    for s in (-1, 1):
        m.add('charge', bevel(px(rect(95, 78, 15, 6.0, 2.6), s, 14, 31), .5, 2), 'steel', wear=1.2, brush='x', dens=.9, label='chargestem')
        k = loft([[(s * x, 95 + u * w - dy, 78 + v * h) for u, v in rnd([(-8, -5), (8, -5), (8, 5), (-8, 5)], 2.4, 4)] for x, w, h, dy in ((29.2, 1.0, 1.0, 0), (31, 1.06, 1.12, 0), (38, 1.0, 1.1, 1.4), (45, .94, 1.0, 3.2))]); bevel(k, .8, 3, 40); k = cut(k, join([box((s * (34 + i * 2.9), 104.4 - i * .55, 78), (1.3, 3.4, 20)) for i in range(4)] + [box((s * (34 + i * 2.9), 85.4 - i * .65, 78), (1.3, 3.4, 20)) for i in range(4)])); m.add('charge', bevel(k, .3, 1), 'phosphate', wear=1.4, dens=1.3, label='chargeknob')
        m.add('charge', screw((s * 44.8, 91.8, 78), (s, 0, 0), 2.6, .5, 'hex', 'button', 30), 'steel', twin='chs', dens=1.1, tp=False)
def barrel(m):
    m.node('std_barrel', (0, SEAT, B), 'body'); a = (0, 0, B)
    m.add('std_barrel', lathe([(SEAT - 8, 0), (SEAT - 8, 9.4), (149, 9.4), (150.5, 8.4), (158, 8.4), (159, 9.2), (161, 9.2), (162, 8.4), (SHOULDER - 6, 8.4), (SHOULDER - 5, 9), (SHOULDER, 9), (SHOULDER, 0)], 72, a, r=[0, 0, .5, .4, .3, .3, .3, .3, .3, .3, .4, 0]), 'nitride', brush='ry', wear=.8, dens=1.1, label='barrel')
    m.add('std_barrel', thread(SHOULDER - 1, 200, 6.35, 1.3, n=36, at=a), 'steel', dens=1.0, tp=False, label='thread'); m.add('std_barrel', lathe([(196, 0), (196, 5.5), (200.6, 5.5), (200.6, 3.6), (199.6, 2.85), (182, 2.85), (182, 0)], 44, a, r=[0, 0, .8, .4, 0, 0, 0], rn=4), 'steel', brush='ry', label='crown')
    m.mark(marks.text('5.7x28', 2.4), (-8.4, 171, B), (-1, 0, 0), kind='laser', wrap=8.4)
def hider(m):
    """Birdcage of its own: six slanted slots, closed underneath, stepped ring behind."""
    m.node('std_muzzle', (0, SHOULDER, B), 'body'); a = (0, 0, B)
    o = lathe([(186.2, 0), (186.2, 10.2), (187.4, 11), (196, 11), (197.4, 10), (199, 10), (200.4, 11.2), (227.4, 11.2), (MUZZLE, 9.6), (MUZZLE, 6.6), (228, 6), (226.6, 7.4), (204, 7.4), (202, 5), (202, 0)], 72, a, r=[0, .4, .5, .5, .3, .3, .5, 1, .5, .3, .2, .2, .4, 0, 0]); o = cut(o, join([turn(move(prism(slant(0, 0, 4.2, 19, 4.5, 2.05), 'z', 3, 16), (0, 214, B)), 'Y', g, a) for g in (0, 52, 104, 256, 308)]), join([box((s * 14.0, 191.6, B), (8, 7, 30)) for s in (-1, 1)]))
    m.add('std_muzzle', bevel(o, .4, 2), 'nitride', wear=1.0, dens=1.1, brush='ry', dirt=1.4, label='flashhider')
