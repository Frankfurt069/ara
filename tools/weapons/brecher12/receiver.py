"""Receiver, trigger group, bolt, lifter, shell carrier, ghost ring sight."""
from kit import *
from shapes import *
from dims import *
PH = dict(mat='phosphate')
SLOPE = math.degrees(math.atan2(11.2, 26)); HULL = (.215, .010, .007); BRASS = (.80, .56, .22); INK = (.62, .58, .50)
def body(m):
    half = [(0, 95)] + ell(5.0, 82, 11.5, 13, 12) + [(16.5, 32.4), (13.2, 29), (0, 29)]
    o = prism(mirror(half), 'y', RECV[0], RECV[1]); o = cut(o, prism(rnd([(-7.99, 34), (-7.99, 84), (18, 95.2), (213, 95.2), (213, 37), (203, 27), (-7.99, 27)], [0, 3.5, 6, 0, 0, 6, 0], 6), 'x', -30, 30), op='INTERSECT')
    # milled relief along both flanks, stepped front
    o = cut(o, join([prism(rnd([(26, 46), (26, 58), (30, 62), (107, 62), (113, 56), (206, 56), (206, 37.5), (32, 37.5)], 3), 'x', s * 15.7, s * 30) for s in (1,)] + [prism(rnd([(0, 47), (0, 74), (6, 79.5), (38, 79.5), (38, 52), (33, 47)], 2.5), 'x', -30, -15.8)]))
    bevel(o, 0.6, 2, 32); o = cut(o, prism(rect(100, 85.4, 176, 1.9, .94), 'x', -30, -15.5), prism(rect(62, 85.4, 100, 1.9, .94), 'x', 15.5, 30))
    port = rnd([(PORT[0], 64), (PORT[1], 64), (PORT[1], 88.6), (PORT[0], 88.6)], [3, 3, 5, 5], 6)
    o = cut(o, join([prism(port, 'x', 8, 30)])); ed = lambda e: all(v.co.x > 9 and PORT[0] - 1 < v.co.y < PORT[1] + 1 and 63.5 < v.co.z < 89 for v in e.verts); bevel(o, 0.55, 2, 40, only=ed, warn=False)
    o = cut(o, cyl(16, 206, 13.9, 'y', (0, 0, B), 64), prism(rect(0, 53, 26.4, 45, 2), 'y', 16, 206), prism(rect(0, 159, 24.4, 90, 2.5), 'z', 20, 40), prism(rect(0, B - 0.1, 27.0, 27.0, 13.4, 12), 'y', 200, 220), cyl(200, 220, 13.0, 'y', (0, 0, T), 56), join([prism(rect(s * 12.5, 54.5, 2.8, 9.8, 0.6), 'y', 200, 220) for s in (-1, 1)]))
    ins = lambda c, n: abs(c.x) < 13.95 and 16 <= c.y <= 211.8 and 28.9 < c.z < 89.5 and not (n.z < -.9 and c.z < 29.5)
    o, i, cov = split(o, ins, lambda c, n: (n.z > .97 and abs(c.x) < 6.5 and c.y > 22) or c.y < -7.9 or (n.z < -.9 and c.y < 112)); m.add('body', i, 'steel_dark', dens=0.35, wear=0.5, tp=False, label='receiver_inside'); m.add('body', cov, dens=0.2, tp=False, label='receiver_covered', **GUN)
    r = m.add('body', o, wear=1.3, dens=1.15, dirt=0.8, label='receiver', **GUN); m.rec = r
    m.add('body', rail(21, 206.5, TOP, 6.6, foot=14.6, first=SLOT), wear=.85, dens=1.2, label='rail', **PH)
    for k in (3, 9, 15): m.add('body', screw((0, SLOT + k * 10.01, TOP - 3.0), (0, 0, 1), 2.4, 1.2, 'torx', 'flat'), 'steel_dark', dens=1.3, wear=1.2, tp=False, twin='railscrew')
    # cross pins of the trigger group on the right; on the left the carrier's bolts sit on them
    for y in (40, 104): m.add('body', pin((16.4 if y < 100 else 15.7, y, 43), (1, 0, 0), 3.4, 0.8), 'steel', brush='rx', wear=1.3, dens=1.2, twin='rpin')
    m.add('body', pin((16.4, 14, 50), (1, 0, 0), 2.6, 0.5), 'steel', brush='rx', wear=1.2, dens=1.2, twin='spin')
    [m.add('body', screw((s * (16.3 if s > 0 else 15.6), 14 if s > 0 else 7, 73), (s, 0, 0), 2.8, 1.3, 'slot', 'button', 17 if s > 0 else 60), 'steel_dark', wear=1.4, dens=1.2, tp=False) for s in (-1, 1)]; m.mark(marks.crystal(9), (-15.8, 26, 70), (-1, 0, 0), depth=.2, on=r)
    # ejector spring riveted into the left wall, seen through the port
    m.add('body', bevel(box((-12.9, 150, 76), (1.2, 78, 5)), 0.2, 1), 'steel', tp=False, brush='y', label='ejector')
    R = (1, 0, 0); k = dict(on=r); m.mark(marks.text('BRECHER 12', 6.0, 0.1), (15.7, 159, 49.2), R, depth=0.24, color=(.42, .40, .35), **k); m.mark(marks.text('KAL. 12/76   SALZWERK', 2.8, .12), (15.7, 159, 41.4), R, depth=0.18, color=(.42, .40, .35), **k)
    m.mark(marks.crystal(9), (15.7, 66, 50), R, depth=0.2, **k); m.mark(marks.text('NR B12-04417', 2.8, .12), (16.5, 72, 69), R, depth=0.18, color=(.42, .40, .35), **k); m.mark(marks.text('NR\nB12-04417', 2.6), (-15.8, 19, 58), (-1, 0, 0), depth=0.18, color=(.42, .40, .35), **k)
    # tang safety: slides on the slope, forward = ready (red dot open)
    M4 = Matrix.Translation((0, 4.4, 89.45)) @ rot('X', SLOPE); up = (0, -math.sin(math.radians(SLOPE)), math.cos(math.radians(SLOPE)))
    seat = cut(prism(rect(0, 0, 13, 23, 3), 'z', -3, 0.7), prism(rect(0, 0, 8.2, 18.4, 1.6), 'z', -0.8, 3)); m.add('body', move(bevel(seat, 0.3, 2), M4), 'steel_dark', wear=1.4, dens=1.5, label='safety_seat', brush='y')
    b = prism(rnd([(-6.2, -.9), (5.6, -.9), (5.6, 2.0), (3.2, 3.0), (-1.5, 2.5), (-4.6, 3.6), (-6.2, 2.4)], [0, 0, 1, 1.2, 3, 1, .8]), 'x', -3.7, 3.7); b = bevel(b, 0.35, 2, 30); b = cut(b, join([box((0, -2.9 + i * 1.7, 4.0), (9, .7, 2.6)) for i in range(5)])); m.add('safety', move(b, Matrix.Translation((0, 0, 0)) @ M4 @ Matrix.Translation((0, 2.6, 0))), 'steel_dark', wear=1.7, dens=1.6, label='safety')
    m.add('body', move(cyl(-1.2, -0.62, 1.7, 'z', (0, -6.6, 0), 24), M4), 'paint', color=(.55, .012, .008), dens=1.5, wear=.6, tp=False, label='reddot')
def lower(m):
    # housing between the receiver walls, trigger guard in one piece with it
    h = prism(rnd([(12, 33), (12, 25), (20, 22.6), (104, 22.6), (113, 25.5), (113, 33)], [0, 2, 3, 3, 2, 0]), 'x', -11.6, 11.6)
    inner = smooth2([(107.5, 25), (106, 13), (99, 1.5), (86, -5.2), (68, -6.8), (50, -5.4), (34, -1.5), (20, 3.4), (8, 8.6), (-5, 17)], 7); L = len(inner); g = prism(band(inner, [5.6] * 6 + [3.6] * (L - 26) + [3.8 + i * .16 for i in range(20)]), 'x', -7.2, 7.2); bevel(g, 1.1, 3, 50)
    o = union(bevel(h, 0.8, 2), g); o = cut(o, prism(rect(0, 64, 8.6, 31, 2), 'z', 15, 40)); p = m.add('body', o, wear=1.4, dens=0.95, label='guard', **PH)
    for y in (24, 92): m.add('body', screw((-11.5, y, 26.2), (-1, 0, 0), 1.8, 0.4, 'slot', 'button'), 'steel', twin='gscrew', tp=False)
    tp = smooth2([(61.5, 29), (62.8, 22), (61.4, 15), (60.2, 9), (60.6, 4), (63.4, .4)], 6); L = len(tp); bd = band(tp, [6.4 - 2.8 * i / (L - 1) for i in range(L)]); tr = prism(rnd(bd, [1.6 if i in (L - 1, L) else 0 for i in range(2 * L)], 4), 'x', -3.9, 3.9); m.add('trigger', bevel(tr, 1.0, 3, 50), 'steel', wear=1.2, brush='x', dens=1.2, label='trigger')
    # slide release in front of the guard, left side
    c = prism(rnd([(108, 31), (117.6, 31), (117.6, 20), (113.5, 12.4), (107, 11.6), (107, 16), (109.5, 21)], [1, 1, 5, 2.4, 1.6, 2, 5]), 'x', -11.9, -8.4); c = bevel(c, 0.6, 2, 40); c = cut(c, join([turn(box((-12.0, 109.0 + i * 2.0, 16.4), (1.3, .8, 5.6)), 'X', -14, (-12, 110, 16.4)) for i in range(4)])); m.add('catch', c, 'steel_dark', wear=1.6, dens=1.1, label='slide_release')
def action(m):
    N = 'bolt'; o = lathe([(98, 0), (98, 12.2), (100, 13.3), (184, 13.3), (184.6, 12.4), (195, 12.4), (195.6, 11.8), (195.6, 0)], 72, (0, 0, B), r=0.4, rn=2); o = cut(o, box((0, 140, 59.5), (40, 200, 7)), box((13.0, 178, 77), (3.6, 40, 7.4))); m.add(N, bevel(o, 0.35, 2, 40), 'steel', wear=1.2, brush='ry', dens=0.85, label='bolt'); m.mark(marks.text('12/76', 3.4), (13.1, 139, 77.5), (1, 0, 0), (0, 0, 1), depth=.14, reach=2.5, on=m.pieces[-1])
    e = prism(rnd([(160, 10.6), (196.8, 10.6), (196.8, 12.9), (194.6, 14.0), (184, 13.7), (164, 13.3), (160, 12.4)], [.3, .3, .8, 2, 6, 3, 1]), 'z', B - 1.1, B + 5.1); e = move(e, Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))); e.data.flip_normals(); m.add(N, bevel(e, 0.3, 2, 40), 'steel_dark', wear=1.5, dens=1.3, label='extractor'); m.add(N, pin((13.2, 168, 77), (1, 0, 0), 1.3, 0.35, False), 'steel', tp=False)
    m.add(N, bevel(cut(box((0, 146, 58), (23, 74, 11)), box((0, 178, 58), (13, 26, 20))), 0.5, 2), 'steel_dark', wear=1.0, brush='y', dens=0.6, tp=False, label='slide')
    # lifter: polished spoon that closes the loading port and raises the shell
    o = prism(rnd([(-10.6, 112), (10.6, 112), (11.4, 122), (11.4, 203), (6.2, 203), (5.0, 188), (-5.0, 188), (-6.2, 203), (-11.4, 203), (-11.4, 122)], [2, 2, 4, 2.4, 2.4, 4, 4, 2.4, 2.4, 4]), 'z', 33.2, 35.6); o = bend(bevel(o, 0.45, 2), lambda x, y, z: (x, y, z - 0.012 * (121 - min(121, x * x)) + 1.4)); m.add('lifter', o, 'steel', wear=1.3, brush='y', dens=0.9, label='lifter')
    for s in (-1, 1): m.add('lifter', bevel(prism(rnd([(104, 44), (112, 45), (134, 38), (134, 34), (108, 34)], 1.5), 'x', s * 9.9, s * 11.6), 0.3, 2), 'steel_dark', tp=False, dens=.6)
def carrier(m):
    """Six shells beside the receiver, brass up: aluminium plate on the pins of the trigger group, elastomer clips."""
    x0 = -16.7; ys = [57.6 + i * 25.1 for i in range(6)]; a, b = ys[0] - 12.4, ys[-1] + 12.4; pl = prism(rnd([(a + 6, 34.5), (b - 6, 34.5), (b, 41), (b, 84), (b - 5, 88), (a + 5, 88), (a, 84), (a, 41)], 2.4), 'x', x0 - 3, x0); pl = cut(pl, join([prism(slant(y, 40.0, 13, 4.2, 3, 1.6), 'x', x0 - 9, x0 + 6) for y in ys[1:5]] + [prism(slant(y, 83.4, 13, 3.6, 3, 1.4), 'x', x0 - 9, x0 + 6) for y in ys])); m.add('body', bevel(pl, 0.55, 2), 'anodised', wear=1.4, dens=0.75, label='carrier_plate')
    cx = x0 - 3 - 1.4 - 10.4; bar = bevel(prism(rnd([(a + 1.4, 48), (b - 1.4, 48), (b - 1.4, 75.4), (a + 1.4, 75.4)], 2.5), 'x', x0 - 5.2, x0 - 2.4), 0.6, 2); clips = []
    for y in ys:
        arc_ = [(cx + 11.65 * math.cos(q), y + 11.65 * math.sin(q)) for q in [math.radians(-128 + 256 * i / 20) for i in range(21)]]; th = [3.0] + [2.2] * 2 + [2.3] * 15 + [2.2] * 2 + [3.0]
        for z0, z1 in ((48.4, 59.4), (64.2, 75.2)): clips.append(bevel(prism(band(arc_, th), 'z', z0, z1), 0.4, 1, 40))
    m.add('body', bar, 'rubber', color=(.028, .029, .030), dens=0.6, label='clipbar'); m.add('body', join(clips), 'rubber', color=(.028, .029, .030), dens=0.75, wear=1.3, label='clips')
    for i, y in enumerate(ys):
        zt = 92.2 - (0.9, 0.2, 0.0, 0.6, 0.1, 1.1)[i]; head = orient(lathe([(.3, 0), (.3, 3.1), (.04, 3.2), (0, 3.5), (0, 10.3), (.03, 10.8), (.35, 11.2), (.7, 11.3), (1.15, 11.3), (1.55, 11.05), (1.7, 10.4), (15.5, 10.4), (16.2, 10.25), (16.3, 9.6), (16.3, 0)], 36, axis='z'), (0, 0, 0), (0, 0, -1)); prim = orient(lathe([(.12, 0), (.1, 1.6), (.16, 2.5), (.45, 3.0), (.9, 3.05)], 28, axis='z'), (0, 0, 0), (0, 0, -1)); hull = orient(lathe([(9, 0), (9, 10.15), (60.2, 10.15), (61.6, 9.95), (62.7, 9.5), (63.4, 8.8), (63.6, 8.2), (63.3, 7.7), (62.6, 7.4), (60.4, 7.3), (60.4, 0)], 40, axis='z'), (0, 0, 0), (0, 0, -1)); h = [move(hull, Vector((cx, y, zt)))] + [move(q, Matrix.Translation((cx, y, zt)) @ rot('Z', (0, 38, -29, 52, -44, 17)[i])) for q in (head, prim)]
        p = m.add('body', h[0], 'polymer', color=HULL, rough=-0.26, smooth=85, wear=0.35, dirt=.5, dens=1.0, twin='hull', label=f'hull{i}'); m.add('body', move(crimp(), Matrix.Translation((cx, y, zt - 62.5)) @ rot('Z', 17 * i)), 'polymer', color=HULL, rough=-.2, wear=.5, dens=.9, twin='crimp', label=f'crimp{i}'); q = m.add('body', h[1], 'brass', color=BRASS, rough=-.07, dirt=.5, brush='rz', dens=1.15, wear=.8, twin='brass', label=f'brass{i}'); m.add('body', h[2], 'copper', brush='rz', dens=1.1, twin='primer', tp=False)
        if i == 0:
            m.mark(marks.text('ARA 12/70', 3.9, 0.12), (cx - 10.15, y, zt - 41.5), (-1, 0, 0), (0, 1, 0), kind='print', color=INK, wear=.25, reach=3, on=p); p.pattern('ribs', [(-90, zt - 58.6), (90, zt - 58.6), (90, zt - 17.5), (-90, zt - 17.5)], 'rz', pitch=1.06, depth=.055, centre=(cx, y), angle=90)
            for s in (-1, 1): m.mark(marks.text('12' if s < 0 else 'SW', 3.0, .12), (cx + 6.6 * s, y, zt), (0, 0, 1), (0, 1, 0), depth=0.16, on=q)
    for y in (40, 104): m.add('body', cyl(-22.2 if y > 100 else -16.9, -14, 3.2, 'x', (0, y, 43), 24), 'steel_dark', dens=.4, tp=False) if y > 100 else m.add('body', pin((-16.4, y, 43), (-1, 0, 0), 3.4, 0.8), 'steel', brush='rx', wear=1.3, dens=1.2, twin='rpin')
    for y, z in ((ys[0] - 0.2, 42.4), (ys[-1] + 0.2, 42.4)): m.add('body', screw((x0 - 3, y, z), (-1, 0, 0), 4.4, 2.6, 'hex', 'button'), 'steel_dark', wear=1.4, dens=1.2, twin='carrierbolt')
def crimp():
    """Star fold that closes the front of a hull, looking down (-z); origin in the middle, radius 7.3."""
    n = 72; R = (0, 1.0, 2.2, 3.8, 5.6, 6.7, 8.0); bm = bmesh.new(); up = lambda r, i: 0 if r == 0 else (.62 * min(1, r / 3.0) * abs((i * 6 / n + .5) % 1 - .5) * 2 ** .5 * 1.6 * min(1, max(0, (7.6 - r) / 1.6)) - .1 - max(0, 1.6 - r) * .3); rows = []
    for r in R: rows.append([bm.verts.new((0, 0, .7))] if r == 0 else [bm.verts.new((r * math.cos(2 * PI * i / n), r * math.sin(2 * PI * i / n), -up(r, i))) for i in range(n)])
    for i in range(n): bm.faces.new((rows[0][0], rows[1][(i + 1) % n], rows[1][i]))
    for a, b in zip(rows[1:], rows[2:]): [bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])) for i in range(n)]
    from kit import geo; return geo.obj(bm, fix=False)
def rear_sight(m):
    # base clamps on the rail; everything here disappears when an optic is mounted
    N = 'std_optic'; y0, y1 = 24.5, 47.5; c = 36.0; b = prism(mirror([(0, TOP + 3.6), (8.6, TOP + 3.6), (12.6, TOP + 0.4), (12.6, TOP - 5.6), (9.4, TOP - 7.6), (8.2, TOP - 6.4), (10.9, TOP - 3.6), (10.9, TOP - 1.7), (8.9, TOP + 0.05), (0, TOP + 0.05)]), 'y', y0, y1); m.add(N, bevel(b, 0.45, 2, 30), wear=.95, dens=1.4, label='rearbase', **PH)
    ears = [prism(rnd([(y0 + 1.5, TOP + 2), (y0 + 4, TOP + 13), (y0 + 8, TOP + 18), (y1 - 9, TOP + 18), (y1 - 4.5, TOP + 12), (y1 - 1.5, TOP + 2)], [0, 5, 3, 3, 5, 0]), 'x', s * 9.2, s * 11.5) for s in (-1, 1)]; m.add(N, bevel(join(ears), 0.55, 2, 40), wear=1.0, dens=1.4, label='ears', **PH)
    leaf = prism(rnd([(-5.4, TOP + 2.5), (5.4, TOP + 2.5), (5.0, SIGHT - 3), (-5.0, SIGHT - 3)], [0, 0, 1, 1]), 'y', c - 1.6, c + 1.6); ring = lathe([(c - 2.3, 4.7), (c - 2.3, 6.0), (c - 1.6, 6.9), (c + 1.6, 6.9), (c + 2.3, 6.2), (c + 2.3, 4.7)], 64, (0, 0, SIGHT), closed=True, r=0.22, rn=1); m.add(N, bevel(leaf, 0.35, 2), 'nitride', wear=1.0, dens=1.9, label='leaf'); m.add(N, ring, 'nitride', wear=1.2, dens=2.0, label='aperture')
    m.add(N, cyl(-9.6, 9.6, 1.5, 'x', (0, c, TOP + 6.2), 20), 'steel', brush='rx', dens=1.2, tp=False, label='windage_screw'); m.add(N, knurl((11.4, c, TOP + 6.2), (1, 0, 0), 4.3, 4.4, 1.1, 0.35, 0.6), 'steel_dark', wear=1.5, dens=1.7, label='windage'); m.add(N, screw((-11.4, c, TOP + 6.2), (-1, 0, 0), 2.6, 1.0, 'slot', 'button'), 'steel_dark', wear=1.3, dens=1.5, tp=False)
    m.add(N, screw((12.4, c, TOP - 3.0), (1, 0, 0), 3.0, 2.2, 'torx'), 'steel_dark', wear=1.3, dens=1.3, tp=False); m.add(N, screw((-12.4, c, TOP - 3.0), (-1, 0, 0), 2.4, 0.8, 'none', 'button'), 'steel', wear=1.3, dens=1.3, tp=False)
    m.mark(marks.ticks(7, 1.3, 1.9, 1.2, 3, .1), (0, y0 + 3.2, TOP + 3.6), (0, 0, 1), (0, 1, 0), depth=.12, color=(.6, .58, .5))
