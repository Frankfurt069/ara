"""Keiler 762: pressed receiver, trunnions, cover with rail, bolt group, controls."""
from kit import *
from dims import *
L, R = (-1, 0, 0), (1, 0, 0)
def receiver(m):
    i = HW - 1.6; U = rnd([(-HW, ZT), (-HW, ZB), (HW, ZB), (HW, ZT), (i, ZT), (i, ZB + 1.8), (-i, ZB + 1.8), (-i, ZT)], [.4, 3.6, 3.6, .4, .4, 2.2, 2.2, .4], 5); o = prism(U, 'y', *RECV)
    # pressed guide dimples above the magazine, long stiffening beads, lowered edge at the port, openings below
    dim = [loft([[(s * x, y, z) for y, z in rect(124, 59, 38 + 2 * g, 13 + 2 * g, 6.4 + g, 7)] for x, g in ((HW - 1.2, -1.6), (HW - .35, -.3), (HW + 2, 1.6))]) for s in (-1, 1)]
    bead = [loft([[(s * x, y, z) for y, z in rect(-8, 39.4, 96 + 2 * g, 3.6 + 2 * g, 1.79 + g, 5)] for x, g in ((HW - .9, -.9), (HW + 2, 1.6))]) for s in (-1, 1)]
    o = cut(o, join(dim), join(bead), prism(rnd([(88, 90), (92, 78.5), (154, 78.5), (158, 90)], [0, 3, 3, 0]), 'x', 10, 25), prism([(x, y) for y, x in rect(124, 0, 69, 27.4, 2)], 'z', 20, 45), prism([(x, y) for y, x in rect(50, 0, 26, 8, 2)], 'z', 20, 45))
    bevel(o, .32, 2, 32); o, q = part(o, lambda c, n: abs(c.x) < i + .2 and c.z > ZB + 1.6 and c.z < ZT - .5 and (n.x * c.x < 0 or n.z > .5)); m.add('body', q, 'phosphate', dens=.25, wear=.4, tp=False, label='receiver_inside'); r = m.add('body', o, 'phosphate', wear=1.05, dens=1.08, label='receiver'); m.rec = r
    # thicker front part with the trunnion rivets
    f = [m.add('body', bevel(prism(rnd([(145, 37), (178, 37), (178, 81), (152, 81), (145, 74)], [4, 1, 1, 3, 3]), 'x', s * (HW - .5), s * (HW + 1.3)), .7, 3), 'phosphate', wear=1.25, dens=1.15, label='bulge') for s in (-1, 1)]
    t = union(prism(rnd([(-15.2, 38), (15.2, 38), (15.2, 82), (-15.2, 82)], 2), 'y', 158.8, 177.6), prism(rnd([(-13, 52), (13, 52), (13, 81), (-13, 81)], 3), 'y', 170, 181.5), join([prism(rect(154, 73.5, 14, 16.2, 1), 'x', s * 11, s * 15.2) for s in (-1, 1)])); t = cut(t, cyl(140, 166, 11.4, 'y', (0, 0, B), 48), rod([(0, 148, 51), (0, 170, 71.5)], 6.2, 24)); m.add('body', t, 'steel_dark', wear=.9, dens=.4, tp=False, label='trunnion')      # behind the magazine: locking shoulders above, feed ramp below
    for s in (-1, 1):
        for y, z in ((152.5, 44), (171, 44), (171, 73)): m.add('body', rivet((s * (HW + 1.3), y, z), (s, 0, 0)), 'phosphate', wear=1.6, dens=1.1, twin='rivet')
        for y, z in ((-55, 42), (-55, 76), (-38, 76), (91, 45)): m.add('body', rivet((s * HW, y, z), (s, 0, 0)), 'phosphate', wear=1.6, dens=1.1, twin='rivet')
        m.add('body', pin((s * (HW + 1.3), 161, 60), (s, 0, 0), 3.4, .5), 'steel', brush='rx', wear=1.2, twin='barrelpin', tp=False)
        for y, z, q in ((50, 47, 2.4), (69, 50, 2.4), (86, 70, 2.0)): m.add('body', pin((s * HW, y, z), (s, 0, 0), q, .9, q > 2.2), 'steel', brush='rx', wear=1.3, dens=1.2, twin=f'axis{q}', tp=False)
    m.add('body', bevel(prism(rnd([(-62, 36), (-32, 36), (-30, 60), (-34, 81), (-62, 81)], 2), 'x', -15.1, 15.1), .5, 2), 'steel_dark', dens=.4, tp=False, label='rear_trunnion')
    # dovetail plate on the left
    x = HW; d = prism([(-x + .4, 64.8), (-x - 1.6, 64.8), (-x - 4.6, 63.2), (-x - 4.6, 76.8), (-x - 1.6, 75.2), (-x + .4, 75.2)], 'y', -6, 74); d = cut(d, prism(rnd([(58, 60), (58, 71), (64, 71), (64, 60)], [0, 2.8, 2.8, 0]), 'x', -30, -x - 1.9), prism(rnd([(12, 80), (12, 73.4), (20, 73.4), (20, 80)], [0, 1.4, 1.4, 0]), 'x', -30, -x - 1.9), join([cyl(-30, -x - 3.4, 3.1, 'x', (0, y, 70), 28) for y in (2, 34, 69)])); dv = m.add('body', bevel(d, .4, 2), 'phosphate', wear=1.6, dens=1.2, brush='y', label='dovetail')
    for y in (2, 34, 69): m.add('body', rivet((-x - 3.3, y, 70), L, 2.7, .9), 'phosphate', wear=1.2, dens=1.1, twin='rivetsmall', tp=False)
    m.mark(marks.text('OPTIK', 2.2), (-x - 4.6, 47, 70), L, depth=.14, on=dv)
    k = dict(on=r); m.mark(marks.text('KEILER 762', 4.3, .115), (-x, -29.5, 69.6), L, depth=.2, color=(.42, .40, .35), **k); m.mark(marks.text('KAL. 7.62x39\nSALZWERK  K7-04418', 2.15), (-x, -31, 59.6), L, depth=.15, **k); m.mark(marks.crystal(7), (-x, -51.6, 50.6), L, depth=.17, **k)
    m.mark(marks.text('K7-04418', 2.5), (HW, -33, 66), R, depth=.15, **k)
def cover_half(e, z0=ZT + .25): return [(0, 108.4 + e), (15.7 + e, 108.4 + e), (16.3 + e, 92), (16.3 + e, z0), (0, z0)]
def cover_out(e, z0=ZT + .25): return flat(cover_half(e, z0), [0, 11.5 + e, 6, .3, 0], 9)
def cover(m):
    """Pressed cover with cross ribs, hinged at the sight block, carrying the rail."""
    a, b = COVER; sides = lambda e: flat([(0, 108.4 + e), (15.7 + e, 108.4 + e), (16.3 + e, 91.6), (16.3 + e, 89.6), (16.3 + e, 88.2), (16.3 + e, 86.8), (16.3 + e, ZT + .25), (0, ZT + .25)], [0, 11.5 + e, 5, 0, 0, 0, .3, 0], 7); lo, hi = sides(0), sides(1.15); fade = lambda z: min(1, max(0, (z - 86.8) / 2.8))
    Y = [(a, 0)] + [(r + d, k) for r in RIBS for d, k in ((-4.1, 0), (-3.5, .22), (-2.9, .78), (-2.3, 1), (2.3, 1), (2.9, .78), (3.5, .22), (4.1, 0))] + [(b, 0)]; o = loft([[(x0 + (x1 - x0) * k * fade(z0), y, z0 + (z1 - z0) * k * fade(z0)) for (x0, z0), (x1, z1) in zip(lo, hi)] for y, k in Y])      # ribs pressed out of the sheet, running out towards the edge
    o = bevel(o, 3.4, 5, 60, only=lambda e: e.verts[0].co.y < a + .01 and e.verts[1].co.y < a + .01 and max(v.co.z for v in e.verts) > ZT + 1)
    inner = prism(cover_out(-1.3, 60), 'y', a + 1.6, b + 9); o = cut(o, inner, prism(rnd([(24, 70), (24, 89.4), (83, 89.4), (89, 98.6), (163, 98.6), (163, 70)], [0, 2.4, 3, 3, 3, 0]), 'x', 5, 30), prism(rnd([(-6, 86), (6, 86), (6, 96), (-6, 96)], 2), 'y', a - 5, a + 5))
    o, q = part(o, lambda c, n: c.y > a + 1.4 and c.y < b - .4 and n.x * c.x + n.z * (c.z - 88) < 0 and abs(c.x) < 15.2 and c.z < 107.3); m.add('body', q, 'phosphate', dens=.25, wear=.4, tp=False, label='cover_inside'); cv = m.add('body', o, 'phosphate', wear=1.1, dens=1.3, label='cover'); m.mark(marks.text('K7-04418', 2.2), (-16.3, 27, 90.5), L, kind='laser', on=cv)
    m.add('body', rail(-7, 164.6, TOP, 6.2, foot=15.6, first=slot(-6)), 'anodised', wear=1.0, dens=1.2, dirt=.6, label='rail')
    for k in (-5, 2, 10): m.add('body', screw((0, slot(k), 114.05), (0, 0, 1), 2.5, 1.2, 'torx', 'flat'), 'steel_dark', dens=1.2, wear=1.2, tp=False, twin='railscrew')
    for i, k in enumerate(range(-6, 11)):
        if i % 2 == 0: m.mark(marks.text(f'{i + 1}', 2.0), (0, slot(k) + P / 2, TOP), (0, 0, 1), (0, 1, 0), kind='laser', reach=.6)
    # inner lip that sits in the receiver, spring guide with the latch button at the back, spring
    for s in (-1, 1): m.add('body', prism(rect(s * 14.7, 83.5, .9, 7), 'y', a + 3, 150 if s < 0 else 22), 'phosphate', dens=.3, tp=False, label='coverlip')
    k = prism(rnd([(-5.2, 86.8), (5.2, 86.8), (5.2, 95.2), (-5.2, 95.2)], 1.6), 'y', a - 4.4, a + 12); k = cut(k, join([box((0, a - 4.4, 88.4 + i * 1.75), (20, 1.0, .8)) for i in range(4)])); m.add('body', bevel(k, .5, 2), 'steel_dark', wear=1.5, dens=1.3, label='latch')
    m.add('body', cyl(a + 8, 66, 2.4, 'y', (0, 0, 91), 16), 'steel', tp=False, dens=.4, label='guide'); m.add('body', spring((0, a + 12, 91), (0, 66, 91), 5.2, .75, 18, 5, 8), 'steel', tp=False, dens=.4, label='recoil_spring')
RIBS = [-38, -12, 14, 40, 66, 92, 118, 144]
def bolt(m):
    """Carrier with the piston rod, rotating bolt and the handle; moves 92 mm back."""
    N = 'bolt'; m.node(N, (0, 128, B), 'body')
    sec = rnd([(-12.8, 85), (-14.6, 85), (-14.6, 81.5), (-12.8, 81.5), (-12.8, 74), (12.8, 74), (12.8, 81.5), (14.6, 81.5), (14.6, 85), (12.8, 85), (12.4, 96), (8, 105.6), (-8, 105.6), (-12.4, 96)], [.3, .4, .4, .3, 1, 1, .3, .4, .4, .3, 5, 4, 4, 5], 4); c = prism(sec, 'y', 58, 160)
    c = cut(c, cyl(50, 176, 9.9, 'y', (0, 0, B), 40), prism(rnd([(104, 60), (104, 80), (122, 88), (142, 88), (142, 60)], [0, 2, 3, 2, 0]), 'x', 3, 25), cyl(50, 78, 6.6, 'y', (0, 0, 91), 28), join([prism(slant(74 + i * 5.4, 92, 2.0, 7.5, 0, .9), 'x', 11.6, 20) for i in range(5)])); m.add(N, bevel(c, .5, 2), 'steel', wear=1.2, dens=.75, brush='y', label='carrier')
    m.add(N, lathe([(150, 0), (150, 7.2), (166, 7.2), (170, 5.6), (300, 5.6), (301, 7.9), (304, 7.9), (304.6, 7.2), (306, 7.2), (306.6, 7.9), (310, 7.9), (310, 0)], 28, (0, 0, GAS - 1), r=.4, rn=2), 'chrome', wear=.8, brush='ry', dens=.4, tp=False, label='piston')
    h = lathe([(62, 0), (62, 7.6), (112, 7.6), (114, 9.4), (147, 9.4), (148, 8.8), (148, 5.4), (146.6, 5.2), (146.6, 0)], 40, (0, 0, B), r=.35, rn=2); h = cut(h, box((9.4, 134, B + 1), (2.8, 40, 5))); m.add(N, bevel(h, .3, 2, 40), 'steel', wear=1.1, dens=.9, brush='ry', label='bolt_head')
    m.add(N, bevel(prism(rnd([(116, 78), (128, 78), (134, 82), (134, 85.6), (120, 85.6), (116, 83)], 1.4), 'x', 2, 11.6), .5, 2), 'steel', wear=1.2, label='bolt_lug', tp=False); m.add(N, bevel(prism(rnd([(116, 73.6), (147.8, 73.6), (147.8, 78.2), (118, 78)], .6), 'x', 7.6, 10.2), .3, 2), 'steel_dark', wear=1.3, label='extractor', tp=False); m.add(N, pin((10.2, 124, 76), R, 1.4, .25), 'steel', tp=False)
    # handle: forged arm that swells into a rounded, grooved knob
    path = [(11, 130, 86), (17, 130, 86.4), (22, 129.4, 87.2), (27, 128, 88.4), (33, 126.4, 89.8), (39, 125, 91.2), (42.6, 124.3, 92.0), (44.4, 124, 92.4), (45.0, 123.9, 92.5)]; r = [(4.6, 5.8), (4.4, 5.6), (4.0, 4.8), (4.2, 5.0), (5.4, 6.2), (5.7, 6.5), (5.0, 5.7), (3.1, 3.5), (.5, .55)]
    S = smooth2([(p[0], q[0]) for p, q in zip(path, r)], 4); Y = smooth2([(p[1], q[1]) for p, q in zip(path, r)], 4); Zs = smooth2([(p[2], 0) for p in path], 4); rings = [[(x + 0, y + b * math.cos(2 * PI * k / 24), z + a * math.sin(2 * PI * k / 24)) for k in range(24)] for (x, a), (y, b), (z, _) in zip(S, Y, Zs)]; h = loft(rings)
    m.add(N, h, 'steel_dark', wear=1.7, dens=1.2, label='handle')
def controls(m):
    # trigger, its guard, magazine paddle
    m.node('trigger', (0, 50, 47), 'body'); T = smooth2([(49, 48), (51.6, 42), (50.6, 35), (47.4, 28), (46.6, 22), (48.6, 16), (52.0, 12)], 5); K = len(T) - 1
    m.add('trigger', sweep([(v, u) for u, v in superellipse(0, 0, 1, 1, 3.4, 24)], [(0, y, z) for y, z in T]) if False else loft([[(6.8 * w * u, *(Vector(T[i]) + Vector((n[1], -n[0])) * v * t)) for u, v in superellipse(0, 0, 1, 1, 3.2, 24)] for i, w, t, n in ((i, .8 if i in (0, K) else 1, (7.0 - 3.2 * i / K) * (.62 if i in (0, K) else 1), (Vector(T[min(i + 1, K)]) - Vector(T[max(i - 1, 0)])).normalized()) for i in range(K + 1))]), 'steel_dark', wear=1.4, brush='x', dens=1.2, label='trigger')
    g = [(102, 31.4), (89, 31.2), (87.4, 29), (85.4, 10), (81, 4.2), (74, 2.6), (34, 2.6), (26, 5), (22, 11), (19.6, 24), (17, 30.4), (6, 31.2)]; o = prism(band(rnd(g, [0, 1.5, 1.5, 6, 6, 4, 8, 6, 6, 5, 3, 0], 5)[::-1] if False else rndopen(g, [0, 1.5, 1.5, 8, 8, 7, 10, 9, 9, 8, 3, 0], 8), 2.6), 'x', -6.6, 6.6); m.add('body', bevel(o, .6, 2, 50), 'phosphate', wear=1.35, dens=1.0, label='guard')
    for x in (-4.2, 4.2): m.add('body', rivet((x, 97, 30.2), (0, 0, -1), 2.3, 1.1), 'phosphate', wear=1.3, twin='rivetguard', tp=False)
    m.node('release', (0, 86.6, 24), 'body', moves=True); w = [(88.6, 31), (91.2, 30), (91.2, 22), (90.4, 12), (92.6, 2), (91.6, -1.6), (88.4, -1.4), (87.0, 4), (87.6, 14), (88.0, 24)]; o = prism(rnd(w, [1, 1.2, 4, 8, 3, 1.6, 1.6, 6, 8, 3], 5), 'x', -5.6, 5.6); o = bevel(o, .7, 3, 40); o = cut(o, join([cyl(-9, 9, .8, 'x', (0, 86.7 - i * .05, 1.6 + i * 2.6), 14) for i in range(4)])); m.add('release', o, 'steel_dark', wear=1.6, dens=1.1, label='paddle')
    for s in (-1, 1): m.add('body', bevel(prism(rnd([(80, 31.8), (92.4, 31.8), (92.4, 23), (88, 20.4), (82, 23)], 2.2), 'x', s * 6.3, s * 8.5), .5, 2), 'phosphate', wear=1.3, label='paddle_ear', tp=False); m.add('body', pin((s * 8.5, 87, 25.4), (s, 0, 0), 1.9, .5), 'steel', twin='paddlepin', tp=False)
    # selector: long pressed lever on the right, small thumb lever on the left; both on one shaft
    ax = (0, 6, 55); m.node('safety', ax, 'body', moves=True); x = HW + .5
    a = rnd([(-2, 48), (-3, 57), (3, 62.5), (12, 62.6), (40, 60.4), (74, 55.6), (81, 55.2), (81, 47.4), (74, 45.8), (62, 47.6), (30, 50.6), (12, 47.4), (4, 45.6)], [5, 5, 5, 6, 40, 10, 2, 2.4, 6, 30, 20, 8, 5], 5); o = prism(a, 'x', x, x + 1.7); o = cut(o, prism(rnd([(16, 58.6), (40, 57), (68, 53.2), (68, 50.6), (40, 53), (16, 54)], 1.2), 'x', x + 1.05, x + 5)); m.add('safety', bevel(o, .4, 2), 'phosphate', wear=.85, dens=1.1, label='selector')
    tab = bevel(prism(rnd([(70, x + .4), (81, x + .4), (81, x + 8), (79, x + 8.8), (77.4, x + 7.6), (76.6, x + 3), (70, x + 1.5)], [0, 0, 1, .8, .8, 1.6, 0]), 'x', 0, 1), 0) if False else prism(rnd([(x + .5, 72), (x + 1.2, 72), (x + 2.2, 76.2), (x + 8.4, 77.6), (x + 8.8, 80.4), (x + .5, 80.6)], [0, .5, 1.6, 1.2, 1.2, .5], 4), 'z', 49.2, 53.8); m.add('safety', bevel(tab, .5, 2), 'phosphate', wear=1.8, label='selector_tab')
    m.add('safety', lathe([(x - 1, 0), (x - 1, 6.4), (x + 2.2, 6.4), (x + 3, 5.6), (x + 3, 2.8), (x + 2.4, 2.4), (x + 2.4, 0)], 36, (0, 6, 55), 'x', r=.3, rn=2), 'steel_dark', brush='rx', wear=1.4, dens=1.1, label='selector_hub')
    lv = join([bevel(prism(rnd([(0, 51), (2, 49.8), (20, 52.4), (23, 53.8), (23, 56.6), (20, 58), (2, 60.2), (0, 59)], [1, 2, 3, 1.4, 1.4, 3, 2, 1], 4), 'x', -HW - 3.4, -HW - .5), .5, 2), bevel(cut(prism(rnd([(12, 52.4), (22, 53.6), (22, 56.6), (12, 58)], 1.4), 'x', -HW - 7, -HW - 2.8), join([box((-HW - 7, 13.6 + i * 1.8, 55), (1.4, .8, 12)) for i in range(5)])), .35, 1, 50)]); m.add('safety', lv, 'steel_dark', wear=1.6, dens=1.3, label='thumb')
    m.add('safety', lathe([(-HW - 4.2, 0), (-HW - 4.2, 4.6), (-HW - 3.6, 5.4), (-HW - .2, 5.6), (-HW - .2, 0)], 36, (0, 6, 55), 'x', r=.3, rn=2), 'steel_dark', brush='rx', wear=1.4, dens=1.1, label='thumb_hub')
    for sym, an, c in (('safe', 30, (.72, .70, .64)), ('auto', 0, (.60, .035, .015)), ('one', -30, (.72, .70, .64))): q = math.radians(an); m.mark(marks.symbol(sym, 4.0), (-HW, 6 + 23.5 * math.cos(q) + (4.6 if an == 0 else 0), 55 + (20 if an < 0 else 14.6) * math.sin(q)), L, depth=.18, color=c, on=m.rec)
    for sym, y, z in (('safe', 76, 79), ('auto', 87, 52.4), ('one', 80, 41.5)): m.mark(marks.symbol(sym, 4.0), (HW, y, z), R, depth=.18, color=(.72, .70, .64), on=m.rec)
