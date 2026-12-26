"""Handguard, gas system, barrel, flash hider."""
from kit import *
from dims import *
TAU = 2 * math.pi
OUT = [(0, 110.6), (9.4, 110.6), (20.4, 101.2), (22.6, 94.5), (22.6, 76.5), (13.6, 60.4), (0, 60.4)]
def handguard(m):
    y0, y1 = HG; out = rnd(mirror(OUT), [0, 2.2, 5, 9, 7, 5, 0, 0, 5, 7, 9, 5, 2.2, 0], 4); g = shell(out, 2.7, y0, y1, 0)
    def slots(ys, w, l, x, z, a): return join([move(turn(prism(rect(0, y, w, l, w / 2 - .01, 4), 'z', -9, 6), 'Y', a), (x, 0, z)) for y in ys])
    side = [225 + 40 * i for i in range(7)]; dia = [245 + 40 * i for i in range(6)]; n1 = math.degrees(math.atan2(9.4, 11.0)); up_ = 90 - math.degrees(math.atan2(11.0, 9.4)); lo_ = 90 + math.degrees(math.atan2(9.0, 16.1))
    c = [join([slots(side, 7, 32, s * 22.6, 85.5, s * 90) for s in (-1, 1)]), slots(side, 7, 32, 0, 60.4, 180), join([slots(dia, 6.6, 26, s * 18.1, 68.4, s * lo_) for s in (-1, 1)])]
    c += [join([slots([205 + 40 * i for i in range(7)], 5.4, 25, s * 14.9, 105.9, s * (90 - n1)) for s in (-1, 1)])]
    g = cut(g, *c); g = cut(g, prism(rnd([(470, 50), (500, 50), (500, 88), (486.5, 88), (480.5, 80), (476, 50)], 1.6), 'x', -40, 40), prism(rnd([(150, 40), (176, 40), (176, 64.2), (168, 70.5), (150, 70.5)], 2.5), 'x', -40, 40))
    # shallow lines along the side faces: thinner waist between the slots
    seg = list(zip(OUT[1:], OUT[2:])); pl = [((b[1] - a[1]) / -math.dist(a, b), (b[0] - a[0]) / math.dist(a, b), a) for a, b in seg]     # planes of the outside, to bevel only what can be seen
    outer = lambda x, z: max([z - 110.6] + [u * (abs(x) - a[0]) + v * (z - a[1]) for u, v, a in pl]) > -1.6; bevel_at(g, .55, lambda x, y, z: outer(x, z) or y < 161 or y > 475, 2, 38); g = cut(g, *[cyl(min(s * 16, s * 30), max(s * 16, s * 30), 5.4, 'x', (0, 188.5, 90.5), 26) for s in (-1, 1)]); g, inn, low = split(g, lambda c, n: n.x * c.x + n.z * (c.z - 86) < -.45 * math.hypot(c.x, c.z - 86), lambda c, n: c.z < 75.5 or c.x > 21)
    h = m.add('body', g, 'coat', color=TAN, wear=.75, dens=1.1, label='handguard'); m.add('body', inn, 'coat', color=TAN, wear=.3, dens=.3, tp=False, label='handguard_in'); h = [h, m.add('body', low, 'coat', color=TAN, wear=.8, dens=.75, label='handguard_low')]
    r = prism(mirror([(7.8, 109.1), (7.8, 110.9), (10.6, 113.7), (10.6, 114.4), (8.5, TOP)]), 'y', 162.8, y1, strip=False); r = bevel(cut(r, join([box((0, y, TOP), (28, 5.23, 6)) for y in slots_y(162.8, y1, slot(11))])), .35, 1)
    m.add('body', r, 'coat', color=TAN, wear=.95, dens=1.2, label='hg_rail')
    # clamp on the barrel nut: block below with two cross screws
    k = prism(rnd([(177.6, 58.0), (207, 58.0), (209, 61.5), (209, 66), (177.6, 66)], 1.6), 'x', -8.6, 8.6); k = cut(k, box((0, 193, 57), (1.6, 40, 8))); m.add('body', bevel(k, .6, 2), 'coat', color=TAN, wear=.9, label='clamp')
    for y in (184, 201):
        for s in (-1, 1): m.add('body', screw((s * 8.3, y, 61.6), (s, 0, 0), 2.3, .9, 'torx', n=24), 'steel_dark', twin='clampscrew', dens=1.1)
    for y in (180.5, 196.5):
        for s in (-1, 1): m.add('body', screw((s * 22.4, y, 77.6), (s, 0, 0), 2.7, 1.0, 'torx', 'button', 30), 'phosphate', wear=1.2, dens=1.3, twin='hgscrew', label='hgscrew')
    for s in (-1, 1): m.add('body', qd((s * 22.3, 188.5, 90.5), (s, 0, 0), 6.6, 4.8, 5.5, 22), 'steel_dark', wear=1.1, twin='qdh', dens=1.2, label='qd_hg')
    # anti-rotation tabs reaching beside the receiver
    # marks: rail numbers every fifth land, series on the right
    for i, k_ in enumerate(range(12, 42, 4)): m.mark(marks.text(f'{k_ - 8}', 2.5, .12), (0, slot(k_) + P / 2, TOP), (0, 0, 1), (0, 1, 0), kind='print', color=(.55, .53, .48), wear=1.2)
    m.mark(marks.crystal(7.5), (-21.7, 176, 97.4), (-1, 0, .33), depth=.2, on=h); m.mark(marks.text('SLZ 13', 3.2, .1), (-21.7, 199, 97.4), (-1, 0, .33), depth=.18, on=h); m.mark(marks.text('SLZ 13', 3.2, .1), (21.7, 199, 97.4), (1, 0, .33), depth=.18, on=h)
def gas(m):
    m.add('body', bevel(prism([(x * .9, 86 + (z - 86) * .9) for x, z in rnd(mirror(OUT), [0, 2.2, 5, 9, 7, 5, 0, 0, 5, 7, 9, 5, 2.2, 0], 3)], 'y', 163.5, 167), .5, 1), 'phosphate', dens=.5, tp=False, label='rear_plate')
    a, b = GAS; m.add('body', gear((0, 162.5, B), (0, 1, 0), 15.4, 22, 12, 1.5, .4), 'phosphate', brush='ry', dens=.6, tp=False, label='barrelnut')
    m.add('body', cut(cyl(a, b, 13.2, 'y', (0, 0, B), 48, .8), cyl(a - 3, b + 3, 9.5, 'y', (0, 0, B), 40)), 'phosphate', brush='ry', dens=.75, label='gasring'); g = bevel(prism(rnd(mirror([(0, 107.2), (4.6, 107.2), (6.6, 104), (6.6, 95.5), (0, 95.5)]), 1.4), 'y', a + 2, b - .6), .6, 2); m.add('body', g, 'phosphate', brush='ry', dens=.75, label='gasblock')
    m.add('body', lathe([(a - 34, 0), (a - 34, 5.4), (a - 30, 6.1), (a + 3, 6.1), (a + 3, 0)], 40, (0, 0, 101.0), r=.4), 'nitride', brush='ry', dens=.7, label='gascylinder')
    m.add('body', lathe([(158, 0), (158, 3.4), (a - 60, 3.4), (a - 58, 4.6), (a - 32, 4.6), (a - 32, 0)], 32, (0, 0, 101.0), r=.4), 'steel', brush='ry', dens=.7, label='oprod'); m.add('body', spring((0, 166, 101), (0, 216, 101), 4.7, .55, 12, 6, 10), 'steel_dark', dens=.6, tp=False)
    m.add('body', orient(gear((0, 0, 0), (0, 0, 1), 5.6, 7, 8, .8, .25), (0, b - .3, 101), (0, 1, 0)), 'steel_dark', dens=.8, label='regulator')
def barrel(m):
    m.node('std_barrel', (0, SEAT, B), 'body'); fl = lambda i, n, y: -1.35 * max(0, math.cos(8 * TAU * i / n)) ** 1.3 if 420 < y < 470 else 0
    prof = [(SEAT - 6, 0), (SEAT - 6, 11), (184, 11), (188, 10.6), (232, 10.6), (238, 9.7), (380, 9.6), (412, 9.6), (414, 9.2)] + [(416 + i * 6, 9.2) for i in range(10)] + [(478, 9.2), (482, 9.4), (SHOULDER - 3.4, 9.4), (SHOULDER - 2, 9.1), (SHOULDER, 9.0), (SHOULDER, 0)]
    b, bk = split(lathe(prof, 56, (0, 0, B), wob=fl), lambda c, n: c.y < 482); m.add('std_barrel', b, 'phosphate', brush='ry', wear=.8, dens=1.0, label='barrel'); m.add('std_barrel', bk, 'phosphate', brush='ry', wear=.8, dens=.38, label='barrel_back'); m.add('std_barrel', thread(SHOULDER - 1, 565, 6.35, 1.5, n=28, at=(0, 0, B)), 'steel', dens=1.0, tp=False, label='thread')
    m.add('std_barrel', lathe([(562.6, 0), (562.6, 5.5), (565.6, 5.5), (565.6, 3.5), (564.6, 2.85), (545, 2.85), (545, 0)], 44, (0, 0, B), r=[0, 0, .8, .4, 0, 0, 0], rn=4), 'steel', brush='ry', label='crown'); m.mark(marks.text('5.56 1/7', 2.4), (-9.4, 520, B), (-1, 0, 0), kind='engrave', depth=.14, wrap=9.4)
def hider(m):
    m.node('std_muzzle', (0, SHOULDER, B), 'body'); m.add('std_muzzle', lathe([(549.8, 6), (549.8, 10.2), (551.2, 10.6), (552.2, 9.8), (552.8, 9.4), (552.8, 6)], 36, (0, 0, B), closed=True, r=.15), 'steel', brush='ry', label='washer')
    o = lathe([(552.6, 0), (552.6, 10.7), (566, 10.7), (568, 11.3), (596.5, 11.3), (600, 9.8), (600, 6.4), (597.5, 5.9), (596, 7.6), (570, 7.6), (566, 5), (566, 0)], 50, (0, 0, B), r=[0, .6, .3, .3, 1.2, .5, .3, .2, .2, .4, 0, 0]); o = cut(o, join([box((s * 14.2, 559, B), (9, 9.4, 30)) for s in (-1, 1)]))
    sl = join([turn(move(prism(slant(0, 0, 4.4, 25, 3.0, 2.1), 'z', 3, 16), (0, 582, B)), 'Y', a, (0, 0, B)) for a in (0, 60, 120, 240, 300)]); o = cut(o, sl)
    m.add('std_muzzle', bevel(o, .4, 2), 'nitride', wear=1.0, dens=1.1, brush='ry', dirt=1.4, label='flashhider')
