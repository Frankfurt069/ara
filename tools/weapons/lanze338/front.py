"""Handguard, barrel, muzzle brake."""
from kit import *
from dims import *
from action import foot
def handguard(m):
    y0, y1 = FORE; half = [(0, 109), (8, 109), (12.6, 106), (26.6, 92), (26.6, 68), (19.4, 50.5), (0, 50.5)]; out = rnd(mirror(half), [0, 1, 6, 6, 7, 5, 0, 5, 7, 6, 6, 1], 5); g = shell(out, 3.4, y0, y1, 0)
    sides = join([move(turn(join([prism(rect(0, (i - 2.5) * 40, 7.4, 32, 3.69, 4), 'z', -20, 6) for i in range(6)]), 'Y', 90 * s), (s * 26.6, 388, B)) for s in (-1, 1)]); g = cut(g, sides)
    up = join([move(turn(join([prism(slant(288 + i * 40, 0, 30, 7.6, 5, 3.2, 3), 'x', -7, 7) for i in range(6)]), 'Y', -s * 45), (s * 19.4, 0, 99)) for s in (-1, 1)]); g = cut(g, up)
    lo = join([move(turn(join([prism(slant(308 + i * 40, 0, 24, 6.4, -4, 2.8, 3), 'x', -7, 7) for i in range(5)]), 'Y', s * 22), (s * 23, 0, 59.2)) for s in (-1, 1)]); g = cut(g, lo)
    g = cut(g, prism([(530, 120), (512, 120), (516.5, 105), (516.5, 84), (504, 44), (530, 44)], 'x', -40, 40))                                               # nose: undercut
    g = cut(g, join([prism(rnd([(240, 73), (258, 73), (262, 77), (262, 95), (258, 99), (240, 99)], 1.2), 'x', s * 25.4, s * 40) for s in (-1, 1)]))
    g = cut(g, orient(cyl(-9, 4, 5.4, 'z', n=28), (-22.6, 282, 58.4), (-.925, 0, -.38)))
    bevel(g, .55, 2, 40); i = part(g, lambda c, n: n.x * c.x + n.z * (c.z - B) < -.3 * math.hypot(c.x, c.z - B) and abs(n.y) < .5); h = m.add('body', g, 'coat', color=OLIVE, wear=1.05, dens=.68, label='handguard'); m.add('body', i, 'coat', color=OLIVE, wear=.4, dens=.3, keep=True, tp=False, label='handguard_inside')
    # collar at the receiver, clamped by two screws a side
    c = shell(rnd(mirror([(0, 107), (10, 107), (25.3, 93.4), (25.3, 66.6), (17.6, 49), (0, 49)]), [0, 2, 6, 7, 5, 0, 5, 7, 6, 2], 5), 5.5, 246.6, 262, .5); m.add('body', c, 'anodised', wear=1.0, dens=.8, label='collar')
    for s in (-1, 1):
        for z in (77.5, 94.5): m.add('body', screw((s * 25.3, 256, z), (s, 0, 0), 2.7, 1.5, 'torx', 'cap', 24), 'steel_dark', wear=1.2, dens=1.2, twin='colscrew', label='collar_screw')
    # rail: long piece behind, short piece at the nose, smooth back between them
    for a, b, k0, pk in ((247.4, 311, 20, [slot(k) for k in (21, 23, 25)]), (453, 511, 41, [slot(k) for k in (42, 44)])): m.add('body', foot(a + .8, b - .8, pk), 'anodised', dens=.75, label='nose_foot'); m.add('body', rail(a, b, TOP, 4.6, .4, first=slot(k0)), 'anodised', wear=.75, dens=1.0, label='nose_rail')
    for y in (slot(24), slot(42), slot(45)): m.add('body', screw((0, y, TOP - 3.1), (0, 0, 1), 2.35, 1.1, 'torx', 'cap', 24, y * 7), 'steel_dark', wear=1.1, dens=1.3, tp=False, twin='railscrew', label='rail_screw')
    sp = prism(rnd(mirror([(0, 111.4), (5.2, 111.4), (9.4, 107), (9.4, 104), (0, 104)]), [0, 1.5, 3, 0, 0, 0, 3, 1.5]), 'y', 309, 455); m.add('body', bevel(cut(sp, join([box((0, 328 + i * 12, 112), (30, 4.4, 3.0)) for i in range(10)])), .5, 2), 'coat', color=OLIVE, wear=1.2, dens=.8, label='spine')
    # dovetail rail underneath, for tripod and bipod
    d = prism(rnd(mirror([(0, 53), (15.8, 53), (15.8, 49.4), (19, 46.9), (19, 44.6), (18.2, ARCA), (0, ARCA)]), [0, 0, .8, .8, .5, .5, 0, .5, .5, .8, .8, 0]), 'y', 263, 506); d = cut(d, join([prism(rect(0, 283 + i * 34, 17, 23, 5), 'z', 30, 50) for i in range(6)]), join([box((0, 266 + 34 * i, ARCA), (50, 3.0, 2.4)) for i in range(8)])); m.add('body', bevel(d, .45, 1), 'anodised', wear=.85, dens=.5, label='dovetail')
    for y in (300, 368, 470):
        m.add('body', screw((0, y, 50), (0, 0, -1), 3.0, 1.8, 'hex', 'button', 18), 'steel_dark', dens=.8, tp=False, twin='dovscrew', label='dovetail_screw')
    # side rail on the right, screwed into the slots
    sr = rail(391, 449, 0, 1.4, .35, first=slot(35)); move(turn(sr, 'Y', 90), (35.4, 0, B)); m.add('body', sr, 'anodised', wear=.85, dens=.8, label='side_rail')
    for y in (slot(36), slot(38)): m.add('body', screw((32.2, y, B), (1, 0, 0), 2.3, .9, 'hex', 'cap', 24), 'steel_dark', tp=False, twin='siderscrew', label='side_screw')
    m.add('body', cup((-22.6, 282, 58.4), (-.925, 0, -.38), 6.8), 'phosphate', wear=.9, dirt=1.5, label='qd_front')
    m.mark(marks.text('LS-9  NR. 117', 2.4, .1), (-26.6, 494, B - 8), (-1, 0, 0), kind='print', color=(.33, .32, .27), on=h)
def barrel(m):
    m.node('std_barrel', (0, SEAT, B), 'body'); n = 84; a, b, F = 352, 762, 6; R = lambda y: 13.3 - 1.0 * (y - a) / (b - a)
    def flute(i, n, y):
        if not a < y < b: return 0
        e = min(y - a, b - y); f = math.sqrt(max(0, 1 - (1 - min(1, e / 15)) ** 2)); u = abs((F * i / n) % 1 - .5) / .33; return -2.9 * f * math.sqrt(max(0, 1 - (u / max(.05, f)) ** 2)) if u < f else 0
    ys = [a + e for e in (0, .4, 1.2, 2.6, 4.6, 7, 10, 13, 15)] + [(a + b) / 2] + [b - e for e in (15, 13, 10, 7, 4.6, 2.6, 1.2, .4, 0)]
    prof = [(SEAT - 6, 0), (SEAT - 6, 16.4), (300, 16.4)] + [(300 + 46 * i / 8, 13.3 + 3.1 * (.5 + .5 * math.cos(PI * i / 8))) for i in range(1, 9)] + [(y, R(y)) for y in ys] + [(774, 12.3), (775, 12.9), (SHOULDER - .7, 12.9), (SHOULDER, 12.2), (SHOULDER, 0)]
    k = 484                                                                              # deep in the handguard: behind it fewer sides and pixels
    m.add('std_barrel', lathe([(k, 9.2), (k, R(k))] + [p for p in prof if p[0] > k][:-1] + [(SHOULDER, 6.4)], n, (0, 0, B), wob=flute, closed=True), 'nitride', brush='ry', wear=1.0, dens=.62, smooth=42, label='barrel')
    m.add('std_barrel', lathe([p for p in prof if p[0] < k and p[0] not in (a + .4, a + 2.6, a + 7, a + 13)] + [(k + .01, R(k)), (k + .01, 0)], 48, (0, 0, B), wob=flute), 'nitride', brush='ry', wear=.8, dens=.35, smooth=42, label='barrel_covered')
    p = 1.5; t = [(SHOULDER - 1 + p * (i + f), q) for i in range(11) for f, q in ((0, 8.1), (.40, 9.0), (.58, 9.0))]                                             # turned grooves with an open bore
    m.add('std_barrel', lathe([(SHOULDER - 1, 6.0)] + t + [(SHOULDER + 15.6, 8.1), (SHOULDER + 15.6, 6.0)], 40, (0, 0, B), closed=True), 'steel_dark', dens=.8, tp=False, brush='ry', label='muzzle_thread')
    m.add('std_barrel', lathe([(SHOULDER + 14, 0), (SHOULDER + 14, 7.9), (SHOULDER + 17, 7.9), (SHOULDER + 17.6, 6.2), (SHOULDER + 16.4, 4.75), (SHOULDER + 16, 4.32), (SHOULDER - 8, 4.32), (SHOULDER - 8, 5.6), (SHOULDER + 14, 5.6)][1:], 40, (0, 0, B), closed=True, r=[0, .6, .3, .2, 0, 0, 0, 0]), 'steel_dark', brush='ry', tp=False, dens=.8, label='crown')
    m.add('std_barrel', join([lathe([(640, 4.38), (640, 4.6), (SHOULDER - 7, 4.6), (SHOULDER - 7, 4.38)], 32, (0, 0, B), closed=True), cyl(638, 641, 4.5, 'y', (0, 0, B), 32)]), 'rubber', color=(.003, .003, .0032), wear=0, dirt=0, dens=.35, keep=True, tp=False, label='bore')
    m.mark(marks.text('8.6x70  1:10', 2.6, .11), (0, 324, B + 15.1), (0, .1, 1), (-1, 0, 0), wrap=15.1)
    m.add('std_barrel', lathe([(SEAT + 1, 0), (SEAT + 1, 19.6), (SEAT + 9, 19.6), (SEAT + 9, 0)], 40, (0, 0, B), r=.6), 'phosphate', brush='ry', tp=False, dens=.6, label='barrel_nut')
def brake(m):
    """Three chambers, each open to both sides and swept back; clamped on the thread."""
    m.node('std_muzzle', (0, SHOULDER, B), 'body'); y0, y1 = SHOULDER + 14, MUZZLE
    o = prism(rnd(mirror([(0, 16.8), (12.4, 16.8), (21, 9.6), (21, -9.6), (12.4, -16.8), (0, -16.8)]), [0, 4, 4, 4, 4, 0, 4, 4, 4, 4], 4), 'y', y0, y1); o = cut(o, prism([(0, y1 + 1), (24, y1 + 1), (24, y1 - 12), (16.5, y1 - 2.4), (11, y1 + .01), (-11, y1 + .01), (-16.5, y1 - 2.4), (-24, y1 - 12), (-24, y1 + 1)], 'z', -30, 30)); move(o, (0, 0, B))
    o = union(o, lathe([(SHOULDER + .2, 0), (SHOULDER + .2, 14.6), (y0 + 3, 14.6), (y0 + 9, 16.4), (y0 + 9, 0)], 64, (0, 0, B)))
    ch = []
    for i in range(3):
        y = y0 + 10.5 + i * 20.6; w = 14.6
        ch.append(prism([(-30, y - 11.5), (-7, y), (7, y), (30, y - 11.5), (30, y + w - 11.5), (7, y + w), (-7, y + w), (-30, y + w - 11.5)], 'z', B - 12, B + 12))
    for c in ch: o = cut(o, c)
    o = cut(o, cyl(SHOULDER - 2, MUZZLE + 4, 5.3, 'y', (0, 0, B), 40), cyl(SHOULDER - 1, SHOULDER + 18, 9.2, 'y', (0, 0, B), 48), join([cyl(B + 9, B + 22, 1.7, 'z', (s * 5.2, y0 + 17.8 + i * 20.6, 0), 14) for s in (-1, 1) for i in range(3)]), box((0, SHOULDER + 7, B - 14), (2.6, 18, 14)))
    bevel(o, .5, 2, 33); i = part(o, lambda c, n: math.hypot(c.x, c.z - B) < 9.6 and c.y < 819 or abs(c.x) < 7 and abs(c.z - B) < 11.9 and c.y < MUZZLE - 4); m.add('std_muzzle', i, 'phosphate', dens=.45, wear=.6, keep=True, label='brake_inside'); b = m.add('std_muzzle', o, 'phosphate', wear=.8, dens=.62, label='brake')
    lugs = union(prism(rnd(rect(0, SHOULDER + 7.6, 21, 11.6), 1.5), 'z', B - 17.6, B - 9)); m.add('std_muzzle', bevel(cut(lugs, box((0, SHOULDER + 7, B - 14), (1.6, 30, 30))), .5, 2), 'phosphate', dens=.6, label='clamp')
    for y in (SHOULDER + 4.7, SHOULDER + 10.6): m.add('std_muzzle', screw((10.5, y, B - 14.4), (1, 0, 0), 2.3, 1.2, 'hex', 'cap', 18), 'steel', wear=1.2, tp=False, twin='clampscrew', label='clamp_screw'); m.add('std_muzzle', pin((-10.5, y, B - 14.4), (-1, 0, 0), 1.7, .4, False, n=16), 'steel', tp=False, twin='clampend', label='clamp_end')
    m.add('std_muzzle', lathe([(MUZZLE - 3, 5.2), (MUZZLE - 3, 9.4), (MUZZLE + .1, 9.4), (MUZZLE + .1, 8.4), (MUZZLE - 1.4, 6.6), (MUZZLE - 1.4, 5.2)], 48, (0, 0, B), closed=True), 'steel_dark', brush='ry', label='brake_ring', tp=False)
    m.mark(marks.text('338', 4.0, .11), (-16.7, SHOULDER + 78, B + 13.2), (-.64, 0, .77), depth=.16, on=b)
