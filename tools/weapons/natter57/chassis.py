"""Polymer chassis: stock, grip, trigger guard, controls, butt pad, bolt group, folding front grip."""
from kit import *
from dims import *
OUT = [(126, DECK), (126, 55), (111, 55), (105, 36), (96, 33), (20, 33.5), (-26, 33.5), (-44, 41), (-108, 41), (-121, 25), (-181, 25), (-193, 32), (-236, -22), (-263, -25), (-263, 105), (-219.5, 105), (-215, 99.5), (-214, DECK)]
def deep(s, a, b): return (min(s * a, s * b), max(s * a, s * b))
def px(outline, s, a, b): return prism(outline, 'x', *deep(s, a, b))
def shell(m):
    o = prism(rnd(OUT, [0, 3, 3, 6, 6, 0, 16, 20, 14, 7, 7, 12, 14, 4, 6, 6, 2, 1], 6), 'x', -W, W)
    # the sides lean in below the bore and at the comb
    o = cut(o, *sides(lambda s: prism([(s * x, z) for x, z in [(23.53, 59.6), (23.455, 57.4), (23.245, 55.2), (22.865, 53), (18.2, 31), (15, -40), (60, -40), (60, 59.6)]], 'y', -320, 200)))
    o = cut(o, *sides(lambda s: prism([(s * 23.7, 96), (s * 14, 107), (s * 60, 112), (s * 60, 96)], 'y', -320, -205)))
    o = cut(o, prism(rnd([(-213, 22), (-251, 22), (-251, -10), (-242, -12)], [5, 6, 4, 5]), 'x', -40, 40))                      # window in the heel
    bevel(o, 1.5, 3, 25)
    o = cut(o, cyl(-250, -96, 14.2, 'y', (0, 0, B), 48), box((0, 48, 40), (9.4, 40, 40)), prism(rect(0, -151, 25, 41, 3), 'z', 0, 60))   # room for the bolt, trigger slot, case chute
    # bolt windows, long grooves, panel, cocking slot, sling sockets
    win = rnd([(-171, 58.5), (-117, 58.5), (-125, 74), (-179, 74)], 3.2); pan = rnd([(-101, 58.5), (-37, 58.5), (-29.5, 79), (-108.5, 79)], 3)
    o = cut(o, join(sides(lambda s: px(win, s, 8, 40)))); o = cut(o, join(sides(lambda s: px(pan, s, 22.2, 40)))); o = cut(o, join(sides(lambda s: px(stad(68, 78, 70, 7), s, 13, 40))))
    o = cut(o, join(sides(lambda s: px(circle(-243, 66, 7.4, 32), s, 17, 40))))
    o = cut(o, join([px(stad(-206 - i * 7.2, 66, 3.6, 17, -7, 4), s, 21.8, 40) for i in range(4) for s in (-1, 1)]))
    bevel_at(o, .55, lambda x, y, z: (abs(x) > 21.0 and z > 57 and y < 100) or (z < 27 and -174 < y < -128 and abs(x) < 15) or (z < 36 and 25 < y < 70 and abs(x) < 6), 2, 40)
    spots = []
    for y, z in ((-56, 49.5), (-187, 49), (-254, 86), (-255, -16), (98, 45.5)):
        for s in (-1, 1): spots.append((Vector((s * (23.5 if z > 57 else 23.55 - (57 - z) * 5.5 / 26 if z > 31 else 18.2 - (31 - z) * .045), y, z)), Vector((s, 0, -.21 if 31 < z < 57 else 0)).normalized()))
    o = cut(o, join([orient(cyl(-1.7, 4, 4.3, 'z', n=28), p, n) for p, n in spots]))
    o, inn = split(o, lambda c, n: (math.hypot(c.x, c.z - B) < 14.6) or (abs(c.x) < 12.7 and -172 < c.y < -130 and 26.5 < c.z < 60) or (abs(c.x) < 5 and 27 < c.y < 69 and c.z > 34.2) or (c.z > DECK - .2 and n.z > .9 and -29 < c.y < 130) or (abs(c.x) < 21 and 57 < c.z < 82 and abs(n.x) < .9 and -180 < c.y < -110))
    nose, front, mid, back, heel = slices(o, ('y', 107.5), ('y', -28.5), ('y', -112), ('z', 32)); k = [m.add('body', q, 'polymer', color=SHELL, wear=.85, dens=d, label=l) for q, d, l in ((nose, .8, 'chassis_nose'), (front, .8, 'chassis_front'), (mid, .95, 'chassis_mid'), (back, 1.0, 'chassis_back'), (heel, .8, 'chassis_heel'))]; m.add('body', inn, 'polymer', color=BLK, wear=.3, dens=.18, tp=False, label='chassis_in')
    # screws that hold the two halves, in raised bosses
    for p, n in spots:
            m.add('body', orient(lathe([(-1.9, 3.4), (-1.9, 4.4), (-.4, 4.4), (-.4, 3.4)], 20, axis='z', closed=True), p, n), 'steel_dark', twin='bossring', dens=1.0, tp=False, label='bossring'); m.add('body', screw(p - n * 1.7, n, 2.75, .8, 'torx', 'button'), 'steel', twin='shellscrew', wear=1.2, dens=1.1, tp=False, label='shellscrew')
    for s in (-1, 1): m.add('body', qd((s * 22.9, -243, 66), (s, 0, 0), 7.3, 4.8, 5, 30), 'steel_dark', twin='qd', dens=1.1, wear=1.2, label='qd')
    # steel frame of the case chute
    f = cut(prism(rect(0, -151, 27.4, 43.4, 3.6), 'z', 22.6, 30), prism(rect(0, -151, 22.6, 38.6, 2.4), 'z', 0, 60)); m.add('body', bevel(f, .6, 2), 'phosphate', wear=1.2, dens=.7, label='chute')
    m.mark(marks.text('NATTER 57', 7.2, .10), (-22.2, -68, 71), (-1, 0, 0), depth=.24, color=(.55, .53, .46), on=k); m.mark(marks.text('KAL. 5.7x28   NR 57-002318', 2.5), (-22.2, -68, 63.0), (-1, 0, 0), depth=.16, color=(.30, .29, .26), on=k)
    m.mark(marks.stripe(.8, 40), (0, -241, 105), (0, 0, 1), (0, 1, 0), kind='engrave', depth=.45, on=k)      # seam of the two halves on the comb
    m.mark(marks.crystal(13), (22.2, -50, 69), (1, 0, 0), depth=.24, color=(.55, .53, .46), on=k); m.mark(marks.text('NATTER 57\nSALZWERK', 3.6), (22.2, -80, 69), (1, 0, 0), depth=.2, color=(.40, .39, .34), on=k)
    m.mark(marks.symbol('warn', 6), (-17.6, -150, 33.5), (-1, 0, -.21), depth=.15, on=k); m.mark(marks.symbol('arrow', 5), (-23.5, -205, 80), (-1, 0, 0), depth=.15, color=(.55, .53, .46), on=k)
    for s in (-1, 1):
        for q, y, z, c in (('auto', 22.6, 48.6, (.62, .035, .016)), ('one', 4.5, 66.4, (.62, .035, .016)), ('safe', -12.6, 49, (.74, .72, .66))): m.mark(marks.symbol(q, 5.6), (s * (23.5 - max(0, 57 - z) * .21), y, z), (s, 0, -.21 if z < 57 else 0), depth=.16, color=c, on=k)
    return k
def grip_(m):
    S = [((0, 4, 38), 26, 56, 2), ((0, 5.6, 30), 26.4, 49, -6), ((0, 5.6, 21), 27, 41.5, -12), ((0, 3.2, 7), 28.6, 37.8, -16), ((0, -.6, -8), 29.6, 38.6, -17), ((0, -5.4, -26), 29, 37.0, -17), ((0, -10.6, -44), 28.6, 37.4, -16), ((0, -15, -58), 29.8, 40.4, -12), ((0, -17.6, -66.5), 30.2, 42.8, -1)]
    g = m.add('body', grip(S, 48), 'polymer', color=SHELL, wear=.9, dens=.9, label='grip')
    side = [(-5.5, 20), (14, 21), (21, 11), (16, -8), (9, -30), (3, -54), (-12, -58), (-24, -55), (-20, -42), (-13, -26), (-8.5, -8), (-6, 6)]
    for s in (-1, 1): g.pattern('cubes', rnd(side, 4), 'x', pitch=2.7, depth=.34, border=1.0, side=s)
    big = [((0, c[1] - .7, c[2]), w + 1.0, d + 1.6, t) for (c, w, d, t) in S]; line = [(-70, 25), (-14.4, 25), (-11.5, 9), (-14, -8), (-18.6, -26), (-24, -44), (-28, -56), (-31, -60), (-80, -60)]
    b = bevel(clean(cut(grip(big, 48), prism(rnd(line, [0, 2.5, 14, 20, 20, 20, 8, 3, 0]), 'x', -30, 30), op='INTERSECT'), .3, 1.5), .5, 3, 40); m.add('body', b, 'rubber', color=BLK, wear=.7, dens=.9, label='backstrap').pattern('ribs', None, 'y', pitch=3.0, depth=.34)
    m.add('body', bevel(prism(superellipse(0, -17.8, 29.6, 42.2, 2.5, 44), 'z', -71.2, -66.4), .8, 3), 'rubber', color=BLK, wear=.8, label='grip_floor'); m.mark(marks.crystal(10), (0, -17.8, -71.2), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.35)
    # guard: reaches from the front block to the grip, deep enough for a glove
    path = smooth2([(97.5, 38), (96.4, 24), (91, 10), (79, 1.4), (63, -1.4), (47, -1.2), (34, 1.5), (23, 6.4), (15, 11)], 4); m.add('body', bevel(bend(prism(band(path, [4.6 - 1.0 * math.sin(math.pi * i / (len(path) - 1)) for i in range(len(path))]), 'x', -7.6, 7.6), lambda x, y, z: (x * (1 - .42 * max(0, min(1, (31 - y) / 13)) ** 1.4), y, z)), 1.1, 3, 50), 'polymer', color=SHELL, wear=1.0, dens=.9, label='guard')
def controls(m):
    m.node('trigger', (0, 51, 44), 'body'); m.add('trigger', trigger((0, 52, 43), 7.8, 32, 7, 5.6), 'nitride', wear=1.0, dens=1.0, brush='x', label='trigger')
    for y, z in ((51, 47), (74, 49)):
        for s in (-1, 1): m.add('body', orient(pin((0, 0, 0), (0, 0, 1), 2.4, .5), (s * (23.5 - (57 - z) * .21), y, z), (s, 0, -.21)), 'steel_dark', twin='pin', brush='rx', wear=1.1)
    # selector on both sides, thumb lever; rest: automatic, pointing to the muzzle. Drawn with the lever along +v, then laid on the leaning side
    m.node('safety', (0, 4.5, 49), 'body', moves=True)
    for s in (-1, 1):
        x = 23.5 - 8 * .21; ln = 13.5
        hub = lathe([(-1, 0), (-1, 6.6), (2.9, 6.6), (3.6, 5.9), (3.6, 0)], 32, axis='z'); lv = loft([[(u, v, z) for u, v in rnd([(-4, -1), (-4.6, ln - 3), (-3, ln), (3, ln), (4.6, ln - 3), (4, -1)], 1.6, 4)] for z in (.6, 5.2)])
        lv = cut(lv, turn(box((0, 4, 8.8), (30, 44, 6)), 'X', 6, (0, 9, 6))); bevel(lv, .6, 2); lv = cut(lv, join([box((0, ln - 2.6 - i * 2.2, 6.1), (14, 1.0, 2.4)) for i in range(4)]))
        for q, lab in ((hub, 'selhub'), (lv, 'selector')):
            q = turn(q, 'Z', 180); q = move(q, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); q = turn(q, 'X', 90)
            if s < 0: q = flipx(q)
            m.add('safety', move(q, (s * x, 4.5, 49)), 'phosphate', wear=1.35, dens=1.3, label=lab)
        m.add('safety', screw((s * (x + 3.3), 4.5, 49), (s, 0, 0), 2.4, .5, 'torx', 'button'), 'steel', twin='selscrew', dens=1.1, tp=False)
    # magazine latch: one sliding yoke, a ribbed button on each side of the comb
    m.node('release', (0, -231, 90), 'body', moves=True)
    for s in (-1, 1):
        q = px(rnd([(-222, 82.5), (-242, 82.5), (-245, 86), (-242, 95.5), (-222, 95.5)], [2, 3, 2, 3, 2]), s, 20, 26.4); q = cut(q, join([box((s * 26.6, -225.5 - i * 3.0, 89), (2.2, 1.3, 20)) for i in range(5)])); m.add('release', bevel(q, .45, 2), 'phosphate', wear=1.4, dens=1.2, label='maglatch')
def pad(m):
    pd = [(-262, 106), (-262, -26), (-270, -27.5), (-275, -20), (-277, 10), (-277, 60), (-275.5, 90), (-270, 104.5)]; p = prism(rnd(pd, [1, 1, 5, 8, 40, 40, 14, 6], 5), 'x', -24, 24); p = bend(p, lambda x, y, z: (x * (.68 + .32 * min(1, max(0, (z + 24) / 76)) ** .8) * (1 if z < 92 else 1 - (z - 92) * .018), y, z)); p = bevel(p, 1.8, 3, 40)
    p = cut(p, join([box((0, -279.5, z), (70, 9, 2.4)) for z in range(-6, 96, 8)])); m.add('body', p, 'rubber', color=BLK, dens=.6, wear=.7, label='pad')
    m.add('body', bevel(prism(rnd([(-261, 107), (-264.4, 107), (-264.4, -27), (-261, -27)], .5), 'x', -12, 12), .3, 1), 'polymer', color=BLK, tp=False, dens=.5, label='padplate')
def bolt(m):
    m.node('bolt', (0, -150, B), 'body'); a = (0, 0, B)
    c = lathe([(-206, 0), (-206, 11.6), (-204, 13), (FACE - 7, 13), (FACE - 5.4, 11.4), (FACE, 11.4), (FACE, 7), (FACE - 1.2, 6.6), (FACE - 1.2, 0)], 40, a, r=[0, .6, .6, .5, .3, .5, .3, 0, 0]); c = cut(c, join([box((s * 13.4, -168 + i * 5, B), (3, 2.2, 9)) for i in range(5) for s in (-1, 1)]), join([box((s * 13.2, -190, B - 5), (2.2, 32, 3)) for s in (-1, 1)])); m.add('bolt', bevel(c, .35, 2), 'steel', wear=1.0, brush='ry', dens=.8, label='bolt')
    for s in (-1, 1): m.add('bolt', bevel(box((s * 11.2, -140, B + 5.6), (4, 21, 3.4)), .5, 2), 'steel_dark', tp=False, label='extractor')
    m.add('body', lathe([(-126.6, 4), (-126.6, 13.4), (-114, 13.4), (-112, 11), (-92, 11), (-92, 4)], 30, a, closed=True), 'steel', brush='ry', tp=False, dens=.6, label='trunnion'); m.add('body', join([cyl(-248, -120, 2.1, 'y', (s * 9.4, 0, B - 9), 16) for s in (-1, 1)]), 'steel', brush='ry', tp=False, dens=.4, label='rods')
def foregrip(m):
    """Folds forward and up under the barrel. Rest pose: down, locked."""
    x, y0, z0 = FOLD
    lug = lambda s: cut(px(rnd([(106.5, 58), (106.5, 39), (111, 30), (118, 27.6), (125, 30), (128.6, 38), (126, 58)], [0, 4, 6, 8, 6, 6, 0]), s, 14.6, 20), cyl(*deep(s, 0, 40), 3.4, 'x', (0, y0, z0), 28))
    m.add('body', bevel(box((0, 116.6, 56.6), (39.0, 18, 5.6)), .8, 2), 'anodised', wear=1.1, dens=.7, label='hinge_bar'); m.add('body', bevel(lug(1), .8, 3), 'anodised', wear=1.1, dens=.9, label='hinge_r'); m.add('body', bevel(lug(-1), .8, 3), 'anodised', wear=1.1, dens=.9, label='hinge_l')
    for s in (-1, 1): m.add('body', screw((s * 19.4, y0, z0), (s, 0, 0), 4.6, 2.0, 'torx', 'button', 27), 'steel_dark', wear=1.3, dens=1.2, twin='hingebolt', label='hingebolt')
    m.node('foregrip', FOLD, 'body', moves=True)
    ring = lambda z, w, d, p: [(x, 118 + (118.6 - 118) * max(0, min(1, (32 - z) / 8)) + v, z) for x, v in superellipse(0, 0, w, d, p, 48)]      # round like the grip below, square with round edges at the hinge
    k = loft([ring(*q) for q in ((14, 27.0, 29.6, 2.5), (21.4, 28.0, 31.0, 2.5), (25, 28.4, 29.6, 2.7), (29, 28.4, 25.6, 3.6), (33.5, 28.4, 21.2, 6), (38, 28.4, 19.2, 9))] + [ring(z0 + 9.6 * math.sin(math.radians(a)), 28.4 - .9 * (a / 90) ** 4, 19.2 * math.cos(math.radians(a)), 9) for a in (15, 30, 45, 60, 73, 83)]); m.add('foregrip', k, 'anodised', wear=1.1, dens=.9, label='knuckle', smooth=40)
    S = [((0, 118.6, 21), 29, 32, 0), ((0, 119, 14), 30, 33.5, 4), ((0, 120.4, 2), 30.4, 32, 6), ((0, 122.4, -14), 30, 31, 7), ((0, 124.4, -30), 29.4, 32, 6), ((0, 126, -44), 30.4, 35, 3), ((0, 126.4, -51), 30.6, 36.4, 0)]
    g = m.add('foregrip', grip(S, 48), 'polymer', color=SHELL, wear=.95, dens=.9, label='foregrip')
    for s in (-1, 1): g.pattern('cubes', rnd([(107.5, 11), (130.5, 11), (134, -8), (136, -28), (138, -40), (113, -40), (111, -26), (108.5, -8)], 4), 'x', pitch=2.7, depth=.34, border=1.0, side=s)
    w = grip([((0, c[1] + .9, c[2]), a + .2, d + .9, t) for c, a, d, t in S], 48); r = clean(cut(w, join([prism(rnd([(124, z + 1.9), (150, z + 1.9), (150, z - 1.9), (124, z - 1.9)], .6, 2), 'x', -8.5, 8.5) for z in range(-36, 10, 9)]), op='INTERSECT'), .12, 1.0); m.add('foregrip', bevel(r, .4, 1, 40, warn=False), 'rubber', color=BLK, wear=1.0, label='fg_ribs')
    m.add('foregrip', bevel(prism(superellipse(0, 126.4, 29.6, 35.4, 2.6, 44), 'z', -55, -50.4), .8, 3), 'rubber', color=BLK, wear=.9, label='fg_floor'); m.mark(marks.crystal(10), (0, 126.4, -55), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.35)
    b = prism(rect(118, 23.9, 12, 5.6, 2.4), 'x', -16.6, 16.6); b = cut(b, join([box((s * 16.9, 113.8 + i * 2.1, 24), (1.6, .95, 12)) for i in range(5) for s in (-1, 1)])); m.add('foregrip', bevel(b, .4, 2), 'phosphate', wear=1.4, dens=1.2, label='foldlock')
