"""Grip, stock, magazine."""
from kit import *
from dims import *
def grip_(m):
    S = [((0, 5, 38.5), 24.4, 57, 2), ((0, 6.2, 31), 25.2, 49, -5), ((0, 5.6, 22), 26.2, 41.5, -12), ((0, 2.6, 8), 28.0, 37.6, -17), ((0, -2.2, -8), 29.2, 37.2, -19), ((0, -8.2, -26), 28.4, 36.2, -19), ((0, -14.2, -44), 28.0, 36.8, -18), ((0, -19.6, -60), 29.2, 39.4, -14), ((0, -22.4, -71), 29.8, 41.6, -8), ((0, -23.2, -76), 29.6, 41.8, -4)]
    g = m.add('body', grip(S, 48), 'polymer', color=TANP, wear=.9, dens=.75, label='grip')
    # back strap: own part, slightly proud, with a seam around it
    big = [((0, c[1] - .7, c[2]), w + 1.2, d + 1.6, t) for (c, w, d, t) in S]; line = [(-70, 60), (-19, 60), (-17.5, 28), (-11.5, 9), (-14.6, -8), (-20.5, -26), (-27, -44), (-32, -57), (-36, -66), (-80, -66)]
    b = bevel(cut(grip(big, 48), prism(rnd(line, [0, 0, 14, 14, 20, 20, 20, 8, 3, 0]), 'x', -30, 30), op='INTERSECT'), .6, 3, 40); b = m.add('body', b, 'rubber', color=BLK, wear=.7, dens=.9, label='backstrap'); b.pattern('ribs', None, 'x', pitch=2.6, depth=.3, angle=90)
    side = [(-6, 23), (15, 24), (21, 13), (14.5, -8), (5.5, -30), (-3, -58), (-18, -62), (-29, -58), (-23, -44), (-16, -26), (-10, -8), (-6.5, 8)]
    for s in (-1, 1): g.pattern('stipple', rnd(side, 4), 'x', pitch=1.5, depth=.32, border=1.0, side=s)
    ft = lambda z: 22.4 - .36 * (14 - z) if z < 14 else 24
    m.add('body', join([bevel(prism(rnd([(ft(z) - 4, z + 1.2), (ft(z) + 1.0, z + 1.0), (ft(z) + .5, z - 1.4), (ft(z) - 4.6, z - 1.2)], .6), 'x', -7, 7), .35, 2, warn=False) for z in range(-54, 14, 7)]), 'polymer', color=TANP, wear=1.3, label='grip_ribs')
    m.add('body', bevel(prism(superellipse(0, -23.6, 27.6, 39.6, 2.6, 40), 'z', -79.4, -75.4), .7, 2), 'rubber', color=BLK, wear=.8, label='grip_floor'); m.mark(marks.crystal(9), (0, -23.5, -79.4), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.35)
def stock(m):
    m.node('std_stock', (0, PLATE, B), 'body')
    # buffer tube: thread, castle nut, rib with the position holes
    t = lathe([(PLATE + .6, 0), (PLATE + .6, 14.2), (PLATE - 13, 14.2), (PLATE - 14, TUBE_R), (-128, TUBE_R), (-131, 13), (-131, 0)][::-1], 72, (0, 0, B), r=[0, 1.5, 1.5, 0, 0, 0, 0]); rib = cut(prism(rnd([(-7, 70.5), (-7, 65.8), (7, 65.8), (7, 70.5), (5, 78), (-5, 78)], [0, 1.6, 1.6, 0, 0, 0]), 'y', -126, -76), join([cyl(60, 69.4, 3.2, 'z', (0, y, 0), 16) for y in (-87, -103)])); m.add('std_stock', bevel(rib, .5, 2), 'anodised', wear=1.1, label='tube_rib'); m.add('std_stock', t, 'anodised', wear=1.0, brush='ry', dens=.8, label='tube')
    n = lathe([(PLATE + .2, 14), (PLATE + .2, 18.6), (PLATE - 9, 18.6), (PLATE - 9, 14)], 40, (0, 0, B), closed=True, r=[0, .7, .7, 0], rn=1); n = cut(n, join([turn(box((18.8, PLATE - 7.4, B), (4.2, 6, 5.2)), 'Y', 45 * i, (0, 0, B)) for i in range(8)])); m.add('std_stock', n, 'phosphate', edge=.5, wear=1.2, dens=1.1, label='castle')
    y0, y1 = -112, -262                                                                     # body over the tube
    sec = lambda w, zt, zb, y, q=0: [(u * (1 - q / w), y, v + (-q if v > B else q * .6)) for u, v in rnd([(-w * .56, zt), (w * .56, zt), (w, zt - 9.5), (w, B - 8), (w * .55, zb), (-w * .55, zb), (-w, B - 8), (-w, zt - 9.5)], [13, 13, 13, 7, 4, 4, 7, 13], 4)]     # q: how far the outline is drawn in, for the rounded front edge
    o = loft([sec(19.6, 104.0, 61, y0, 2.3), sec(19.6, 104.0, 61, y0 - .5, 1.2), sec(19.6, 104.0, 61, y0 - 1.4, .4), sec(19.6, 104.0, 60.6, y0 - 2.8), sec(20, 104.2, 60, y0 - 14), sec(20.2, 104.4, 60, -190), sec(20.4, 104.6, 60, y1)]); o = cut(o, cyl(-117, -100, TUBE_R + .5, 'y', (0, 0, B), 56), box((0, -112, 68), (15, 14, 13)))
    toe = prism(rnd([(-150, 66), (-262, 66), (-262, -19), (-246, -19), (-236, 6), (-188, 42), (-150, 47)], [0, 0, 2, 6, 14, 18, 6]), 'x', -11.5, 11.5); toe = cut(toe, prism(rnd([(-196, 58), (-250, 58), (-250, 8), (-243, 8), (-238, 14)], [5, 5, 3, 3, 6]), 'x', -30, 30)); o = union(o, bevel(toe, 1.1, 1))
    o = cut(o, join([prism(slant(-152 - i * 15, 85.6, 5.4, 12.5, -5, 2.6, 3), 'x', s * 18.0, s * 30) for s in (-1, 1) for i in range(4)])); bevel_at(o, .5, lambda x, y, z: abs(x) > 17.5 and 79 < z < 92.4 and -208 < y < -140); o = cut(o, *[cyl(min(s * 15.6, s * 30), max(s * 15.6, s * 30), 5.4, 'x', (0, -238, 82), 26) for s in (-1, 1)]); k = m.add('std_stock', o, 'polymer', color=TANP, wear=.8, dens=.57, label='stock')
    lv = prism(rnd([(-120, 58), (-160, 58), (-178, 48), (-178, 43), (-158, 48.5), (-120, 51)], [3, 0, 4, 2, 6, 3]), 'x', -5.2, 5.2); m.add('std_stock', bevel(lv, .9, 3), 'polymer', color=BLK, wear=1.2, label='lever')
    for s in (-1, 1): m.add('std_stock', qd((s * 20.2, -238, 82), (s, 0, 0), 6.6, 4.8, 4.4), 'nitride', dirt=.2, twin='qds', label='qd_stock'); m.add('std_stock', pin((s * 5.2, -129, 54.5), (s, 0, 0), 2.2, .4), 'steel_dark', twin='levpin')
    # rubber pad with ribs
    pd = [(-261, 104.5), (-261, -20.5), (-272, -23), (-279, -16), (-284, 12), (-286, 45), (-284.5, 80), (-279, 99), (-272, 105.5)]; p = prism(rnd(pd, [1, 1, 5, 8, 30, 60, 30, 8, 5], 4), 'x', -20.5, 20.5); p = bend(p, lambda x, y, z: (x * (.62 + .38 * min(1, max(0, (z + 24) / 88)) ** .8), y, z)); p = bevel(p, 1.4, 2, 40); p = cut(p, join([box((0, -288.5, z), (60, 11, 2.2)) for z in range(-4, 98, 7)])); m.add('std_stock', p, 'rubber', color=BLK, dens=.5, wear=.6, label='pad')
    m.mark(marks.crystal(11), (-20.4, -214, 92), (-1, 0, 0), kind='emboss', depth=.35, on=k); m.mark(marks.crystal(11), (20.4, -214, 92), (1, 0, 0), kind='emboss', depth=.35, on=k)
def magazine(m):
    m.node('magazine', MAG, 'body'); m.node('std_magazine', MAG, 'magazine'); m.sock('sock_mag', MAG, 'magazine')
    zt, R, zs = 73.0, 400.0, 18.0
    def at(s):                                                                            # s = way down from the top
        if s < zt - zs: return 122.3, zt - s, 0.0
        a = (s - (zt - zs)) / R; return 122.3 + R * (1 - math.cos(a)), zs - R * math.sin(a), a
    def ring(s, w, d, r=3, off=0, groove=0):
        y, z, a = at(s); out = []
        for u, v in rnd([(-w / 2, -d / 2), (-w / 2, -d * .30), (-w / 2, d * .16), (-w / 2, d / 2), (w / 2, d / 2), (w / 2, d * .16), (w / 2, -d * .30), (w / 2, -d / 2)], [r, .01, .01, r * 1.4, r * 1.4, .01, .01, r], 3): out.append((u, y + (v + off) * math.cos(a), z + (v + off) * math.sin(a)))
        return out
    m_ = [ring(0, 22.2, 60.8), ring(8, 22.8, 61.4), ring(57, 22.8, 61.4), ring(59.6, 23.0, 61.6), ring(61.4, 26.0, 64.4)]; s = 96.0
    while s < 172: m_ += [ring(s, 26.0, 64.4), ring(s + 1, 26.0, 66.2), ring(s + 5, 26.0, 66.2), ring(s + 6, 26.0, 64.4)]; s += 9.6         # grip ribs in front and at the back
    m_ += [ring(181, 26.0, 64.4)]; o = loft(m_, breaks=(4,)); o = cut(o, prism(rect(0, 122.3, 17.6, 54.5, 2), 'z', 40, 90), box((0, 153, 74), (12, 14, 16)))
    # sides: channel with the round-count window, two gripping fields
    path = [(s_, *at(s_)) for s_ in range(66, 172, 7)]; strip = lambda a, b, u, w: band([(y + u * math.cos(t), z + u * math.sin(t)) for s_, y, z, t in path if a < s_ < b], w)
    bevel(o, .5, 2, 32); o = cut(o, *[prism(strip(60, 175, -4, 11), 'x', sx * 11.7, sx * 20) for sx in (-1, 1)]); bevel_at(o, .4, lambda x, y, z: abs(x) > 11.5 and -110 < z < 10 and 100 < y < 138)
    o, inn = split(o, lambda c, n: c.z > 12.5); m.add('std_magazine', inn, 'polymer', color=BLK, wear=1.2, dens=.55, label='magtop'); b = m.add('std_magazine', o, 'polymer', color=BLK, wear=1.0, dens=.85, label='magbody')
    for sx in (-1, 1): b.pattern('dots', strip(94, 175, 15.5, 22), 'x', pitch=2.4, depth=.28, border=.8, side=sx); b.pattern('dots', strip(94, 175, -20, 14), 'x', pitch=2.4, depth=.28, border=.8, side=sx)
    win = [prism(strip(70, 168, -4, 5.4), 'x', sx * 10, sx * 12.3) for sx in (-1, 1)]; m.add('std_magazine', bevel(join(win), .6, 2), 'polymer', color=(.055, .048, .036), rough=-.25, wear=.4, label='window')
    fl = loft([ring(177, 28.0, 67), ring(179, 29.4, 69.5), ring(186, 29.6, 70), ring(189, 28.4, 68.6), ring(190, 26, 66)]); bevel(fl, .5, 2, 30); f = m.add('std_magazine', fl, 'polymer', color=BLK, wear=1.3, dens=.8, label='floorplate'); _, yb, zb, ab = (0, *at(190)); m.mark(marks.crystal(10), (0, yb, zb), (0, math.sin(ab), -math.cos(ab)), (0, 1, 0), kind='emboss', depth=.4, on=f)
    for i in range(2):                                                                    # rounds under the lips
        ca, bu, pr = cartridge('556', ((3.2 if i else -3.2), 94.2, 69.6 - i * 7.4), (0, .9995, .03), 16 - 6 * i)
        for q, mt in ((ca, 'brass'), (bu, 'copper'), (pr, 'brass')): m.add('std_magazine', q, mt, tp=False, dens=.7, twin=f'mr{i}{mt}{q is pr}', brush=None)
    lips = [prism(rnd([(s * 11.2, 66), (s * 11.2, 75.6), (s * 5.4, 77.4), (s * 5.0, 75.8), (s * 8.9, 73.6), (s * 8.9, 66)], .7), 'y', 94, 138) for s in (-1, 1)]; m.add('std_magazine', bevel(join(lips), .35, 2), 'polymer', color=BLK, wear=1.6, label='lips')
    for n, s_ in ((10, 74), (20, 116), (30, 157)):
        y, z, a = at(s_)
        for sx in (-1, 1): m.mark(marks.text(str(n), 3.4, .12), (sx * 13.1, y + 13 * math.cos(a), z + 13 * math.sin(a)), (sx, 0, 0), kind='print', color=(.45, .43, .38), on=b, reach=3)
