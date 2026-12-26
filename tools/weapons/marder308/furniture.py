"""Pistol grip, precision stock with cheek rest and length wheel, steel magazine."""
from kit import *
from dims import *
def grip_(m):
    S = [((0, 4.5, 37), 26.0, 58, 2), ((0, 6.0, 29.5), 26.8, 50, -4), ((0, 6.2, 20), 28.0, 43, -10), ((0, 4.2, 6), 30.2, 39.6, -14), ((0, .2, -11), 31.8, 39.6, -15), ((0, -4.8, -30), 30.6, 38.4, -15), ((0, -10.0, -50), 30.0, 39.2, -14), ((0, -14.2, -64), 31.6, 43.0, -10), ((0, -16.4, -73), 34.0, 48.2, -5), ((0, -16.8, -78), 34.2, 49.0, -3)]
    g = m.add('body', grip(S, 44), 'polymer', color=BLK, wear=1.0, dens=0.7, label='grip')
    side = [(-3, 17), (8, 19), (15.8, 11), (9.4, -9), (4.4, -28), (0, -47), (-1.2, -59), (-13, -61), (-22.4, -60), (-17, -46), (-12, -28), (-7.4, -8), (-5, 6)]
    for s in (-1, 1): g.pattern('checker', rnd(side, 4), 'x', pitch=2.0, depth=.36, border=1.1, side=s)
    proud = lambda a, b, s, zt, zl: [((0, c[1] + s * b * k / 2, c[2]), w + a * k, d + b * k, t) for (c, w, d, t) in S for k in (max(.3, min(1, (zt + 1.5 - c[2]) / 12, (c[2] - zl + 1.5) / 9)),)]     # straps stand out in the middle and run flush at both ends
    big = proud(1.1, 1.5, -1, 14, -64); line = [(-70, 13), (-7, 13), (-7.4, 4), (-10.4, -10), (-15, -30), (-20, -48), (-26, -63), (-70, -63)]
    b = bevel(cut(grip(big, 44), prism(rnd(line, [0, 5, 10, 20, 20, 12, 3, 0]), 'x', -30, 30), op='INTERSECT'), .6, 3, 40); b = m.add('body', b, 'rubber', color=BLK, wear=.7, edge=.6, dens=0.8, label='backstrap'); b.pattern('ribs', None, 'x', pitch=2.8, depth=.32, angle=90)
    front = proud(.9, 1.2, 1, 9, -60); line = [(70, 7), (18, 7), (11.8, -8), (7.0, -26), (2.4, -46), (1.4, -58), (70, -58)]
    b = bevel(cut(grip(front, 44), prism(rnd(line, [0, 7, 20, 20, 16, 4, 0]), 'x', -30, 30), op='INTERSECT'), .6, 3, 40); b = m.add('body', b, 'rubber', color=BLK, wear=.8, edge=.6, dens=0.7, label='frontstrap'); b.pattern('ribs', None, 'x', pitch=4.2, depth=.42, angle=90)
    m.add('body', bevel(prism(superellipse(0, -17.0, 31.6, 46.4, 2.6, 40), 'z', -82, -76.6), .9, 2), 'rubber', color=BLK, wear=.8, label='grip_floor'); m.mark(marks.crystal(10), (0, -17, -82), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.35)
def stock(m):
    m.node('std_stock', (0, PLATE, B), 'body'); P0 = PLATE
    # buffer tube inside an aluminium sleeve with windows, clamped behind the end plate
    m.add('std_stock', lathe([(-140, 0), (-140, TUBE_R), (P0 + .6, TUBE_R), (P0 + .6, 0)], 72, (0, 0, B)), 'steel_dark', brush='ry', dens=.6, tp=False, label='buffer_tube')
    s_ = lathe([(P0 + .2, 14.4), (P0 + .2, 17.2), (P0 - 1, 18.2), (P0 - 13, 18.2), (P0 - 15, 17.6), (-126, 17.6), (-126, 14.4)], 64, (0, 0, B), closed=True, r=[0, .4, .5, .4, .4, 0, 0]); T = lambda o, a: move(turn(o, 'Y', a), (0, 0, B))
    s_ = cut(s_, join([T(prism(rnd([(-3.6, -119), (3.6, -119), (3.6, -80), (-3.6, -76)], 3, 2), 'z', 13, 24), a) for a in (-90, -45, 45, 90)]))
    s_ = cut(bevel_at(s_, .45, lambda x, y, z: math.hypot(x, z - B) > 15.6), join([T(box((0, P0 - 7, 18.8), (4.2, 9.0, 2.6)), a) for a in range(0, 360, 30)])); m.add('std_stock', s_, 'anodised_grey', wear=1.1, dens=1.1, brush='ry', label='sleeve')
    # body: beam over the tube, toe with a straight rest for a sand bag, hook for the off hand
    y0, y1 = -116, -290
    sec = lambda w, zt, zb, y, k=1: [(u, y, v) for u, v in rnd([(-w * .60, zt), (w * .60, zt), (w, zt - 10), (w, B - 9), (w * .58, zb), (-w * .58, zb), (-w, B - 9), (-w, zt - 10)], [5, 5, 6, 8, 4, 4, 8, 6], 3)]
    o = loft([sec(19.2, 103.6, 63.6, y0), sec(20.6, 105, 61.6, y0 - 7), sec(21.0, 105.4, 61, -180), sec(21.0, 105.4, 61, y1)])
    toe = prism(rnd([(-128, 72), (-290, 72), (-290, -15), (-216, -15), (-212, -11), (-212, -5.6), (-216, -2), (-237, 4), (-240, 9), (-233, 28), (-208, 50), (-176, 58), (-128, 60)], [0, 0, 3, 3, 3, 3, 4, 5, 5, 16, 26, 20, 0], 4), 'x', -12.6, 12.6); toe = cut(toe, prism(rnd([(-222, 57), (-277, 57), (-277, 10), (-252, 10), (-246, 28)], [9, 5, 5, 4, 14], 4), 'x', -30, 30)); o = union(o, toe)
    o = cut(o, cyl(-120.5, -100, TUBE_R + 3.6, 'y', (0, 0, B), 64)); bevel(o, .95, 1)
    o = cut(o, join([prism(rnd([(-282, 87.5), (-282, 79), (-262, 74), (-168, 74), (-160, 79), (-160, 87.5)], [2, 3, 5, 5, 3, 2], 4), 'x', s * 19.4, s * 30) for s in (-1, 1)]), join([box((s * 13.4, -222 - i * 10, -13), (3.2, 4.6, 9)) for s in (-1, 1) for i in range(6)])); bevel_at(o, .5, lambda x, y, z: (abs(x) > 18.6 and 72 < z < 89) or z < -7)
    o = cut(o, *[cyl(min(s * 15.3, s * 30), max(s * 15.3, s * 30), 5.5, 'x', (0, -142, 81), 28) for s in (-1, 1)]); k = m.add('std_stock', o, 'polymer', color=BLK, wear=.85, dens=0.42, label='stock')
    for s in (-1, 1):
        m.add('std_stock', cup((s * 20.9, -142, 81), (s, 0, 0), 6.6, 4.8, 4.8), 'steel_dark', twin='qds', label='qd_stock'); m.add('std_stock', screw((s * 20.0, -126.5, 72.5), (s, 0, 0), 3.0, 1.6, 'torx', 'button', 24), 'steel_dark', twin='stockscrew', wear=1.2, label='stock_screw')
        m.add('std_stock', bevel(prism(rnd([(-276, 77.4), (-262, 76.2), (-262, 85.2), (-276, 85.2)], 1.4), 'x', s * 18, s * 20.3), .4, 2), 'anodised_grey', wear=1.0, tp=False, label='inlay')
        m.mark(marks.crystal(6.4), (s * 20.3, -269, 80.8), (s, 0, 0), kind='laser')
    # cheek rest: shell on two posts, wheel on the right, scale on the left
    c0, c1 = -272, -168
    def sec2(y, q, zt): return [(u * q, y, v) for u, v in rnd([(-22.4, 90), (-24.2, 93), (-23.6, 106), (-15.4, zt - 3.2), (0, zt), (15.4, zt - 3.2), (23.6, 106), (24.2, 93), (22.4, 90)], [.6, 2, 8, 9, 20, 9, 8, 2, .6], 5)]
    c = loft([sec2(c1, .90, 116), sec2(c1 - 3, .965, 118.6), sec2(c1 - 11, 1.0, 120.6), sec2(-220, 1.0, 121.4), sec2(c0 + 9, 1.0, 121), sec2(c0 + 3, .97, 119.8), sec2(c0, .92, 117.4)])
    c = cut(c, prism(rnd(mirror([(0, 110.6), (12, 110.6), (21.7, 101.4), (21.7, 80), (0, 80)]), [0, 3, 6, 0, 0, 0, 6, 3]), 'y', c0 - 10, c1 + 10), prism(rnd([(-202, 80), (-206, 99.6), (-234, 99.6), (-238, 80)], [0, 5, 5, 0]), 'x', -40, 40))
    bevel(c, .8, 3, 40)
    c = carve(c, join([loft([[(s * x, u, v) for u, v in slant(-179 - i * 7.4, 101.5, 3.2 + k, 11 + k, 3.4, 1.5 + k / 2, 3)] for x, k in ((23.0, 0), (23.7, .3), (25, 2))], strip=False) for i in range(3) for s in (-1, 1)]))
    ch = m.add('std_stock', c, 'polymer', color=BLK, wear=.9, dens=0.55, label='cheek_rest')
    pad = loft([sec2(y, q, z + 1.7) for y, q, z in ((c1 - 7, .80, 119.0), (c1 - 10, .84, 120.4), (-220, .84, 121.4), (c0 + 10, .84, 121), (c0 + 7, .80, 119.6))]); pad = cut(pad, box((0, -220, 95), (80, 200, 30))); pd = m.add('std_stock', bevel(pad, .7, 2, 40), 'rubber', color=(.030, .030, .031), wear=.7, dens=0.55, label='cheek_pad'); pd.pattern('stipple', None, 'z', pitch=1.8, depth=.25, side=1)
    for y in (-190, -250): m.add('std_stock', cyl(98, 114, 4.8, 'z', (0, y, 0), 36, .4), 'steel', brush='rz', dens=.6, tp=False, label='post')
    m.add('std_stock', knurl((20.2, -220, 88), (1, 0, 0), 10.4, 6.6, 3.6, .8, 1.0, 'straight'), 'anodised_grey', wear=1.5, dens=1.1, label='cheek_wheel'); m.add('std_stock', screw((26.95, -220, 88), (1, 0, 0), 3.4, .5, 'hex', n=22), 'steel_dark', tp=False, label='wheel_screw')
    sc = m.add('std_stock', bevel(prism(rnd([(-229, 76), (-211, 76), (-211, 97.6), (-229, 97.6)], 2), 'x', -21.6, -18.6), .45, 2), 'anodised', wear=1.0, tp=False, label='scale'); m.mark(marks.ticks(9, 2.0, 5.4, 3.2, 4), (-21.6, -217.4, 87), (-1, 0, 0), (0, 1, 0), kind='print', color=CREAM, on=sc); m.mark(marks.text('+', 3), (-21.6, -225, 94), (-1, 0, 0), kind='print', color=CREAM, on=sc)
    # length wheel between two rods, butt plate, ribbed pad
    for z in (93, 8): m.add('std_stock', cyl(-304, -284, 5.4, 'y', (0, 0, z), 40, .3), 'steel', brush='ry', dens=.7, tp=False, label='rod')
    m.add('std_stock', lathe([(-297.6, 0), (-297.6, 13.6), (-296.8, 14.4), (-292.2, 14.4), (-291.4, 13.6), (-291.4, 0)], 24, (0, 0, 45), wob=lambda i, n, y: -.8 * (i % 2) if -297 < y < -292 else 0), 'anodised_grey', wear=1.4, label='length_wheel'); m.add('std_stock', cyl(-304, -284, 4.4, 'y', (0, 0, 45), 36), 'steel_dark', brush='ry', tp=False, label='length_screw')
    pl = lambda a, b, w, zt, zb, r: prism(rnd([(-w * .74, zb), (w * .74, zb), (w, zb + 30), (w, zt - 15), (w * .72, zt), (-w * .72, zt), (-w, zt - 15), (-w, zb + 30)], [r, r, 40, 10, 6, 6, 10, 40], 6), 'y', a, b)
    m.add('std_stock', bevel(pl(-304.6, -298.4, 19.6, 108.6, -20, 7), .8, 2), 'anodised', wear=1.2, dens=0.4, label='butt_plate')
    p = pl(-326, -304, 21.4, 111, -22.5, 8); p = cut(p, prism(rnd([(-340, -40), (-340, 125), (-314, 125), (-316.4, 107), (-320.6, 74), (-320.6, 14), (-323, -12), (-316, -26), (-310, -40)], [0, 0, 6, 30, 60, 60, 6, 8, 0], 8), 'x', -40, 40)); bevel(p, 1.8, 2, 40); p = cut(p, join([box((0, -324.2, z), (60, 9.4, 2.4)) for z in range(-8, 104, 8)])); bevel_at(p, .3, lambda x, y, z: y < -317 and -10 < z < 104, 1); m.add('std_stock', p, 'rubber', color=BLK, wear=.6, dens=0.4, label='butt_pad')
def magazine(m):
    """Twenty rounds, pressed steel body with ribs and count holes, polymer foot."""
    m.node('magazine', MAG, 'body'); m.node('std_magazine', MAG, 'magazine'); m.sock('sock_mag', MAG, 'magazine')
    a, b, h = 97.4, 172.2, 11.5; zb = -84.0
    def ring(z, w=h, d=0): return [(u, v, z) for u, v in rnd([(-w, a - d), (w, a - d), (w, b - 9), (w - 1.6, b - 5), (w - 1.6, b + d), (-w + 1.6, b + d), (-w + 1.6, b - 5), (-w, b - 9)], [2.6, 2.6, 1, 1, 2.6, 2.6, 1, 1], 4)]
    o = loft([ring(70), ring(zb)]); o = cut(o, prism([(x, y) for x, y in rect(0, 134, 20.6, 71.4, 2)], 'z', 30, 90), box((0, 168, 72), (13, 16, 13)))
    bevel(o, .45, 2); hole = [(-9, 104), (-34, 104), (-59, 104)]
    # pressed relief: grooves along the back edge, steps in front, all as real geometry
    o = carve(o, join([loft([[(s * x, u, v) for u, v in slant(131.5, z, 52 + k, 5.0 + k, 0, 2.4 + k / 2, 2)] for x, k in ((10.7, 0), (11.2, .2), (11.8, 1.6))], strip=False) for z in (-4, -17, -30, -43, -56, -69) for s in (-1, 1)]), join([cyl(min(s * 9.6, s * 20), max(s * 9.6, s * 20), 2.4, 'x', (0, 104.6, z), 18) for z in (-10.5, -36.5, -62.5) for s in (-1, 1)]))
    inn = part(o, lambda c, n: abs(c.x) < 10.4 and a + 1 < c.y < b - 1 and c.z > 28)
    m.add('std_magazine', inn, 'steel_dark', wear=1.0, tp=False, dens=0.25, label='mag_in'); q = m.add('std_magazine', o, 'phosphate', wear=1.35, dens=0.65, label='mag_body')
    for n, z in ((10, -10.5), (15, -36.5), (20, -62.5)):
        for s in (-1, 1): m.add('std_magazine', cyl(min(s * 8, s * 10.4), max(s * 8, s * 10.4), 2.3, 'x', (0, 104.6, z), 18), 'brass', tp=False, twin='count', dens=.8, label='count'); m.mark(marks.text(str(n), 3.0, .12), (s * h, 112, z + 6.8), (s, 0, 0), kind='print', color=(.50, .48, .42), on=q)
    # welded seam at the back, stop ledge at the well
    m.add('std_magazine', bevel(prism(rnd([(a - 2.2, 8), (a + 1, 11), (a + 1, -72), (a - 2.2, -68)], 1), 'x', -4.2, 4.2), .6, 2), 'phosphate', wear=1.5, dens=.7, label='mag_spine')
    f = loft([[(u, v, z) for u, v in rect(0, 134.8 + d, w, l, 5, 3)] for z, w, l, d in ((-78, 26.6, 79, 0), (-80, 28.4, 81.4, 0), (-89, 29.4, 84.4, .6), (-94, 28.6, 83.4, .6), (-96, 26, 80.6, .6))]); f = cut(bevel(f, .5, 1, 30), join([box((s * 15.2, 106 + i * 4.6, -88), (3, 1.8, 13)) for i in range(4) for s in (-1, 1)] + [box((s * 15.2, 164 - i * 4.6, -88), (3, 1.8, 13)) for i in range(4) for s in (-1, 1)])); fp = m.add('std_magazine', f, 'polymer', color=BLK, wear=1.4, dens=0.6, label='floorplate'); m.mark(marks.crystal(11), (0, 135.4, -96), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.4, on=fp); m.mark(marks.text('7.62 x 20', 3.2, .11), (-14.6, 135, -86.6), (-1, 0, 0), kind='emboss', depth=.3, on=fp, reach=3)
    # feed lips, two rounds, follower
    lips = [prism(rnd([(s * 11.3, 62), (s * 11.3, 73.4), (s * 6.4, 76.2), (s * 5.7, 74.8), (s * 9.7, 72.4), (s * 9.7, 62)], [0, 3, .4, .4, 2.4, 0]), 'y', 101, 150) for s in (-1, 1)]; m.add('std_magazine', bevel(join(lips), .3, 2), 'steel_dark', wear=1.7, label='lips')
    for i in range(2):
        for q, mt in zip(cartridge('762x51', ((3.4 if i else -3.4), 99.8, 69.2 - i * 8.6), (0, .9996, .02), 16 - 6 * i), ('brass', 'copper', 'brass')): m.add('std_magazine', q, mt, tp=False, dens=.75, brush='ry', twin=f'mr{i}{mt}' if mt == 'copper' else None, label='round')
    m.add('std_magazine', bevel(box((0, 135, 46), (19.4, 68, 12), 3), .8, 2), 'polymer', color=(.05, .06, .05), tp=False, dens=0.25, label='follower')
