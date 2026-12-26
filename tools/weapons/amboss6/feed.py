"""Feed tray, feed cover with its mechanism, belt of linked rounds, ammunition box."""
from kit import *
from dims import *
def tray(m):
    top = 95.7; cx, cz = -41.5, 87.2; path = [(32.5, 92.0), (28, 95.2), (24, top), (cx, top)] + [(cx - 8.5 * math.sin(a), cz + 8.5 * math.cos(a)) for a in [math.radians(9 * i) for i in range(1, 11)]] + [(-50.2, 78.5)]
    o = prism(band(path, 2.4), 'y', 147, 231); o = cut(o, box((0, 197, 96), (12.4, 74, 10)), join([prism(rect(x, 189, 5, 46, 2.4), 'z', 90, 100) for x in (-29, 16)]), box((-51, 197, 80), (8, 34, 9)))
    m.add('body', bevel(o, .45, 2), 'nitride', wear=1.3, brush='x', dens=.95, label='tray')
    for y in (151.5, 227.5): m.add('body', bevel(prism(rnd([(-43, 95), (-43, 98.4), (-39, 101), (-24, 101), (-24, 95)], 1.2), 'y', y - 1.7, y + 1.7), .4, 2), 'nitride', wear=1.3, dens=.9, label='tray_guide')
    for y in (150.5, 227.5): m.add('body', bevel(prism(rnd([(-19, 91), (-50, 91), (-50, 85), (-30, 62), (-19, 62)], [0, 0, 2, 6, 0]), 'y', y - 2, y + 2), .5, 2), 'phosphate', wear=1.2, dens=.7, label='tray_bracket')
    m.add('body', bevel(prism(rnd([(-36, 97.0), (-24, 97.6), (-20, 100.6), (-22.4, 101), (-26, 98.6), (-36, 98)], .3), 'y', 184.6, 192.0), .3, 1), 'steel', wear=1.4, tp=False, dens=.8, label='hold_pawl'); m.add('body', rivet((-33, 189, 98), (0, 0, 1), 1.7, .6, 16), 'steel', tp=False, dens=.8, label='pawl_rivet')
    # hinge halves on the receiver
    y, z = HINGE[1:]; lug = [prism(rnd([(231.6, 95.4), (249.6, 95.4), (249.6, 99), (y + 4.2, 107.2), (y - 4.4, 107.2), (y - 5.4, 101)], [0, 0, 1, 4.6, 4.6, 1], 6), 'x', *sorted((s * 14.6, s * 21.6))) for s in (-1, 1)]
    for l in lug: m.add('body', bevel(l, .5, 2), 'phosphate', wear=1.4, dens=1.1, label='hinge_lug')
    for s in (-1, 1): m.add('body', stud((s * 21.6, y, z), (s, 0, 0), 2.8, 1.0, 22), 'steel', wear=1.4, dens=1.2, brush='rx', twin='hingepin', label='hinge_pin')
def cover(m):
    m.node('cover', HINGE, 'body')
    o = prism(rnd(mirror([(0, 122), (12.4, 122), (21.9, 112.4), (21.9, 96.5), (0, 96.5)]), [0, 3, 5, .8, 0, .8, 5, 3], 5), 'y', 62, 233.6)
    w = prism(rnd([(-39.5, 111.5), (-36.5, 115), (-18, 118.4), (18, 118.4), (31, 115), (34, 111.5), (34, 97.5), (-39.5, 97.5)], [2.5, 3, 0, 0, 3, 2.5, 1, 1], 4), 'y', 148, 230.6); o = union(o, w)
    o = cut(o, prism([(56, 90), (56, 126), (73, 126), (62.8, 108), (62.8, 90)], 'x', -30, 30))
    o = cut(o, *[prism(mirror([(0, 118.6), (11, 118.6), (18.7, 110.8), (18.7, 82), (0, 82)]), 'y', *q) for q in ((76, 147), (151, 228))], box((-2.7, 189.5, 100), (68.6, 77, 26.4)), box((-46, 191, 99.6), (30, 71, 20)), box((44, 195, 98), (30, 42, 18)))
    o = cut(o, join([move(turn(prism(rect(0, 0, 11.5, 5.2, 2.5), 'z', -1.1, 6), 'Y', -10.4), (-27.4, 163.5 + i * 13, 116.7)) for i in range(5)]), join([move(turn(prism(rect(0, 0, 7.5, 5.2, 2.5), 'z', -1.0, 6), 'Y', 14.7), (25.2, 163.5 + i * 13, 116.5)) for i in range(5)]))
    o = cut(o, join([prism(rnd([(92, 101.5), (140, 101.5), (140, 110), (98, 110), (92, 105)], 2.2), 'x', s * 20.9, s * 30) for s in (-1, 1)]))
    bevel(o, .6, 2, 33); i = part(o, lambda c, n: (abs(c.x) < 18.9 and c.z < 119 and 75.5 < c.y < 228.4 and (n.z < -.5 or abs(n.y) > .5 or n.x * c.x < 0)) or (150 < c.y < 228.6 and c.z < 113.3 and -37.6 < c.x < 32 and (n.z < -.5 or n.x * c.x < 0 or abs(n.y) > .5)))
    k = m.add('cover', o, 'phosphate', wear=1.0, dens=1.12, label='cover'); m.add('cover', i, 'phosphate', wear=1.0, dens=.5, keep=True, tp=False, label='cover_inside')
    m.add('cover', rail(73.4, 233, TOP, 4.4, .4, first=slot(-3)), 'anodised', wear=1.05, dens=1.2, label='rail')
    for q in (-3, 3, 9, 11): m.add('cover', screw((0, slot(q), TOP - 3.1), (0, 0, 1), 2.35, 1.1, 'torx', 'cap', 24, q * 31), 'steel_dark', wear=1.1, dens=1.3, tp=False, twin='railscrew', label='rail_screw')
    for q in range(-3, 12, 2): m.mark(marks.text(str((q + 5) // 2), 2.1, .1), (-7.6, slot(q) + 5, TOP), (0, 0, 1), (0, 1, 0), kind='print', color=CREAM)
    # middle knuckle of the hinge
    y, z = HINGE[1:]; h = prism(rnd([(230, 99), (y + 1, 97.8), (y + 5.2, 101), (y + 5.2, 105), (y + 1.5, 108.2), (233, 116), (230, 116)], [0, 4, 4, 4, 4, 0, 0], 6), 'x', -14.0, 14.0); m.add('cover', bevel(h, .5, 2), 'phosphate', wear=1.3, dens=1.1, label='cover_hinge')
    # latch: two pads squeezed together at the back
    for s in (-1, 1):
        p = prism(rnd([(67, 101), (88, 101), (88, 110.6), (72, 110.6), (67, 106)], 2), 'x', *sorted((s * 21.4, s * 26.4))); p = cut(p, join([box((s * 26.9, 70.5 + i * 2.9, 106), (2.0, 1.4, 14)) for i in range(6)])); m.add('cover', bevel(p, .5, 2), 'steel_dark', wear=1.6, dens=1.3, label='latch_pad')
        m.add('cover', bevel(prism(rnd([(64.6, 99.4), (90.4, 99.4), (90.4, 112), (71, 112), (64.6, 106)], 2.4), 'x', *sorted((s * 21.4, s * 22.9))), .4, 2), 'phosphate', wear=1.2, dens=1.1, label='latch_frame')
        for q in (154.5, 224.5): m.add('cover', rivet(((-36.6 if s < 0 else 31.4), q, 114.9), (-.17 if s < 0 else .25, 0, 1), 1.9, .7, 18), 'phosphate', wear=.55, tp=False, twin='wingriv', label='wing_rivet')
    # flared sheet at the mouth, where the belt goes in
    f = prism(band([(-38, 111.6), (-41, 111.8), (-44.4, 114.2)], 1.6), 'y', 158, 224.6); m.add('cover', bevel(f, .4, 2), 'phosphate', wear=.9, dens=1.1, label='mouth')
    m.mark(marks.text('SPITZE VORN', 2.4), (-18.2, 112, 116.9), (-.707, 0, .707), (.707, 0, .707), kind='print', color=CREAM, on=k); m.mark(marks.symbol('arrow', 6), (-20.9, 116, 105.8), (-1, 0, 0), (0, 0, 1), depth=.18, color=CREAM, on=k)
def mechanism(m):
    """Inside of the cover: visible as soon as it is opened."""
    P_ = smooth2([(1, 78), (-3, 104), (-9, 140), (-9, 172), (-3, 198), (3, 214)], 4); a = prism(band(P_, [13 - 2.5 * i / 20 for i in range(len(P_))]), 'z', 110.2, 117.2); a = cut(a, prism(band(P_[2:-3], 7.6), 'z', 100, 114.6)); m.add('cover', bevel(a, .5, 1), 'steel_dark', wear=1.6, dens=.6, tp=False, label='feed_arm')
    m.add('cover', cyl(107.4, 118.4, 4.2, 'z', (1, 80, 0), 32, .5), 'steel', wear=1.4, dens=.6, brush='rz', tp=False, label='arm_pin'); m.add('cover', cyl(108, 114, 3.0, 'z', (3, 209, 0), 24, .4), 'steel', wear=1.4, dens=.6, tp=False, label='arm_pin2')
    s = bevel(prism(rnd([(-26, 199), (20, 199), (20, 219), (-26, 219)], 2.5), 'z', 109.6, 112.9), .5, 2); m.add('cover', s, 'steel_dark', wear=1.6, dens=.6, tp=False, label='feed_slide')
    for y0, y1, dx in ((174, 183.0, 0), (190.5, 197.4, 6), (214, 224, 0)): m.add('cover', bevel(prism(rnd([(-19 + dx, 112), (-19 + dx, 108.8), (-9 + dx, 107.6), (-4.4 + dx, 104.4), (-2.6 + dx, 105.2), (-3.4 + dx, 112)], [0, 1, 3, .4, .4, 0]), 'y', y0, y1), .35, 2), 'steel', wear=1.5, dens=.6, tp=False, label='pawl')
    m.add('cover', cyl(170, 227, 1.9, 'y', (-15, 0, 110.6), 20, .3), 'steel', dens=.5, tp=False, label='pawl_pin'); m.add('cover', spring((-15, 185.6, 110.6), (-15, 189.6, 110.6), 3.0, .5, 3, 8, 14), 'steel', dens=.5, tp=False, label='pawl_spring')
    for y in (168.5, 202.6): m.add('cover', bevel(prism(band(smooth2([(-35, 112.6), (-26, 109.6), (-10, 108.6), (8, 108.6), (15, 112.4)], 5), 1.3), 'y', y - 2.2, y + 2.2), .3, 1, 50), 'steel', wear=1.4, dens=.6, tp=False, label='round_guide')
    for x in (-13, 13): m.add('cover', bevel(prism(rect(x, 106, 3.4, 72, 1.6), 'z', 113.6, 118.6), .4, 1), 'phosphate', dens=.5, tp=False, label='cover_rib')
def round_():
    """One round with its link, at the origin, belt running to -x, link on top. Two loops hold this round, one between them holds the next."""
    n = 18; L = 44.7
    case = lathe([(.3, 0), (.3, 2.3), (0, 2.45), (0, 4.45), (.3, 4.78), (1.05, 4.78), (1.25, 4.15), (2.3, 4.15), (3.1, 4.76), (36.2, 4.50), (37.0, 4.36), (39.1, 3.40), (40.0, 3.21), (L, 3.21), (L + .02, 2.85)], n); bullet = lathe([(L - .6, 2.84)] + [(47.2 + 10.2 * t, max(.35, 2.84 * (1 - t ** 2.1))) for t in (0, .25, .5, .7, .86, .96, 1)] + [(57.45, 0)], n); primer = lathe([(.32, 2.35), (.3, 2.2), (.12, 2.05), (.1, 1.4), (.16, 0)][::-1], 16)
    r, p = 5.42, PITCH; A = arc(0, 0, r, 90, 238, 9)[::-1]; A = [(-x, z) for x, z in A]                                # far side of this round
    A = [(x, z) for x, z in A] + [(-p * .28, r + .05), (-p * .72, r + .05)]; C_ = [(-p + -x, z) for x, z in arc(0, 0, r, 90, 238, 9)]; C_ = [(-p - (x + p), z) for x, z in C_]; B_ = [(-p * .28, r + .05), (-p * .72, r + .05)] + C_
    loops = [prism(band(A, .82), 'y', a, b) for a, b in ((12.6, 17.4), (27.2, 32.0))] + [prism(band(B_, .82), 'y', 18.0, 26.6)]; web = prism([(-p * .24, 13.0), (-p * .24, 31.6), (-p * .76, 31.6), (-p * .76, 13.0)], 'z', r - .24, r + .2)
    return case, bullet, primer, join([*loops, web])
def belt(m):
    m.node('belt', (0, BASE, 103.0), 'body'); P_ = belt_poses(16); src = [tris(o) for o in round_()]; print('belt', len(P_), [tuple(round(v, 1) for v in p) for p in P_])
    for i, (x, z, a) in enumerate(P_):
        if z < 24: break
        R = rot('Y', 180 - a); M_ = Matrix.Translation((x, BASE, z)) @ R; free = 3 <= i <= 11; n = 'belt'
        if free: n = m.node(f'round_{i}', (x, BASE, z), 'belt', rot=R)
        for q, (mt, br) in zip(src, (('brass', 'ry'), ('copper', 'ry'), ('brass', None), ('phosphate', None))): m.add(n, copy(q, M_), mt, wear=1.1 if mt != 'phosphate' else .2, dens=1.1, twin=f'round_{mt}{br}{q is src[2]}', brush=br, dirt=.4, tp=q is not src[2], paint=False, label=f'{mt}_{i}')
    m.add('belt', copy(src[3], Matrix.Translation((PITCH, BASE, 103.0))), 'phosphate', wear=.2, dirt=.4, dens=1.1, twin='round_phosphateNoneFalse', tp=False, paint=False, label='link_out')
def box_(m):
    """Box for 100 rounds, hangs on the bracket under the receiver; lid with a snap, chimney for the belt."""
    m.node('magazine', MAG, 'body'); m.node('std_magazine', MAG, 'magazine'); m.sock('sock_mag', MAG, 'magazine'); y0, y1 = 145, 238; x0, x1 = -71.0, 19.0; G = dict(color=GREENP)
    o = prism(rnd([(x0, 27.6), (x1, 27.6), (x1, -76), (x1 - 10, -86), (x0 + 10, -86), (x0, -76)], [0, 0, 7, 7, 7, 7], 6), 'y', y0, y1)
    o = cut(o, prism(rnd([(157, 17), (228, 17), (228, -70), (221, -75), (164, -75), (157, -70)], 4), 'x', x0 - 5, x0 + 1.5), prism(rnd([(157, 17), (228, 17), (228, -70), (221, -75), (164, -75), (157, -70)], 4), 'x', x1 - 1.5, x1 + 5))
    pn = rnd([(-62, 17), (-4, 17), (-4, -70), (-10, -76), (-56, -76), (-62, -70)], 4); o = cut(o, prism(pn, 'y', y0 - 5, y0 + 1.5), prism(rnd([(-62, 17), (11, 17), (11, -70), (5, -76), (-56, -76), (-62, -70)], 4), 'y', y1 - 1.5, y1 + 5), prism(rnd([(2.6, 14), (9.4, 14), (9.4, -68), (2.6, -68)], 3), 'y', y0 - 5, y0 + 1.2), prism(rnd([(-55, 157), (3, 157), (3, 226), (-55, 226)], 5), 'z', -92, -84.6)); bevel(o, 1.1, 3, 40)
    b = m.add('std_magazine', o, 'polymer', wear=1.15, dens=.8, label='box', **G)
    for i in range(5): m.add('std_magazine', bevel(prism(rect(192.5, 5.5 - i * 17.2, 60, 5.6, 2.7, 4), 'x', x0 + .3, x0 + 2.4), .7, 2), 'polymer', wear=1.3, dens=.8, label='box_rib', **G); m.add('std_magazine', bevel(prism(rect(192.5, 5.5 - i * 17.2, 60, 5.6, 2.7, 4), 'x', x1 - 2.4, x1 - .3), .7, 2), 'polymer', wear=1.2, dens=.5, label='box_rib', **G)
    for i in range(3): m.add('std_magazine', bevel(prism(rect(-26 + (i - 1) * 21, -29, 5.6, 76, 2.7, 4), 'y', y1 - 2.4, y1 - .3), .7, 2), 'polymer', wear=1.2, dens=.5, label='box_rib', **G)
    m.add('std_magazine', prism(rnd([(3.1, 13.5), (8.9, 13.5), (8.9, -67.5), (3.1, -67.5)], 2.8), 'y', y0 + .5, y0 + 3), 'polymer', color=(.050, .032, .014), rough=-.34, wear=.4, dens=.9, label='box_window')
    for i, t in enumerate(('100', '75', '50', '25')): m.mark(marks.text(t, 3.0, .12), (-1.0 if i else -1.6, y0, 11 - i * 25), (0, -1, 0), kind='print', color=CREAM, on=b)
    m.mark(marks.text('100', 13, .12), (-33, y0 + 1.5, 2), (0, -1, 0), kind='print', color=CREAM, on=b); m.mark(marks.text('PATRONEN\n5.56x45\nGEGURTET', 4.4, .11), (-33, y0 + 1.5, -25), (0, -1, 0), kind='print', color=CREAM, on=b); m.mark(marks.stripe(46, 2.4, .1), (-33, y0 + 1.5, -44), (0, -1, 0), kind='print', color=(.50, .30, .03), on=b); m.mark(marks.crystal(16), (-33, y0 + 1.5, -60), (0, -1, 0), kind='emboss', depth=.3, on=b)
    # lid, slightly wider, with the mouth
    l = prism(rnd([(x0 - .7, 27.2), (x0 - .7, 34), (x0 + 5, 38.4), (x1 - 4, 38.4), (x1 + .7, 34), (x1 + .7, 27.2)], [.5, 4, 4, 4, 4, .5], 5), 'y', y0 - .7, y1 + .7); l = cut(l, box((-58.4, 194.6, 33), (16.6, 74, 30))); m.add('std_magazine', bevel(l, .9, 3, 40), 'polymer', wear=1.3, dens=.85, label='lid', **G)
    c = prism(rnd(rect(-58.4, 194.6, 20.4, 78), 3.5), 'z', 33, 48.4); c = cut(c, prism(rnd(rect(-58.4, 194.6, 15.6, 73), 1.6), 'z', 20, 60), box((-50, 194.6, 50), (12, 60, 9))); m.add('std_magazine', bevel(c, .7, 2, 40), 'polymer', wear=1.4, dens=1.0, label='chimney', **G)
    for s in (-1, 1):                                                                     # claws round the bracket
        k = prism(rnd([(s * 17.4, 37.6), (s * 21.2, 37.6), (s * 21.2, 45.4), (s * 14.2, 45.4), (s * 14.2, 42.6), (s * 17.4, 41.2)], .5), 'y', 152, 233); m.add('std_magazine', bevel(k, .5, 2), 'phosphate', wear=1.2, dens=.7, label='claw')
    # snap at the back, release tab above it
    m.add('std_magazine', bevel(prism(rnd([(-46, 34), (-20, 34), (-20, 19), (-24, 14), (-42, 14), (-46, 19)], 2.5), 'y', y0 - 3.0, y0 - .2), .5, 2), 'phosphate', wear=1.2, dens=1.0, label='snap'); m.add('std_magazine', rod([(-43, y0 - 4, 30), (-43, y0 - 4.6, 21), (-40, y0 - 4.8, 18), (-26, y0 - 4.8, 18), (-23, y0 - 4.6, 21), (-23, y0 - 4, 30)], 1.3, 12), 'steel', wear=1.3, dens=.9, tp=False, label='snap_wire'); m.add('std_magazine', cyl(-45, -21, 2.2, 'x', (0, y0 - 3.6, 31), 20, .4), 'steel_dark', wear=1.3, dens=.9, tp=False, label='snap_axis')
    m.node('release', (0, 146, 39), 'magazine', moves=True); t = prism(rnd([(149, 36), (149, 41.6), (143, 41.6), (134.6, 39), (134.6, 34.4), (138, 34.4), (142, 36)], [0, 0, 2, 2, 1, 1, 2]), 'x', -9, 9); t = cut(t, join([box((-6 + i * 3, 134.2, 37), (1.4, 2.4, 14)) for i in range(5)])); m.add('release', bevel(t, .25, 1), 'phosphate', wear=1.2, dens=1.0, label='box_release')
