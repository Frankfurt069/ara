"""Upper and lower receiver, controls, bolt group."""
from kit import *
from dims import *
TAU = 2 * math.pi
def upper(m):
    y0, y1 = RECV
    o = prism(mirror([(0, 109), (10.2, 109), (17.2, 98.6), (17.2, 75.4), (14.6, 68.1), (0, 68.1)]), 'y', y0, y1)
    collar = lambda y, w, a, b: prism([(y - w, 60), (y + w, 60), (y + w, 115), (y - w, 115)], 'x', a, b)
    o = cut(o, prism(rnd([(2, 77.6), (74, 77.6), (82, 84), (82, 96.4), (-10, 96.4), (-17, 90), (-17, 80)], 2.6, 4), 'x', -30, -15.9), *[collar(-32, 6, s * 15.7, s * 30) for s in (-1, 1)], *[collar(162, 9, s * 15.7, s * 30) for s in (-1, 1)])
    o = cut(o, join([prism(slant(96.5 + i * 9.2, 87, 4.4, 15, 6, 2.1, 3), 'x', -30, -15.7) for i in range(6)]))
    o = cut(o, join([move(turn(prism(rect(0, 61, 2.6, 168, 1.29, 4), 'z', -1.1, 5), 'Y', s * 56), (s * 13.6, 0, 103.95)) for s in (-1, 1)]))       # line along the shoulders
    bevel(o, 0.5, 2)
    o = cut(o, cyl(-70, 170, 12.7, 'y', (0, 0, B), 64), box((0, 50, 101), (12.6, 260, 13.4)), box((0, 121, 72), (23.2, 64, 22)), prism(slant(118, 87.4, 68, 17.2, 0, 3.4, 4), 'x', 5, 30))
    bevel_at(o, .5, lambda x, y, z: x > 15 and 83 < y < 153 and 78 < z < 97)
    o, inn, rt = split(o, lambda c, n: math.hypot(c.x, c.z - B) < 13 or (abs(c.x) < 6.6 and 93 < c.z < 108.2) or (abs(c.x) < 11.9 and c.z < 77) or n.z < -.95, lambda c, n: c.x > 15.4)
    u = m.add('body', o, 'anodised', wear=0.55, dens=1.15, label='upper'); m.add('body', inn, 'anodised', wear=.4, dens=.3, tp=False, label='upper_in'); ur = m.add('body', rt, 'anodised', wear=.55, dens=.85, label='upper_r'); r = rail(-36, 157.4, TOP, slot(-9)); m.add('body', r, 'anodised', wear=0.8, dens=1.35, label='rail')
    # barrel extension with the lug recesses
    e = lathe([(147.5, 9.9), (147.5, 12.75), (163, 12.75), (163, 5), (153, 5), (152, 9.9)], 48, (0, 0, B), closed=True); e = cut(e, join([box((9.4 * math.cos(TAU * i / 8 + .39), 149, B + 9.4 * math.sin(TAU * i / 8 + .39)), (3.4, 5, 3.4)) for i in range(8)])); m.add('body', e, 'steel', wear=0.8, dens=0.8, brush='ry', label='extension')
    ramp = [bevel(prism([(141, 69.5), (150.5, 69.5), (150.5, 76.5), (148.5, 76.5)], 'x', s * 5.2 - 3.6, s * 5.2 + 3.6), .5, 2) for s in (-1, 1)]; m.add('body', join(ramp), 'steel', dens=0.6, tp=False)
    # case deflector, forward assist
    d = prism(rnd([(15, 58), (15, 83.4), (20.5, 83.4), (24, 80), (24, 77)], [0, 0, 1.6, 2, 5]), 'z', 77.8, 99); d = cut(d, turn(box((22, 60, 106), (30, 80, 16)), 'X', 16, (22, 83, 97)), turn(box((26, 70, 74), (24, 60, 8)), 'Y', 24, (17, 70, 79))); m.add('body', bevel(d, .9, 3), 'anodised', wear=1.0, label='deflector')
    a = Vector((0.80, -0.60, 0.0)).normalized(); at = Vector((14.6, 45, 88.5))
    m.add('body', orient(lathe([(-10, 0), (-10, 8.4), (6.4, 8.4), (6.4, 6.2), (3, 6.2), (3, 0)], 28, axis='z', r=[0, 0, .7, 0, 0, 0], rn=2), at, a), 'anodised', wear=.8, label='assist_house'); m.add('body', orient(cyl(2, 9.5, 4.2, 'z', n=20), at, a), 'steel', brush='ry', label='assist_rod')
    m.add('body', knurl(at + a * 8.6, a, 6.9, 5.4, 1.75, 0.45, 0.8), 'phosphate', wear=1.1, dens=1.3, label='assist_knob'); m.add('body', lathe_x((0, 0, 0), 1, 4.4, at + a * 13.6, a), 'phosphate', wear=1.0, brush='rx', dens=1.2, tp=False, label='assist_dish'); m.add('body', rollpin((9.6, 37.5, 98.6), (.62, 0, .78), 1.3, .15), 'steel', twin='roll13')
    # hinge of the cover: rod, bosses, spring
    m.add('body', rod([(18.2, y, 77.2) for y in (82.5, 118, 153.8)], 1.25, 16), 'steel_dark', brush='ry', dens=1.0, label='cover_rod')
    for y, w in ((84.6, 3.4), (151.8, 3.2)): m.add('body', bevel(union(cyl(y - w / 2, y + w / 2, 2.5, 'y', (18.2, 0, 77.2), 28), box((16.6, y, 77.4), (3.4, w, 4.4))), 0.35, 2), 'anodised', wear=1.2, label='cover_boss')
    m.add('body', spring((18.2, 105, 77.2), (18.2, 126, 77.2), 1.95, 0.4, 8, 4, 9), 'steel', dens=.8, tp=False, label='cover_spring')
    m.mark(marks.text('KAL. 5.56x45', 2.7), (-15.9, 32, 91.5), (-1, 0, 0), kind='laser', on=u); m.mark(marks.text('SALZWERK  NR 7-004182', 2.0), (-15.9, 32, 85.5), (-1, 0, 0), kind='laser', on=u); m.mark(marks.code(6, seed=71), (17.2, 12, 87), (1, 0, 0), kind='laser', on=ur); m.mark(marks.text('FALK 7', 2.6), (17.2, -6, 87), (1, 0, 0), kind='laser', on=ur)
    return u
def cover(m):
    """Dust cover, open: hangs beside the magazine well. Pivot on its rod."""
    m.node('dustcover', (18.2, 118, 77.2), 'body'); c = prism(rnd([(86.8, 60.5), (149.4, 60.5), (149.4, 76), (86.8, 76)], [3.6, 3.6, .6, .6]), 'x', 17.6, 19.2); c = bevel(c, 0.45, 2)
    lip = bevel(prism(rnd([(89, 62.5), (147.2, 62.5), (147.2, 74), (89, 74)], 2.2), 'x', 18.8, 20.1), .4, 2); lip = cut(lip, prism(rnd([(91.5, 65), (144.7, 65), (144.7, 71.5), (91.5, 71.5)], 1.6), 'x', 19.4, 24)); m.add('dustcover', c, 'phosphate', wear=1.0, label='cover'); m.add('dustcover', bevel(lip, .3, 2), 'phosphate', wear=1.3, label='cover_rim')
    m.add('dustcover', join([bevel(cyl(y - 4.5, y + 4.5, 2.1, 'y', (18.2, 0, 77.2), 20), .3, 2) for y in (95, 138)]), 'phosphate', wear=1.2); m.add('dustcover', bevel(prism(rect(118, 68.2, 11, 4.2, 1.8), 'x', 19.2, 21.6), .7, 3), 'phosphate', wear=1.1, label='cover_catch')
def bolt(m):
    m.node('bolt', (0, 60, B), 'body')
    c = lathe([(-22, 0), (-22, 12.1), (30, 12.1), (31, 11.6), (74, 11.6), (75, 12.1), (131, 12.1), (131, 9), (124, 9), (124, 0)], 44, (0, 0, B), r=[0, 0, 0, 0, 0, 0, .7, .2, 0, 0], rn=1); c = cut(c, prism(slant(99, 91.5, 30, 5, 0, 2.2), 'x', 8.8, 20), join([box((12.4, 60 + i * 3.6, 83), (2.2, 1.5, 11)) for i in range(6)]), box((0, 98, 71.5), (30, 90, 5)), prism(rnd([(84, 88), (112, 88), (112, 104), (84, 104)], 3), 'x', -3.4, 3.4))
    c, bk = split(bevel(c, .3, 1, only=lambda e: min(v.co.y for v in e.verts) > 82), lambda c, n: c.y < 56 or n.y > .9); m.add('bolt', bk, 'nitride', brush='ry', dens=.4, tp=False, label='carrier_back'); m.add('bolt', c, 'nitride', wear=1.0, brush='ry', dens=1.0, label='carrier'); m.add('bolt', cyl(86, 95, 3.1, 'z', (0, 104, 0), 32, .4), 'steel', label='campin', tp=False)
    m.add('bolt', bevel(union(box((0, 72, 100), (11.4, 34, 8)), cyl(76, 92, 4.6, 'y', (0, 0, 101.4), 32)), .6, 2), 'nitride', wear=1.2, dens=.7, tp=False, label='strike_lug')
    h = union(cyl(122, 139, 6.6, 'y', (0, 0, B), 48), orient(gear((0, 0, 0), (0, 0, 1), 9.4, 7, 8, 2.8, .25, .56), (0, 138.6, B), (0, 1, 0))); m.add('bolt', cut(h, cyl(143.6, 150, 4.9, 'y', (0, 0, B), 40)), 'steel', wear=.6, brush='ry', dens=.9, tp=False, label='bolthead')
    m.add('bolt', bevel(box((7.7, 135, B + 3.2), (3, 19, 4.4)), .5, 2), 'steel_dark', tp=False, label='extractor')
def lower(m):
    # rear part, magazine well and ring for the buffer tube: three pieces sunk into each other, so that each keeps clean edges
    body = [(-50.5, 68), (-50.5, 58), (-46, 49), (-34, 40.5), (-22, 35.5), (-6, 33.2), (86, 33.2), (90, 34), (90, 67.5), (-34, 67.5), (-38, 72), (-50.5, 72)]; o = prism(rnd(body, [0, 10, 6, 14, 24, 30, 0, 0, 0, 2, 0, 0], 9), 'x', -12.9, 12.9)
    o = bevel(o, .7, 3); o = cut(o, box((0, 34, 60), (17, 90, 30)), box((0, 56, 40), (8.4, 34, 30))); l = m.add('body', o, 'anodised', wear=0.6, label='lower')
    t = lathe([(TOWER[0], 13.6), (TOWER[0], 18.4), (TOWER[1], 18.4), (TOWER[1], 13.6)], 44, (0, 0, B), closed=True, r=[0, .7, .7, 0], rn=1); t = cut(t, box((0, -44, 111), (60, 40, 20))); m.add('body', bevel_at(t, .6, lambda x, y, z: z > 100.8), 'anodised', wear=.8, label='tower')
    for s in (-1, 1): m.add('body', cut(bevel(prism(rnd([(-50.6, 58), (-35.8, 58), (-35.8, 67.4), (-39, 84), (-50.6, 84)], [4, 2, 2, 4, 0]), 'x', s * 11, s * 17.4), .9, 3), cyl(12.2, 20, 5.2, 'x', (0, -43.6, 74), 26) if s > 0 else cyl(-20, -12.2, 5.2, 'x', (0, -43.6, 74), 26)), 'anodised', wear=.8, label='cheek')
    def ring(z, w, a, b, r): return [(u, v, z) for u, v in rect(0, (a + b) / 2, w, b - a, r, 4)]
    o = loft([ring(67.5, 30.0, 85, 159.2, 4), ring(24, 30.4, 85, 159.2, 4), ring(16, 34.0, 84.5, 161.5, 4), ring(2, 34.8, 84.5, 162, 4)]); o = cut(o, prism([(70, 14.5), (92, 14.5), (164, 6), (175, 6), (175, -20), (70, -20)], 'x', -40, 40))
    o = cut(o, join([prism(rnd([(94, 60.5), (143.5, 60.5), (143.5, 46), (135.5, 38), (94, 38)], 3, 4), 'x', s * 13.8, s * 30) for s in (-1, 1)])); o = cut(o, join([prism(slant(103.4 + i * 9.4, 29.6, 4.2, 8.6, 3, 1.9, 4), 'x', s * 14.0, s * 30) for s in (-1, 1) for i in range(5)]))
    bevel(o, 0.6, 2, 25); o = cut(o, prism(rnd(rect(0, 122.3, 23.6, 64.4), 2.6), 'z', -20, 90), loft([ring(z, w, a, b, 3) for z, w, a, b in ((22, 23.2, 90.4, 154.2), (1, 31, 86.4, 158.6))]))
    o = cut(o, box((0, 90, 60), (17, 12, 30))); bevel_at(o, .4, lambda x, y, z: z < 15.5 and abs(x) < 15 and 85.5 < y < 159.5); o, inn = split(o, lambda c, n: (abs(c.x) < 12 and 90 < c.y < 154.8) or c.z > 67.3); w = m.add('body', o, 'anodised', wear=0.6, dens=1.0, label='well'); m.add('body', inn, 'anodised', wear=1.0, dens=.4, tp=False, label='well_in'); l0, l = l, w
    # magazine-catch fence and bolt-catch bosses
    f = cut(prism(rect(97.5, 43, 21, 16.4, 5), 'x', 12, 16.0), prism(rect(97.5, 43, 14.6, 10.2, 3.6), 'x', 0, 30)); m.add('body', bevel(f, .7, 3), 'anodised', wear=1.0, label='fence')
    m.add('body', join([bevel(cyl(y - 2.6, y + 2.6, 3.3, 'y', (-14.6, 0, 58), 24), .5, 2) for y in (74.5, 86.5)]), 'anodised', wear=1.0, label='catch_boss'); m.add('body', rod([(-14.6, 71.2, 58), (-14.6, 90, 58)], 1.3, 20), 'steel', brush='ry')
    # trigger guard, part of the lower
    g = band(smooth2([(90, 30), (88.4, 17), (82, 5.5), (68, 1.2), (52, 1), (41, 4), (33, 13), (29, 26), (28, 36)], 5), 3.0); m.add('body', bevel(prism(g, 'x', -6.2, 6.2), .95, 3, 50), 'anodised', wear=1.0, label='guard')
    # pins
    for y, z, r in ((-24, 58.5, 3.9), (151.5, 58.5, 3.9)):
        for s in (-1, 1): m.add('body', lathe_x((s * (12.9 if y < 0 else 15.0), y, z), s, r), 'phosphate', wear=1.0, brush='rx', twin='takedown', dens=1.2, label='takedown')
    for y, z in ((52, 46.5), (66.5, 53)):
        for s in (-1, 1): m.add('body', pin((s * 12.9, y, z), (s, 0, 0), 2.1, .4), 'phosphate', wear=.9, twin='pin2', brush='rx', dens=1.2)
    # end plate with a sling socket, stays when the stock is changed
    e = prism(rnd([(-17.2, 74), (-17.2, 101), (17.2, 101), (17.2, 74), (11.5, 62), (-11.5, 62)], [5, 4, 4, 5, 4, 4]), 'y', PLATE, TOWER[0] + .4); m.add('body', bevel(e, .6, 2), 'phosphate', wear=1.1, label='endplate')
    for s in (-1, 1): m.add('body', qd((s * 17.2, -43.6, 74), (s, 0, 0), 6.0, 4.6, 4.6), 'nitride', twin='qd', dirt=.2, dens=1.1, label='qd')
    # marks
    k = 13.8; m.mark(marks.text('FALK 7', 6.0, 0.10), (-k, 122.5, 54.4), (-1, 0, 0), kind='engrave', depth=.22, color=(.62, .60, .54), on=l); m.mark(marks.crystal(9), (-k, 121, 44.6), (-1, 0, 0), depth=.2, on=l); m.mark(marks.text('ARA  F7-004182', 2.4), (-12.9, 60, 38.4), (-1, 0, 0), kind='engrave', depth=.16, color=(.30, .29, .27), on=l0)
    m.mark(marks.text('F7-004182', 2.6), (k, 122, 45), (1, 0, 0), kind='engrave', depth=.14, on=l); m.mark(marks.crystal(7), (k, 134, 55), (1, 0, 0), depth=.18, on=l)
    for s in (-1, 1):
        for q, y, z, c in (('auto', 42.6 if s < 0 else 38.6, 52, (.60, .03, .014)), ('one', 20, 64.0, (.60, .03, .014)), ('safe', 6.4, 52, (.72, .70, .64))): m.mark(marks.symbol(q, 4.4), (s * 12.9, y, z), (s, 0, 0), depth=.16, color=c, on=l0)
    return l
def lathe_x(at, s, r, pos=None, ax=None):
    o = lathe([(-1, r + .1), (.8, r + .1), (1.4, r - .4), (1.4, r * .62), (.7, r * .5), (.7, 0)], 24, axis='z'); return orient(o, pos or at, ax or (s, 0, 0))
def controls(m):
    # selector on both sides, pointing back: automatic fire
    m.node('safety', (0, 20, 52), 'body', moves=True)
    for s in (-1, 1):
        ln = 17 if s < 0 else 13; M_ = Matrix(((0, 0, s, s * 12.9), (-1, 0, 0, 20), (0, s, 0, 52), (0, 0, 0, 1))); up_ = lambda o: (move(o, M_), o.data.flip_normals())[0]     # drawn with the lever along +v, thickness away from the gun; the matrix mirrors, so the faces are turned back
        hub = lathe([(-1, 6.3), (2.5, 6.3), (3.2, 5.6), (3.2, 0)], 28, axis='z'); m.add('safety', up_(hub), 'phosphate', wear=1.3, dens=1.3, brush='rx', label='selhub')
        lv = loft([[(u, v, z) for u, v in rnd([(-3.6, -1), (-4.4, ln - 3), (-3, ln), (3, ln), (4.4, ln - 3), (3.6, -1)], 1.5, 4)] for z in (.8, 4.4)]); lv = cut(lv, turn(box((0, 4, 7.7), (30, 40, 6)), 'X', 5, (0, 9, 5))); bevel(lv, .55, 2); lv = cut(lv, join([box((0, ln - 2.4 - i * 2.1, 5.2), (14, .95, 2.2)) for i in range(5)])); lv = turn(lv, 'Z', 90)
        m.add('safety', up_(lv), 'phosphate', wear=1.3, dens=1.35, label='selector'); m.add('safety', screw((s * 15.9, 20, 52), (s, 0, 0), 2.2, .5, 'torx', 'button', 30), 'steel', twin='selscrew', dens=1.2, tp=False)
    # bolt catch: paddle on the left
    m.node('catch', (-14.6, 80.5, 58), 'body', moves=True)
    p = loft([[(x, y, z) for y, x in rnd([(80.5 - w, x0), (80.5 + w, x0), (80.5 + w, x1), (80.5 - w, x1)], .9, 3)] for z, w, x0, x1 in ((46, 5.6, -18.6, -14.4), (50, 5.9, -18.2, -14.2), (54, 4.2, -17.4, -13.6), (58, 3.2, -18.0, -12.6), (62, 3.4, -18.2, -13.6), (67, 5.6, -19.4, -15.4), (77, 6.8, -20.4, -17.0))]); bevel(p, .45, 2, 30); p = cut(p, join([box((-20.8, 80.5, 69 + i * 2.1), (2.6, 20, .95)) for i in range(4)])); m.add('catch', p, 'phosphate', wear=1.4, dens=1.35, label='boltcatch')
    # magazine release: button on the right, small paddle on the left
    m.node('release', (0, 97.5, 43), 'body', moves=True)
    b = prism(rect(97.5, 43, 13, 8.6, 3), 'x', 12, 17.6); b = cut(b, join([box((17.8, 97.5 - 4.4 + i * 2.2, 43), (1.5, .95, 12)) for i in range(5)])); m.add('release', bevel(b, .4, 2), 'phosphate', wear=1.4, dens=1.3, label='magrelease')
    q = prism(rnd([(92, 38.6), (103, 38.6), (105, 41), (105, 46), (100, 48), (92, 47)], 1.6), 'x', -17.2, -12); q = cut(q, join([box((-17.4, 94.6 + i * 2.2, 43), (1.4, .95, 14)) for i in range(5)])); m.add('release', bevel(q, .4, 2), 'phosphate', wear=1.4, dens=1.3, label='magrelease_l')
    m.node('trigger', (0, 52, 46.5), 'body'); m.add('trigger', trigger((0, 53, 46), 7.4, 33.5, 7, 5.4), 'nitride', wear=.9, dens=1.2, brush='x', label='trigger')
    # charging handle with latches on both sides
    m.node('charge', (0, -46, 105), 'body'); z0, z1 = 101.9, 109.6
    h = prism(rnd([(-15, -54.5), (15, -54.5), (17, -50), (15, -40), (6, -37), (-6, -37), (-15, -40), (-17, -50)], [2, 2, 2, 3, 1, 1, 3, 2]), 'z', z0, z1); m.add('charge', bevel(h, .7, 3), 'anodised', wear=1.0, dens=1.3, label='charge_body')
    m.add('charge', bevel(box((0, 22, 104.2), (11.6, 124, 5.2)), .5, 2), 'anodised', wear=1.1, dens=.5, tp=False, label='charge_bar')
    w = prism(rnd([(7.5, -46), (13, -40.6), (24, -39.2), (29, -42.5), (29.5, -52), (26, -57.4), (17, -57.8), (12, -55)], [2, 2, 3, 3, 3, 3, 2, 2]), 'z', z0 + 1.2, z1 - .9); bevel(w, .6, 2); w = cut(w, join([turn(box((29.9, -44.2 - i * 2.4, 106), (2.6, 1.1, 12)), 'Z', -4, (29, -48, 0)) for i in range(5)]), join([box((17.4 + i * 2.5, -57.9, 106), (1.1, 2.0, 12)) for i in range(4)])); m.both('charge', w, 'anodised', wear=1.15, dens=1.4, label='latch')
    for s in (-1, 1): m.add('charge', pin((s * 12.6, -47.6, z1 - 1), (0, 0, 1), 2.0, .9), 'steel_dark', wear=1.0, dens=1.3, twin='latchpin', brush='rz')
