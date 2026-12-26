"""Folding stock with cheek rest and butt, magazine."""
from kit import *
from dims import *
def stock(m):
    m.node('std_stock', (0, HINGE, SZ), 'body')
    # knuckle, block and spar
    m.add('std_stock', bevel(cyl(43.5, 54.7, 6.0, 'z', (SX, HINGE - .5, 0), 36), .5, 2), 'coat', color=OLIVE, wear=1.3, label='stock_knuckle')
    m.add('std_stock', bevel(prism(rnd([(SX - 5.2, HINGE - 3.4), (SX + 4, HINGE - 1.2), (13.0, HINGE - 1.2), (14.6, HINGE - 3), (14.6, HINGE - 24), (-14.6, HINGE - 24), (SX - 4.4, HINGE - 13)], [0, 0, 1, 1, 1, 1, 3]), 'z', 43.8, 54.4), .5, 2), 'coat', color=OLIVE, wear=1.3, label='hinge_block')
    fr = [(-61.4, 36.5), (-61.4, 62.5), (-300 + 36, 62.5), (-264, -36), (-257, -40), (-206, -40), (-198, -34), (-190, -12), (-150, 18), (-112, 34), (-104, 36.5)]
    o = prism(rnd(fr, [1.5, 3, 2, 3, 3, 4, 8, 18, 30, 12, 6], 6), 'x', -13.6, 13.6)
    win = [(-150, 44), (-246, 44), (-250, 40), (-250, -14), (-245, -20), (-218, -20), (-208, -11), (-158, 27)]; o = cut(o, prism(rnd(win, [9, 3, 3, 4, 4, 12, 16, 10], 6), 'x', -30, 30))
    o = cut(o, join([prism(rnd([(-74, 42.5), (-134, 42.5), (-140, 47), (-140, 56.5), (-74, 56.5)], 3.2), 'x', s * 11.6, s * 26) for s in (-1, 1)]), join([prism(rnd([(-213, -26), (-252, -26), (-252, -33), (-211, -33)], 2), 'x', s * 11.6, s * 26) for s in (-1, 1)]), join([box((s * 15.4, -200, -38.6), (9.4, 160, 5)) for s in (-1, 1)]))
    o = cut(o, join([prism(rnd([(-8.6, y), (8.6, y), (8.6, y + 24), (-8.6, y + 24)], 2.4, 3), 'z', 61, 70) for y in (-146, -118, -90)]))
    o = cut(o, cyl(7, 30, 4.8, 'x', (0, -256.8, 20), 24), cyl(-30, -7, 4.8, 'x', (0, -256.8, 20), 24)); bevel(o, .8, 2); f = m.add('std_stock', o, 'coat', color=OLIVE, wear=1.0, dens=.6, label='stock_frame')
    m.add('std_stock', knurl((14.0, HINGE - 12, 49.2), (1, 0, 0), 5.2, 4.6, 1.3, .4, .8), 'steel_dark', wear=1.5, dens=1.2, label='fold_button'); m.add('std_stock', lathe([(13, 0), (13, 7.4), (15.2, 7.4), (15.2, 0)], 48, (0, HINGE - 12, 49.2), 'x', r=.4), 'anodised', brush='rx', label='fold_ring')
    m.mark(marks.symbol('arrow', 7), (-11.6, -84, 49.5), (-1, 0, 0), kind='print', color=(.40, .38, .31), on=f); m.mark(marks.text('LS-9', 5, .1), (-11.6, -108, 49.5), (-1, 0, 0), depth=.2, on=f)
    # cheek rest: polymer shell on two posts, clamped by a wheel
    y0, y1 = -256, -152
    def sec(y, k, zt): return [(u * k, y, v) for u, v in rnd([(-13, 58), (-17.4, 66), (-17.0, 82), (-11.5, zt - 3.4), (0, zt), (11.5, zt - 3.4), (17.0, 82), (17.4, 66), (13, 58)], [1, 3, 9, 9, 14, 9, 9, 3, 1], 5)]
    c = loft([sec(y1, .90, 97.6), sec(y1 - 3, .97, 100.2), sec(y1 - 10, 1.0, 102), sec(-205, 1.02, 102.6), sec(y0 + 8, 1.0, 102), sec(y0 + 2, .97, 101), sec(y0, .92, 99)]); c = cut(c, prism(rnd(mirror([(0, 90), (8, 90), (14.0, 80), (14.4, 50), (0, 50)]), [0, 3, 4, 0, 0, 0, 4, 3]), 'y', y0 + 5, y1 - 5)); c = cut(c, prism(rnd([(-172, 50), (-172, 66), (-166, 71), (-242, 71), (-236, 66), (-236, 50)][:2] + [(-178, 71), (-230, 71), (-236, 66), (-236, 50)], [0, 4, 4, 4, 4, 0]), 'x', -30, 30))
    ch = m.add('std_stock', bevel(c, .8, 3, 40), 'polymer', color=BLK, wear=.8, dens=.85, label='cheek_rest'); ch.pattern('stipple', rnd([(-13, y0 + 10), (13, y0 + 10), (13, y1 - 11), (-13, y1 - 11)], 5), 'z', depth=.22, border=1.0, side=1)
    for y in (-184, -224): m.add('std_stock', cyl(56, 92, 4.6, 'z', (0, y, 0), 36, .4), 'steel', brush='rz', wear=1.0, dens=.8, label='post'); m.add('std_stock', lathe([(61.6, 0), (61.6, 8.4), (65.2, 8.4), (65.2, 0)], 48, (0, y, 0), 'z', r=.5), 'anodised', brush='rz', dens=.8, label='post_ring')
    m.add('std_stock', knurl((13.4, -204, 53.4), (1, 0, 0), 8.6, 7.0, 1.6, .5, 1.0, 'straight'), 'anodised', wear=1.5, dens=1.1, label='cheek_wheel'); m.add('std_stock', screw((20.4, -204, 53.4), (1, 0, 0), 2.8, .5, 'hex', n=30), 'steel_dark', tp=False, label='wheel_screw')
    for y in range(5): m.mark(marks.stripe(.35, 3.2 if y % 2 == 0 else 2.0), (-13.6, -196 - y * 4, 53.4), (-1, 0, 0), kind='print', color=(.40, .38, .31), on=f)
    # butt: plate on two rods, wheel between them, ribbed rubber
    for z in (52, -12): m.add('std_stock', cyl(-288, -258, 5.2, 'y', (0, 0, z), 40, .3), 'steel', brush='ry', dens=.8, label='rod')
    m.add('std_stock', knurl((0, -272.4, 18), (0, 1, 0), 12.4, 7.0, 1.7, .55, .9, 'straight'), 'anodised', wear=1.4, label='length_wheel'); m.add('std_stock', cyl(-288, -258, 3.6, 'y', (0, 0, 18), 36), 'steel', brush='ry', tp=False, label='length_screw')
    pl = lambda y0, y1, w, zt, zb, r: prism(rnd([(-w * .82, zb), (w * .82, zb), (w, zb + 26), (w, zt - 14), (w * .7, zt), (-w * .7, zt), (-w, zt - 14), (-w, zb + 26)], [r, r, 40, 9, 6, 6, 9, 40], 6), 'y', y0, y1)
    m.add('std_stock', bevel(pl(-285.6, -279, 17.6, 94, -41, 8), .8, 2), 'anodised', wear=1.2, dens=.5, label='butt_plate')
    p = pl(-314, -285, 19.6, 97, -44, 9); p = bend(p, lambda x, y, z: (x, y, z)) ; p = cut(p, prism(rnd([(-330, -60), (-330, 110), (-303.5, 110), (-306, 92), (-311.2, 60), (-311.2, -5), (-314.2, -36), (-307, -48), (-300, -60)], [0, 0, 6, 30, 60, 60, 6, 8, 0], 8), 'x', -40, 40)); bevel(p, 1.8, 2, 40); p = cut(p, join([box((0, -314.6, z), (60, 9, 2.4)) for z in range(-28, 90, 8)])); bevel_at(p, .3, lambda x, y, z: y < -309 and -30 < z < 90, 1)
    m.add('std_stock', p, 'rubber', color=BLK, wear=.6, dens=.5, label='butt_pad')
    m.add('std_stock', screw((0, -285.4, 80), (0, 1, 0), 2.6, 6.8, 'hex', 'cap', 20), 'steel_dark', tp=False, twin='padscrew', label='pad_screw'); m.add('std_stock', screw((0, -285.4, -30), (0, 1, 0), 2.6, 6.8, 'hex', 'cap', 20), 'steel_dark', tp=False, twin='padscrew', label='pad_screw')
    for s in (-1, 1): m.add('std_stock', cup((s * 13.6, -256.8, 20), (s, 0, 0), 5.4, 4.2, 6, 20), 'steel_dark', tp=False, label='qd_butt')
def magazine(m):
    """Steel-lipped box for five .338 rounds, double stack to single feed."""
    m.node('magazine', MAG, 'body'); m.node('std_magazine', MAG, 'magazine'); m.sock('sock_mag', MAG, 'magazine')
    o = prism(rnd([(106, 62), (204, 62), (204, 24), (206, 21), (206, -38), (203, -41), (107, -47), (104, -44), (104, 21), (106, 24)], [2, 2, 3, 2, 3, 2, 2, 3, 2, 3], 4), 'x', -14.6, 14.6); o = cut(o, prism(rect(0, 155, 25.2, 93, 2), 'z', 30, 80)); bevel(o, 1.0, 2)
    o = cut(o, join([prism(slant(y, -9, 6.0, 50, 2.6, 2.6), 'x', s * 13.6, s * 20) for y in (124, 139, 154, 169, 184) for s in (-1, 1)])); bevel_at(o, .4, lambda x, y, z: abs(x) > 13.2 and 114 < y < 196 and -36 < z < 18)
    i = part(o, lambda c, n: abs(c.x) < 13 and 107 < c.y < 203 and c.z > 28); m.add('std_magazine', i, 'polymer', color=BLK, dens=.35, wear=.5, keep=True, tp=False, label='mag_body_inside'); b = m.add('std_magazine', o, 'polymer', color=BLK, wear=1.1, dens=.62, label='mag_body')
    fl = prism(rnd([(101.6, -45), (204.5, -38.8), (207.5, -42.5), (207, -49), (103, -55.2), (100.4, -52)], [1.5, 1.5, 3, 3, 3, 3]), 'x', -16.8, 16.8); fl = cut(fl, join([box((s * 17.4, 112 + i * 4.0, -50), (2.4, 1.6, 20)) for i in range(4) for s in (-1, 1)])); fp = m.add('std_magazine', bevel(fl, .8, 2), 'polymer', color=BLK, wear=1.4, dens=.62, label='floorplate')
    m.mark(marks.crystal(11), (0, 155, -52.1), (0, .06, -1), (0, 1, 0), kind='emboss', depth=.4, on=fp, reach=3); m.mark(marks.text('338\n5x', 2.6, .11), (-14.6, 197, -30), (-1, 0, 0), kind='print', color=(.40, .38, .33), on=b)
    # feed lips in steel, two rounds on the follower
    for s in (-1, 1):
        l = prism(rnd([(s * 13.4, 40), (s * 13.4, 60), (s * 11.0, 66.6), (s * 6.0, 68.6), (s * 5.4, 67.4), (s * 9.6, 65.2), (s * 11.8, 59.4), (s * 11.8, 40)], [0, 4, 3, .4, .4, 2.5, 4, 0]), 'y', 108, 202); l = cut(l, box((s * 8, 187, 70), (12, 34, 12))); m.add('std_magazine', bevel(l, .3, 2), 'steel_dark', wear=1.5, dens=.6, label='lips')
    for i, (x, z) in enumerate(((0, 60.4), (4.8, 47.5))):
        for k, (q, mt) in enumerate(zip(cartridge('338', (x, 108.6, z), (0, 1, 0), 20 if i == 0 else 12), ('brass', 'copper', 'brass'))): m.add('std_magazine', q, mt, tp=False, dens=.75, brush='ry', twin=f'round{i}{k}', label='round') if i == 0 or k < 2 else None
    m.add('std_magazine', bevel(box((0, 156, 36), (24, 90, 8), 3), .8, 2), 'polymer', color=(.30, .10, .02), tp=False, dens=.5, label='follower')
