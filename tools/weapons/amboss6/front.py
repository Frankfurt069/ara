"""Handguard, gas system with front sight, barrel, heat shield, carry handle, flash hider."""
from kit import *
from dims import *
def handguard(m):
    y0, y1 = FORE; path = rndopen([(-24.5, 89.6), (-31, 84.4), (-31, 53), (-21.5, 35.6), (21.5, 35.6), (31, 53), (31, 84.4), (24.5, 89.6)], [0, 4, 6, 7, 7, 6, 4, 0], 4); g = prism(band(path, 3.4), 'y', y0, y1)
    g = cut(g, prism([(y1 + 5, 30), (y1 + 5, 95), (y1 - 2, 95), (y1 - 2, 78), (y1 - 14, 30)], 'x', -50, 50), prism([(y0 - 5, 95), (y0 + 9, 95), (y0 + 4, 80), (y0 - 5, 80)], 'x', -50, 50))
    for s in (-1, 1):
        ys = [272 + i * 25.4 for i in range(8)]; ys = [y for y in ys if s < 0 or not 330 < y < 428]; g = cut(g, join([prism(slant(y, 70.5, 13.5, 15.5, -7, 3.2, 4), 'x', *sorted((s * 24, s * 40))) for y in ys]))
        g = cut(g, join([move(turn(prism(slant(0, 0, 17, 6.4, 0, 3.1, 4), 'x', -8, 8), 'Y', s * 28.6), (s * 26.2, y, 44.4)) for y in [360 + i * 25 for i in range(4)]]))
    bevel(g, .6, 2, 36); i = part(g, lambda c, n: abs(n.y) < .5 and n.x * c.x + n.z * (c.z - 72) < -.25 * math.hypot(c.x, c.z - 72) and abs(c.x) < 29.8 and c.z > 36.6); h = m.add('body', g, 'coat', color=GREEN, wear=1.2, dens=.82, label='handguard'); m.add('body', i, 'coat', color=GREEN, wear=.5, dens=.32, keep=True, tp=False, label='handguard_inside')
    # palm pad: rubber with ribs, two screws
    u = prism(rnd([(-24.6, 38), (-31.6, 51), (-34.4, 51), (-24.6, 31.2), (24.6, 31.2), (34.4, 51), (31.6, 51), (24.6, 38)][:4] + [(24.6, 31.2), (34.4, 51), (31.6, 51), (24.6, 38)], [0, 1, 1.4, 6, 6, 1.4, 1, 0], 5), 'y', 260, 341); bevel(u, 1.0, 3, 40); m.add('body', u, 'rubber', color=BLK, wear=.9, dens=.6, label='palm_pad').pattern('ribs', None, 'z', pitch=5, depth=.45)
    for y in (268, 333): m.add('body', screw((0, y, 31.2), (0, 0, -1), 2.8, .8, 'hex', 'button', 18), 'steel_dark', tp=False, twin='padscrew', label='pad_screw')
    r = turn(light(rail, 352, 458, -UNDER[2], 5.4, .4, first=355.2), 'Y', 180); m.add('body', r, 'anodised', wear=1.3, dens=.6, label='rail_under')
    r = move(turn(light(rail, 343, 417, 0, 2.6, .4, first=350), 'Y', 90), (37.4, 0, 68)); m.add('body', r, 'anodised', wear=1.35, dens=.85, label='rail_side')
    for y in (350 + P * 1, 350 + P * 5): m.add('body', screw((34.2, y, 68), (1, 0, 0), 2.3, .9, 'hex', 'cap', 18), 'steel_dark', tp=False, dens=1.1, twin='siderailscrew', label='side_screw')
    for s in (-1, 1):
        m.add('body', screw((s * 32.6, 262, 60), (s, 0, 0), 3.4, 1.7, 'hex', 'cap', 18), 'steel_dark', wear=1.3, dens=1.2, twin='hgscrew', label='hg_screw')
        for y in (260, 456): m.add('body', rivet((s * 32.6, y, 81.4), (s, 0, 0), 2.0, .8), 'phosphate', wear=1.3, tp=False, twin='hgriv', label='hg_rivet')
    m.mark(marks.text('VORDERSCHAFT 6-L', 2.6, .1), (-32.6, 300, 57.2), (-1, 0, 0), kind='print', color=CREAM, on=h); m.mark(marks.crystal(9), (-32.6, 449, 57.0), (-1, 0, 0), depth=.2, on=h)
def gas(m):
    m.add('body', lathe([(246, 0), (246, 10.6), (476, 10.6), (476, 0)], 40, (0, 0, GZ)), 'steel_dark', brush='ry', wear=1.0, dens=.5, label='gas_tube')
    m.add('body', lathe([(462, 10.4), (462, 13.2), (474, 13.2), (474, 10.4)], 32, (0, 0, GZ), closed=True, r=.5, rn=1), 'phosphate', brush='ry', wear=1.2, dens=.8, label='gas_collar')
    a, b = GAS; o = union(cyl(a, b, 15.8, 'y', (0, 0, B), 56), cyl(473, 521, 13.4, 'y', (0, 0, GZ), 48), prism(rnd([(a + 1.5, 50), (b - 1.5, 50), (b - 4, 78), (a + 4, 78)], 2), 'x', -8.6, 8.6))
    o = union(o, prism(rnd([(484, 86), (508, 86), (506, 103), (501, 110.4), (489, 110.4), (485.4, 103)], [0, 0, 4, 4.4, 4.4, 4]), 'x', -9.6, 9.6)); o = cut(o, box((0, 495, 107), (10.6, 40, 11)), cyl(470, 530, 10.6, 'y', (0, 0, B), 48), box((0, 497, 64.5), (4.2, 60, 5.4)))
    bevel(o, .7, 2, 33); k = m.add('body', o, 'phosphate', brush=None, wear=1.25, dens=1.1, label='gas_block')
    for y in (488, 506): m.add('body', stud((-8.6, y, 64.5), (-1, 0, 0), 2.2, .7), 'steel_dark', wear=1.3, twin='gaspin', label='gas_pin'); m.add('body', stud((8.6, y, 64.5), (1, 0, 0), 2.2, .7), 'steel_dark', wear=1.3, twin='gaspin', label='gas_pin')
    # regulator with lever
    m.add('body', light(gear, (0, 520, GZ), (0, 1, 0), 12.4, 8.5, 16, 1.2, .35), 'steel_dark', wear=1.4, dens=1.0, brush='ry', label='regulator'); m.add('body', lathe([(527, 0), (527, 9.4), (534, 9.0), (537.6, 6.6), (537.6, 3.2), (533, 3.0), (533, 0)], 32, (0, 0, GZ), r=[0, 0, 1, .5, .4, 0, 0], rn=1), 'steel_dark', brush='ry', wear=1.3, label='regulator_nose')
    t = prism(rnd([(-4, GZ + 6), (4, GZ + 6), (3.2, GZ + 19), (-3.2, GZ + 19)], [0, 0, 2.4, 2.4]), 'y', 522.6, 527.2); m.add('body', bevel(turn(t, 'Y', -52, (0, 0, GZ)), .5, 2), 'steel_dark', wear=1.5, label='regulator_lever')
    for x, q in ((-52, '1'), (-20, '2')): a_ = math.radians(x); m.mark(marks.text(q, 3.2, .12), (13.4 * math.sin(a_), 515.6, GZ + 13.4 * math.cos(a_)), (math.sin(a_), 0, math.cos(a_)), (0, 1, 0), color=CREAM, wrap=13.4, on=k)
    # front sight
    x, y, z = FRONT; m.node('flip_front', FRONT, 'sight', moves=True)
    l = prism(rnd([(y - 4.6, z - 4.4), (y + 4.6, z - 4.4), (y + 4.2, z + 10), (y + 2.6, z + 26), (y - 2.6, z + 26), (y - 4.2, z + 10)], [4, 4, 8, 1.5, 1.5, 8]), 'x', -4.9, 4.9); l = cut(l, prism(rect(y, z + 12, 3.0, 13, 1.4), 'x', -9, 9))
    e = band(rndopen([(-8.0, AIM + 6.6), (-9.4, AIM - 4), (-7.6, AIM - 16.6), (7.6, AIM - 16.6), (9.4, AIM - 4), (8.0, AIM + 6.6)], [0, 14, 3.4, 3.4, 14, 0], 5), 2.4); l = union(l, prism(e, 'y', y - 3.4, y + 3.4)); m.add('flip_front', bevel(l, .45, 2), 'nitride', wear=1.3, dens=1.2, label='front_leaf')
    m.add('flip_front', light(gear, (0, y, AIM - 16), (0, 0, 1), 3.2, 4.4, 10, .5, .15), 'nitride', wear=1.3, dens=1.2, label='post_wheel'); m.add('flip_front', lathe([(AIM - 13, 0), (AIM - 13, 1.75), (AIM - 5, 1.2), (AIM, 1.05), (AIM, 0)], 20, (0, y, 0), 'z', r=[0, 0, .4, .15, 0]), 'nitride', wear=.8, dens=1.4, label='post')
    for s in (-1, 1): m.add('body', screw((s * 9.6, y, z), (s, 0, 0), 3.0, 1.2, 'slot', n=26), 'steel_dark', wear=1.2, dens=1.1, twin='frontpin', tp=False, label='front_pin')
def barrel(m):
    m.node('std_barrel', (0, SEAT, B), 'body'); fa, fb = 524, 634
    def flute(i, n, y):
        if not fa < y < fb: return 0
        e = min(y - fa, fb - y); f = math.sqrt(max(0, 1 - (1 - min(1, e / 8)) ** 2)); u = abs((8 * i / n) % 1 - .5) / .30; return -1.5 * f * math.sqrt(max(0, 1 - (u / max(.05, f)) ** 2)) if u < f else 0
    ys = [fa + e for e in (0, .5, 1.6, 3.4, 5.6, 8)] + [fb - e for e in (8, 5.6, 3.4, 1.6, .5, 0)]
    prof = [(SEAT - 6, 0), (SEAT - 6, 15.0), (286, 15.0), (292, 12.8), (476, 11.4), (477, 10.4), (518, 10.4), (519, 10.8)] + [(y, 10.8 - .6 * (y - fa) / (fb - fa)) for y in ys] + [(637, 10.2), (638, 11.0), (SHOULDER - .8, 11.0), (SHOULDER, 10.2), (SHOULDER, 0)]
    o = lathe(prof, 64, (0, 0, B), wob=flute); k = part(o, lambda c, n: c.y < 520); m.add('std_barrel', o, 'steel_dark', brush='ry', wear=1.1, dens=.95, smooth=42, label='barrel'); m.add('std_barrel', k, 'steel_dark', brush='ry', wear=.9, dens=.42, smooth=42, keep=True, label='barrel_inside')
    m.add('std_barrel', thread(SHOULDER - 1.5, SHOULDER + 14, 6.35, 1.7, n=20, at=(0, 0, B)), 'steel', dens=1.0, tp=False, label='muzzle_thread')
    m.add('std_barrel', lathe([(SHOULDER + 12.5, 0), (SHOULDER + 12.5, 5.6), (SHOULDER + 15, 5.6), (SHOULDER + 15.6, 4.6), (SHOULDER + 14.8, 3.2), (SHOULDER + 14.6, 2.85), (SHOULDER - 6, 2.85), (SHOULDER - 6, 0)], 24, (0, 0, B), r=[0, 0, .5, .3, .1, 0, 0, 0], rn=1), 'steel', brush='ry', tp=False, label='crown')
    m.mark(marks.text('5.56x45  1:7', 2.4, .11), (-11.0, 645, B), (-1, 0, 0), (0, 0, 1), wrap=11.0)
def shield(m):
    """Sheet over the barrel, keeps the heat out of the sight picture."""
    r = 20.6; o = prism(band(arc(0, B, r, 14, 166, 24), 1.3), 'y', 288, 468); c = []
    for a in (-54, -18, 18, 54):
        for i in range(7): c.append(turn(prism(rect(0, 306 + i * 24 + (6 if abs(a) > 30 else 0), 6.6, 15, 3.2, 3), 'z', B + 12, B + 30), 'Y', a, (0, 0, B)))
    o = cut(o, join(c)); i = part(o, lambda c, n: math.hypot(c.x, c.z - B) < r - .5 and n.x * c.x + n.z * (c.z - B) < 0); m.add('body', o, 'phosphate', wear=1.4, dens=1.0, brush='y', label='shield'); m.add('body', i, 'phosphate', wear=.8, dens=.35, keep=True, tp=False, label='shield_inside')
    for y in (293, 458): m.add('body', lathe([(y, 11.2), (y, 20.2), (y + 6, 20.2), (y + 6, 11.2)], 36, (0, 0, B), closed=True, r=.4, rn=1), 'phosphate', dens=.5, wear=1.1, label='shield_ring'); [m.add('body', rivet(((r + .6) * math.sin(math.radians(a)), y + 3, B + (r + .6) * math.cos(math.radians(a))), (math.sin(math.radians(a)), 0, math.cos(math.radians(a))), 2.0, .8), 'phosphate', wear=1.4, tp=False, twin='shriv', label='shield_rivet') for a in (-66, 0, 66)]
def handle(m):
    x, y, z = HANDLE; o = union(cyl(262, 282, 18.6, 'y', (0, 0, B), 56), prism(rnd([(262, 88), (282, 88), (282, 108), (278, 111.6), (266, 111.6), (262, 108)], [0, 0, 1, 3, 3, 1]), 'x', -8.6, 8.6)); o = cut(o, cyl(255, 290, 15.0, 'y', (0, 0, B), 48), box((0, 272, 108), (30, 9.4, 14))); m.add('body', bevel(o, .7, 2, 33), 'phosphate', wear=1.25, dens=1.0, label='handle_block')
    for s in (-1, 1): m.add('body', stud((0, 272 + s * 10, 105.2), (0, s, 0), 2.6, .8), 'steel', twin='handlepin', dens=1.1, tp=False, label='handle_pin')
    m.node('handle', HANDLE, 'body', moves=True); hx, hz = -37.0, 103.0
    p = [Vector(q) for q in zip(*[[v[0] for v in smooth2([(c[k], 0) for c in ((-2, 272, 105.4), (-14, 272, 109.4), (-27, 273.6, 109.6), (-35.4, 279, 105.8), (hx, 290, hz), (hx, 304, hz))], 5)] for k in range(3)])]
    m.add('handle', sweep(superellipse(0, 0, 8.4, 8.4, 2.6, 24), p, up=(0, 1, 0)), 'steel_dark', wear=1.3, dens=1.0, label='handle_arm'); m.add('handle', cyl(267.6, 276.4, 6.0, 'y', (0, 0, 105.2), 36, .6), 'steel_dark', wear=1.3, brush='ry', dens=1.0, label='handle_eye')
    pr = [(297, 0), (297, 7.6), (299, 9.4), (303, 9.9)]
    for i in range(4): c = 303 + i * 20; pr += [(c + 3, 9.9), (c + 7, 8.9), (c + 13, 8.9), (c + 17, 9.9)]
    pr += [(386, 9.9), (391, 9.4), (393.4, 7.4), (393.4, 0)]; m.add('handle', lathe(pr, 28, (hx, 0, hz), r=1.2, rn=2), 'polymer', color=GREENP, wear=1.2, dens=.85, label='handle_grip')
    m.add('handle', screw((hx, 393.4, hz), (0, 1, 0), 3.6, 1.2, 'hex', 'button', 28), 'steel_dark', tp=False, label='handle_screw')
def hider(m):
    m.node('std_muzzle', (0, SHOULDER, B), 'body'); a = SHOULDER; o = lathe([(a + .3, 4), (a + .3, 10.4), (a + 13, 10.4), (a + 14, 9.6), (a + 16, 9.6), (a + 19, 11.4), (MUZZLE - 6, 11.8), (MUZZLE, 11.0), (MUZZLE, 8.6), (MUZZLE - 5, 7.2), (a + 19, 7.2), (a + 17, 4)], 48, (0, 0, B), closed=True, r=[0, .5, .3, .3, .3, .8, 1.5, .5, .5, 0, 0, 0], rn=2)
    o = cut(o, join([turn(prism(slant(0, a + 32.5, 4.4, 24, 5, 2.1, 3), 'z', B + 2, B + 20), 'Y', 72 * i, (0, 0, B)) for i in range(5)])); o = cut(o, join([box((s * 13.4, a + 7, B), (8, 9, 30)) for s in (-1, 1)]))
    bevel(o, .4, 1, 35); i = part(o, lambda c, n: math.hypot(c.x, c.z - B) < 7.6 and c.y < MUZZLE - 5.4); m.add('std_muzzle', o, 'phosphate', brush='ry', wear=1.3, dens=1.05, label='hider'); m.add('std_muzzle', i, 'phosphate', brush='ry', wear=.6, dens=.45, keep=True, tp=False, label='hider_inside')
