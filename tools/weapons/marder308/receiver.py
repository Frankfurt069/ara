"""Upper receiver, dust cover, bolt carrier, charging handle."""
from kit import *
from dims import *
TAU = 2 * math.pi
R = 19.6                                                                                  # tunnel, outside
def upper(m):
    y0, y1 = RECV; a = lambda t: (R * math.cos(math.radians(t)), B + R * math.sin(math.radians(t)))
    half = [(0, 111), (10.4, 111), (10.4, 103.6), (11.1, 101.2), a(49)] + [a(t) for t in range(43, -26, -6)] + [(17.3, 74.2), (17.2, 64.6), (0, 64.6)]
    o = prism(mirror(half), 'y', y0, y1)
    # machined flats on both sides, relief behind the front ring and in front of the rear end
    o = cut(o, prism(rnd([(-18, 74.6), (-24, 80), (-24, 94), (138, 94), (150, 84), (150, 74.6)], [2, 3, 0, 0, 4, 2], 4), 'x', -30, -18.0), prism(rnd([(76, 72), (76, 97.6), (174, 97.6), (174, 72)], 2.5, 4), 'x', 18.3, 30))
    # pockets in the riser under the rail
    o = cut(o, join([prism(slant(-14 + i * 20.02, 106.3, 11.4, 5.4, 2.4, 1.5, 2), 'x', s * 9.0, s * 14) for i in range(9) for s in (-1, 1)]))
    # line along the shoulder
    o = cut(o, join([move(turn(prism(rect(0, 62, 2.2, 176, 1.09, 4), 'z', -.9, 5), 'Y', s * 48), (s * R * math.sin(math.radians(48)), 0, B + R * math.cos(math.radians(48)))) for s in (-1, 1)]))
    bevel(o, 0.5, 2)
    o = cut(o, cyl(-70, 200, 15.2, 'y', (0, 0, B), 64), box((0, 40, 102.4), (12.8, 260, 13.2)), box((0, 135, 68), (24.4, 77, 22)), prism(slant(125, 85.2, 78, 20.4, 0, 3.6, 5), 'x', 5, 30))
    bevel_at(o, .5, lambda x, y, z: x > 15.5 and 84 < y < 166 and 73 < z < 97)
    inn = part(o, lambda c, n: math.hypot(c.x, c.z - B) < 15.6 or (abs(c.x) < 6.8 and 95 < c.z < 109.2) or (abs(c.x) < 12.5 and c.z < 74) or n.z < -.95); rt = part(o, lambda c, n: c.x > 12.6 and c.z < 100)
    u = m.add('body', o, 'anodised_grey', wear=0.75, dens=1.15, label='upper'); m.add('body', inn, 'anodised_grey', wear=.4, tp=False, dens=0.2, label='upper_in'); ur = m.add('body', rt, 'anodised_grey', wear=.8, dens=0.8, label='upper_r')
    m.add('body', rail(-36, 182.6, TOP, 5.2, first=slot(-9)), 'anodised_grey', wear=0.95, dens=1.35, label='rail')
    # front ring round the barrel nut
    g = lathe([(168.5, 17), (170.5, R + .9), (182.8, R + .9), (182.8, 17)], 64, (0, 0, B), closed=True, r=.5, rn=2); g = cut(g, box((0, 176, 115), (22, 40, 24)), box((0, 176, 60), (60, 40, 9.6))); m.add('body', g, 'anodised_grey', wear=.9, label='front_ring')
    # barrel extension with the lug recesses, feed ramps
    e = lathe([(163.5, 11.6), (163.5, 15.2), (186, 15.2), (186, 6), (172, 6), (171, 11.6)], 36, (0, 0, B), closed=True); e = cut(e, join([box((11.2 * math.cos(TAU * i / 8 + .39), 166, B + 11.2 * math.sin(TAU * i / 8 + .39)), (4, 7, 4)) for i in range(8)])); m.add('body', bevel(e, 0.25, 1), 'steel', wear=0.8, brush='ry', dens=0.6, label='extension')
    m.add('body', join([bevel(prism([(157, 66.5), (166, 66.5), (166, 74.5), (164, 74.5)], 'x', s * 5.6 - 4, s * 5.6 + 4), .5, 2) for s in (-1, 1)]), 'steel', dens=0.6, tp=False, label='ramp')
    # case deflector: a wedge with a hollowed back
    d = prism(rnd([(16, 62), (16, 88), (21, 88), (26, 84.4), (26.4, 80.6)], [0, 0, 2, 2.4, 3], 5), 'z', 77.6, 97.4); d = cut(d, turn(box((24, 70, 105), (40, 90, 16)), 'X', 13, (22, 86, 96)), turn(box((29, 76, 73), (30, 60, 10)), 'Y', 28, (18, 76, 78.6))); m.add('body', bevel(d, 1.1, 3), 'anodised_grey', wear=1.2, label='deflector')
    # forward assist
    a_ = Vector((0.74, -0.67, 0.0)).normalized(); at = Vector((14.8, 49, 87.5))
    m.add('body', orient(lathe([(-14, 0), (-14, 9.4), (5.2, 9.4), (5.2, 7), (2.4, 7), (2.4, 0)], 32, axis='z', r=0.8, rn=2), at, a_), 'anodised_grey', wear=1.0, label='assist_house'); m.add('body', orient(cyl(1, 8.6, 4.6, 'z', n=40), at, a_), 'steel', brush='ry', label='assist_rod')
    k = lathe([(0, 0), (0, 7.6), (6.4, 7.6), (6.4, 5.6), (5.6, 4.8), (5.6, 3.4), (6.4, 2.6), (6.4, 0)], 60, axis='z', rn=2, r=[0, .7, .7, .2, .2, .2, .2, 0], wob=lambda i, n, al: -.55 * (i % 4 in (0, 3)) if .9 < al < 5.6 else 0); m.add('body', orient(k, at + a_ * 7.6, a_), 'phosphate', wear=1.3, dens=1.3, label='assist_knob')
    m.add('body', rollpin((10.6, 44, 100.6), (.62, 0, .78), 1.4, .15, 14), 'steel', twin='roll14', label='assist_pin')
    # hinge of the cover: rod, bosses, spring
    m.add('body', rod([(19.8, y, 72.2) for y in (84.5, 125, 167)], 1.35, 20), 'steel', brush='ry', label='cover_rod')
    for y, w in ((86.8, 3.6), (164.6, 3.4)): m.add('body', bevel(union(cyl(y - w / 2, y + w / 2, 2.7, 'y', (19.8, 0, 72.2), 28), box((17.6, y, 72.4), (4.4, w, 4.8))), 0.35, 2), 'anodised_grey', wear=1.2, label='cover_boss')
    m.add('body', spring((19.8, 110, 72.2), (19.8, 134, 72.2), 2.1, 0.38, 12, 5, 8), 'steel', dens=.8, tp=False, label='cover_spring')
    m.mark(marks.text('KAL. 7.62x51', 3.2), (-18.0, 28, 88.0), (-1, 0, 0), kind='laser', on=u); m.mark(marks.text('SALZWERK  NR 3-000817', 2.1), (-18.0, 28, 81.6), (-1, 0, 0), kind='laser', on=u)
    m.mark(marks.code(6.5, seed=308), (-18.0, 78, 85), (-1, 0, 0), kind='laser', on=u); m.mark(marks.stripe(34, .5), (-18.0, 112, 87.6), (-1, 0, 0), kind='laser', on=u); m.mark(marks.text('SELBSTLADER', 2.1), (-18.0, 111, 82.6), (-1, 0, 0), kind='laser', on=u)
    for i, k_ in enumerate(range(-8, 12, 4)): m.mark(marks.text(f'T{i + 1}', 2.5, .12), (0, slot(k_) + P / 2, TOP), (0, 0, 1), (0, 1, 0), kind='laser')
def cover(m):
    """Dust cover, open: hangs beside the magazine well. Pivot on its rod."""
    x = 19.8; z = 72.2; m.node('dustcover', (x, 125, z), 'body')
    c = bevel(prism(rnd([(89, 50.2), (162.4, 50.2), (162.4, 71), (89, 71)], [4.4, 4.4, .6, .6]), 'x', x - .5, x + 1.1), 0.45, 2); m.add('dustcover', c, 'phosphate', wear=1.0, label='cover')
    lip = prism(rnd([(91.4, 52.6), (160, 52.6), (160, 68.6), (91.4, 68.6)], 2.8), 'x', x + .8, x + 2.3); lip = cut(lip, prism(rnd([(94.4, 55.6), (157, 55.6), (157, 65.6), (94.4, 65.6)], 2), 'x', x + 1.5, x + 9)); m.add('dustcover', bevel(lip, .35, 2), 'phosphate', wear=1.3, label='cover_rim')
    m.add('dustcover', join([bevel(prism(rect(125, z_, 50, 1.6, .7), 'x', x + 1.2, x + 2.1), .3, 1) for z_ in (58.4, 62.8)]), 'phosphate', wear=1.3, label='cover_ribs')
    m.add('dustcover', join([bevel(cyl(y - 5, y + 5, 2.3, 'y', (x, 0, z), 20), .3, 2) for y in (99, 148)]), 'phosphate', wear=1.2, label='cover_eyes'); m.add('dustcover', bevel(prism(rect(150, 60.6, 9, 4.6, 1.8), 'x', x + 1, x + 4.2), .7, 3), 'steel', wear=1.2, label='cover_catch')
def bolt(m):
    m.node('bolt', (0, 60, B), 'body')
    c = lathe([(-24, 0), (-24, 14.4), (30, 14.4), (31, 13.8), (76, 13.8), (77, 14.4), (148, 14.4), (148, 11), (140, 11), (140, 0)], 56, (0, 0, B), rn=2, r=[0, .8, .4, .4, .4, .4, .8, .2, 0, 0])
    c = cut(c, prism(slant(108, 92, 34, 5.6, 0, 2.6), 'x', 10.6, 24), join([box((14.4, 66 + i * 4.2, 82), (2.2, 1.8, 12)) for i in range(7)]), box((0, 108, 69.5), (34, 100, 6)), prism(rnd([(92, 88), (124, 88), (124, 106), (92, 106)], 3), 'x', -3.8, 3.8)); bevel(c, .3, 2)
    bk = part(c, lambda c, n: c.y < 60 or n.y > .9 or c.x < -6); m.add('bolt', bk, 'steel', color=(.30, .295, .285), brush='ry', tp=False, dens=0.25, label='carrier_back'); m.add('bolt', c, 'steel', color=(.30, .295, .285), wear=.8, brush='ry', dens=1.05, label='carrier'); m.add('bolt', cyl(86, 98, 3.6, 'z', (0, 114, 0), 32, .4), 'steel_dark', label='campin', tp=False)
    m.add('bolt', bevel(union(box((0, 80, 100), (11.4, 38, 8)), cyl(84, 102, 4.6, 'y', (0, 0, 102.4), 32)), .6, 2), 'steel_dark', wear=1.2, dens=.7, tp=False, label='gaskey')
    h = union(cyl(138, 156, 7.8, 'y', (0, 0, B), 48), orient(gear((0, 0, 0), (0, 0, 1), 11.0, 7, 8, 3.1, .25, .56), (0, 155.6, B), (0, 1, 0))); m.add('bolt', cut(h, cyl(160.8, 170, 6.2, 'y', (0, 0, B), 40)), 'steel_dark', wear=.8, brush='ry', dens=.9, tp=False, label='bolthead')
    m.add('bolt', bevel(box((9.2, 152, B + 3.4), (3.2, 20, 5)), .5, 2), 'steel_dark', tp=False, label='extractor')
def charge(m):
    """T-handle with a large latch on both sides."""
    m.node('charge', (0, -46, 106), 'body'); z0, z1 = 102.8, 110.2
    h = prism(rnd([(-13, -57), (13, -57), (16, -52.5), (16, -45), (9, -39.5), (6, -38), (-6, -38), (-9, -39.5), (-16, -45), (-16, -52.5)], [2.5, 2.5, 3, 3, 1, 1, 1, 1, 3, 3]), 'z', z0, z1); h = cut(h, prism(rnd([(-8.6, -55), (8.6, -55), (6.6, -46), (-6.6, -46)], 1.8), 'z', z1 - 1.1, z1 + 5)); hb = m.add('charge', bevel(h, .55, 2), 'anodised', wear=1.1, dens=1.3, label='charge_body')
    m.add('charge', bevel(box((0, 28, 105.2), (11.8, 136, 5)), .5, 2), 'anodised', wear=1.1, dens=.45, tp=False, label='charge_bar')
    # latch: swept-back wing, thicker at the end, grooves on top and in front
    w = prism(rnd([(8.6, -47), (15, -41.4), (25, -41.2), (33, -46.6), (33.8, -56), (29.4, -62.6), (20.6, -62.6), (13.2, -57)], [2, 3, 5, 3, 4, 3, 4, 3], 5), 'z', z0 + .6, z1 - .6); w = cut(w, prism([(8, 95), (40, 95), (40, 105.4), (28, 104.2), (20, 101.5), (8, 101.5)], 'y', -80, -30)); bevel(w, .7, 3)
    w = cut(w, join([box((19.6 + i * 2.9, -54.5, z1 - .2), (1.2, 12.5, 2.2)) for i in range(5)]), join([box((21 + i * 2.6, -63, 106), (1.2, 2.2, 12)) for i in range(4)])); m.both('charge', w, 'anodised', wear=1.3, dens=1.4, label='latch')
    for s in (-1, 1): m.add('charge', pin((s * 12.4, -48.6, z1 - .7), (0, 0, 1), 2.3, 1.0, n=20), 'steel', wear=1.2, dens=1.3, twin='latchpin', brush='rz', label='latchpin')
    m.mark(marks.crystal(6.6), (0, -51.2, z1 - 1.1), (0, 0, 1), (0, 1, 0), kind='laser', on=hb)
