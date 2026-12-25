"""Geometry of FALK 7, an own design. Millimetres in gun space (see falk7_kit.py). Bore axis z=75, optic axis z=145, muzzle y=600."""
import math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from falk7_kit import *
from mathutils import Vector
BORE, EYE = 75, 145
UP = [(10, 50), (17.2, 50), (20.6, 55), (20.6, 84), (15.5, 94.5), (9.5, 98.6)]
HG = [(11, 43), (18.5, 46.5), (24.2, 57), (24.2, 84), (17, 95), (9.5, 98.6)]
def scale_in(half, d):
    c = Vector((0, 72)); return [tuple(Vector(p) - (Vector(p) - c).normalized() * d) for p in half]

def rail(y0, y1, tag=0):
    add('body', bevel(prism(mirror([(9.5, 97.5), (7.8, 99.4), (7.8, 103.6)]), 'y', y0, y1), 0.35, 1), GRAPHITE, wear=0.6); y = y0 + 1.2
    sec = mirror([(7.8, 102.8), (10.6, 105.6), (10.6, 107.1), (8.6, 109.2)])
    while y + 4.9 <= y1 + 0.5: add('body', bevel(prism(sec, 'y', y, y + 4.9), 0.5, 1, 25), GRAPHITE, wear=1.0, dens=1.0); y += 10

def upper():
    o = bevel(prism(rnd(mirror(UP), 1.2, 2), 'y', -46, 167.6), 0.9, 2, 40)
    bore = lathe([(-60, 13.4), (150, 13.4)], 40, (0, 0, BORE))
    port = prism(rnd([(61, 63), (129, 63), (129, 82), (123, 88), (61, 88)], 2.5), 'x', 8, 40)
    slot = prism(rect(69, 85.6, 121, 7.6, 3.7, 6), 'x', -40, -6)
    cut(o, bore, port, slot)
    # shallow engraving fields and slanted "feather" grooves
    for s in (-1, 1):
        a, b = sorted((s * 19.7, s * 40)); y = [140, 150.5, 159] if s > 0 else [143, 151.5, 160]
        for i, yy in enumerate(y): cut(o, prism(slant(yy, 69 + (i - 1) * 1.5, 4.6, 20 - i * 3.4, 9, 1.6), 'x', *sorted((s * 18.6, s * 40))))
        cut(o, prism(rnd([(-38, 58), (46, 58), (52, 66), (52, 76), (-30, 76), (-38, 70)], 2) if s < 0 else rnd([(-38, 58), (36, 58), (42, 66), (42, 78), (-30, 78), (-38, 70)], 2), 'x', a, b))
    cut(o, prism([(-60, 84), (-34, 100.5), (-60, 100.5)], 'x', -40, 40))
    add('body', o, GRAPHITE, wear=0.8)
    add('body', bevel(cut(prism(rnd([(58, 60), (132, 60), (132, 83.5), (124.6, 91), (58, 91)], 3), 'x', 20.2, 21.6), prism(rnd([(61.5, 63.5), (128.5, 63.5), (128.5, 82), (122.8, 87.6), (61.5, 87.6)], 2.4), 'x', 0, 40)), 0.35, 1), GRAPHITE, wear=1)
    # brass deflector, hinge and open dust cover on the right
    add('body', bevel(prism(rnd([(19, 36), (27.5, 52), (27.5, 56.5), (19, 57.5)], 1.2), 'z', 62, 87), 0.9, 2), GRAPHITE, wear=1.3)
    add('body', lathe([(60, 1.5), (60.5, 1.9), (129.5, 1.9), (130, 1.5)], 14, (22.6, 0, 60.4)), STEEL, wear=0.9)
    for y in (64, 94, 124): add('body', bevel(prism(rect(22.4, 60.4, 5, 5, 2.2, 5), 'y', y - 3.5, y + 3.5), 0.4, 1), GRAPHITE)
    dc = bevel(cut(prism(rnd([(62, 37.5), (128, 37.5), (128, 59.6), (62, 59.6)], [4, 4, 0.5, 0.5]), 'x', 22.6, 24.0), *[prism(slant(y, 48.5, 15, 12.5, 6, 2.4), 'x', 23.5, 40) for y in (78, 112)]), 0.35, 1)
    add('body', turn(dc, 'Y', -7, (23, 0, 60)), STEEL, wear=1.1); add('body', turn(bevel(box((24.4, 95, 40.8), (2.6, 9, 2.6)), 0.6, 2), 'Y', -7, (23, 0, 60)), STEEL)
    add('body', prism(rect(69, 85.6, 123, 9.4, 4.6, 6), 'x', -12.4, -11.9), DARK, dens=0.4)     # felt lip behind the charging slot
    for y in (0, 30, 136): screw('body', (-20.4, y - 18 if y < 100 else y, 90 if 0 else 80.5), (-1, 0, 0), 2.1, 1.0, 'torx', dens=1.2) if y == 136 else None

def lower():
    out = [(-46, 49.8), (-46, 34), (-38, 25), (-26, 20), (15, 19.5), (23, 27), (32, 39), (76, 39), (85, 30), (85, -2), (92, -7), (150, -1), (160, 6), (165, 40), (167.5, 49.8)]
    o = bevel(prism(rnd(out, [0.5, 4, 5, 5, 2, 5, 6, 5, 6, 3, 3, 4, 6, 4, 0.5]), 'x', -16.8, 16.8), 1.3, 3, 40)
    cut(o, prism(rect(0, 122, 25.4, 65, 3), 'z', -20, 49.2))
    for s in (-1, 1):
        a, b = sorted((s * 15.7, s * 40)); cut(o, prism(rnd([(95, 8), (150, 13), (156, 40), (108, 40), (95, 27)], 3), 'x', a, b)); cut(o, prism(rnd([(-37, 36.5), (26, 36.5), (32, 45), (-37, 45)], 2), 'x', *sorted((s * 16.1, s * 40))))
    add('body', o, GRAPHITE, wear=0.9)
    # flared magazine well collar
    o = bevel(prism(rnd([(84, 5.5), (84, -5), (91, -11.5), (152, -5), (162.5, 3), (163, 10.5)], [2, 3, 3, 3, 3, 2]), 'x', -19.6, 19.6), 1.5, 3, 40); cut(o, prism(rect(0, 122, 25.6, 65.2, 3), 'z', -30, 40)); bev = o; add('body', bev, GRAPHITE, wear=1.3)
    for s in (-1, 1):
        for y in (100, 146): screw('body', (s * 19.4, y, -1 if y < 120 else 4), (s, 0, 0), 2.4, 0.9, 'hex')
    # trigger guard, finger shelf
    g = strip(rnd([(12, 14), (25, 3), (36, -1.6), (70, -1.6), (80, 2), (87, 9)], [0, 8, 10, 10, 6, 0], 5), 3.4); add('body', bevel(prism(g, 'x', -6.6, 6.6), 1.0, 2, 40), GRAPHITE, wear=1.2)
    # controls
    for s in (-1, 1):
        d = (s, 0, 0); X = lambda v: s * v
        for y, z, r in ((-37, 41, 4.4), (157, 43.6, 4.4)): add('body', orient(lathe([(-0.5, r + 1.3), (0.5, r + 1.3), (0.9, r + 0.9), (0.9, r), (0.3, r), (0.3, r - 0.3), (1.5, r - 0.3), (1.9, r - 0.8), (1.9, 1.9), (0.7, 1.3), (0.7, 0.05)], 36, axis='z'), (X(16.8), y, z), d), STEEL, wear=1)
        for y, z in ((45.5, 43.8), (68, 43.6)): pin('body', (X(16.6), y, z), d, 2.7, 0.7)
        # selector: drum with accent ring, slanted lever
        add('body', orient(lathe([(-0.5, 8.2), (1.0, 8.2), (1.5, 7.6), (1.5, 6.9)], 40, axis='z'), (X(16.6), 4, 31), d), ACCENT, wear=0.6)
        lev = bevel(prism(rnd([(-3.5, 25.5), (5, 24.6), (10, 27), (31, 33.2), (32, 37.4), (29, 38.8), (8, 37.6), (-1.5, 37), (-4, 32)], [3, 3, 2, 2, 1.5, 2, 3, 3, 3]), 'x', *sorted((X(17.6), X(21.2)))), 0.9, 2, 35)
        cut(lev, *[prism(slant(18 + 4.2 * i, 34.4 + i * 0.7, 1.5, 9, 2, 0.5, 2), 'x', *sorted((X(20.4), X(30)))) for i in range(3)]); add('body', lev, STEEL, wear=1.4, dens=1.2); screw('body', (X(21.1), 3.4, 31), d, 2.6, 0.7, 'torx', dens=1.2)
    # magazine release: right side button with fence, ambidextrous paddle on the left
    add('body', bevel(cut(prism(rnd(rect(77, 25.5, 17, 17, 5, 5), 0), 'x', 16.0, 19.6), prism(rect(77, 25.5, 12.4, 12.4, 3.4, 5), 'x', 10, 40)), 0.6, 2, 40), GRAPHITE, wear=1.2)
    b = bevel(prism(rect(77, 25.5, 11.4, 11.4, 3, 5), 'x', 15, 20.4), 0.8, 2, 40); cut(b, *[prism(rect(77, 25.5 + d, 9.4, 1.1, 0.4, 2), 'x', 19.7, 30) for d in (-3.2, 0, 3.2)]); add('body', b, STEEL, wear=1.4, dens=1.2)
    p = bevel(prism(rnd([(71, 44), (80, 46), (89, 43), (91, 33), (86, 21), (79, 21), (77, 33)], [3, 3, 3, 3, 3, 3, 3]), 'x', -20.6, -17.4), 0.9, 2, 40); cut(p, *[prism(rect(83.2 + i * 0.5, 24 + i * 3.1, 7.4, 1.2, 0.4, 2), 'x', -30, -20) for i in range(4)]); add('body', p, STEEL, wear=1.4, dens=1.2); pin('body', (-20.4, 82, 39.5), (-1, 0, 0), 2.0, 0.5)

def grip():
    rings, N = [], 40; key = [(0, 24, -3, 25, 15.6), (0.1, 15, -3, 24.5, 15.2), (0.25, 2, -5, 23, 14.6), (0.4, -16, -9.5, 22.8, 15.4), (0.55, -34, -14.5, 22, 15.2), (0.7, -53, -19.5, 21.3, 14.4), (0.85, -72, -24.5, 22.2, 14.8), (0.95, -86, -28, 24, 15.8), (1, -93, -29.5, 24.6, 16.2)]
    def at(t, k):
        for a, b in zip(key, key[1:]):
            if t <= b[0]: u = (t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); return a[k] + (b[k] - a[k]) * u
    M = 34
    for j in range(M + 1):
        t = j / M; z, cy, d, w = (at(t, k) for k in range(1, 5)); r = []
        for i in range(N):
            a = 2 * math.pi * i / N; c, s = math.cos(a), math.sin(a); e = 2 / 2.7; x = w * math.copysign(abs(c) ** e, c); y = d * math.copysign(abs(s) ** e, s)
            if s > 0: x *= 1 - 0.2 * s * s                                 # narrower front strap
            if s > 0.2: y += 1.6 * math.sin(t * 15.5 + 2.2) * s * (0.15 < t < 0.8)
            r.append((x, cy + y, z + 0.18 * y * (t - 0.0)))
        rings.append(r)
    for w in (0.985, 0.93): rings.append([(x * w, (y + 30) * w - 30, z - (1.2 if w > 0.95 else 1.9)) for x, y, z in rings[M]])
    add('body', loft(rings), SANDPOLY, wear=0.8, smooth=50)
    # beavertail and base plug
    add('body', bevel(prism(rnd([(-52, 32), (-44, 33.5), (-20, 21), (-22, 6), (-28.5, 6), (-33, 18), (-52, 27)], [2, 3, 4, 2, 3, 8, 3]), 'x', -10.5, 10.5), 3.2, 4, 40), SANDPOLY, wear=1)
    c = bevel(prism(rect(0, -33, 23, 35, 7, 6), 'z', -100.5, -90), 1.2, 2, 40); turn(c, 'X', 9, (0, -30, -95)); add('body', c, POLY, wear=1); screw('body', (0, -34, -100.6), (0, -0.16, -1), 3.4, 0.8, 'hex')

def handguard():
    y0, y1 = 168.4, 472; o = bevel(prism(rnd(mirror(HG), 1.6, 3), 'y', y0, y1), 0.8, 2, 40); cut(o, prism(mirror(scale_in(HG, 2.7)), 'y', y0 - 5, y1 + 5)); cut(o, prism([(452, 20), (480, 92), (480, 20)], 'x', -50, 50))
    for s in (-1, 1):
        for i in range(6): cut(o, prism(slant(209 + i * 41, 70.6, 25 - (i > 3) * 2, 23.4, 15, 4.4, 4), 'x', *sorted((s * 23.3, s * 50))))   # stepped surround
        cut(o, prism(rect(321, 86.6, 262, 1.3, 0.5, 2), 'x', *sorted((s * 21.9, s * 50))), prism(rect(435, 57.6, 50, 1.3, 0.5, 2), 'x', *sorted((s * 23.2, s * 50))))
    for i in range(6): cut(o, prism(slant(209 + i * 41, 70.6, 18.5 - (i > 3) * 2, 18.4, 12, 3.0, 4), 'x', -50, 50))
    for s in (-1, 1):
        for i in range(6): c = prism(rect(222 + i * 41, 0, 21, 6.4, 3.1, 5), 'z', -8, 8); orient(c, (s * 20.8, 0, 89.4), (s * 0.84, 0, 0.55)); cut(o, c)
        for i, y in enumerate((177, 189)): cut(o, prism(slant(y, 70.5, 3.4, 22, 14, 1.2, 3), 'x', *sorted((s * 23.2, s * 50))))
    cut(o, *[prism(rect(0, 214 + i * 41, 7, 25, 3.4, 5), 'z', 20, 55) for i in range(6)])
    add('body', o, SAND, wear=0.9)
    # seam ring between receiver and handguard, front lip, clamp screws
    add('body', bevel(cut(prism(rnd(mirror([(p[0] + 0.9, p[1] - (0.9 if p[1] < 60 else -0.0)) for p in HG]), 1.6, 3), 'y', 168.0, 173.5), prism(mirror(scale_in(HG, 3)), 'y', 100, 200)), 0.6, 2, 40), GRAPHITE, wear=1.3)
    for s in (-1, 1):
        for y in (194.5, 447): screw('body', (s * 24.1, y, 81.5 if y < 300 else 64), (s, 0, 0), 2.9, 1.0, 'torx')
        # sling cup
        add('body', orient(lathe([(-0.5, 7.4), (0.6, 7.4), (1.1, 6.9), (1.1, 5.2), (-2.5, 4.9), (-2.5, 0.05)], 36, axis='z'), (s * 24.1, 459, 79), (s, 0, 0)), STEEL, wear=1)
    # lower grip shell with ribs: the left hand lies here
    sh = [(11.4, 41.2), (19.6, 45), (25.6, 56.4), (25.6, 60.5)]; inn = [(24.0, 60.5), (24.0, 57), (18.4, 46.7), (10.9, 43.2)]; prof = [(-x, z) for x, z in sh[::-1]] + sh + inn + [(-x, z) for x, z in inn[::-1]]
    s = bevel(prism(prof, 'y', 212, 408), 0.6, 2, 35); add('body', s, POLY, wear=1)
    rib = [(11.0, 39.9), (20.2, 44.0), (26.8, 56.2), (26.8, 59.2)]; rin = [(25.4, 59.2), (25.4, 56.6), (19.4, 45.2), (11.2, 41.4)]; rp = [(-x, z) for x, z in rib[::-1]] + rib + rin + [(-x, z) for x, z in rin[::-1]]
    for i in range(20): add('body', bevel(prism(rp, 'y', 217 + i * 9.4, 217 + i * 9.4 + 5.4), 0.75, 2, 35), POLY, wear=1.2)

def light():
    """Light and laser box on the left rail side, cable, pressure pad on top."""
    X = -24.0; o = bevel(prism(rnd([(X, 66), (X - 14, 66), (X - 18, 70), (X - 18, 86), (X - 13, 91), (X, 91)], 1.2, 2), 'y', 372, 432), 1.3, 3, 40)
    cut(o, *[prism(slant(386 + i * 5, 78, 2, 13, 4, 0.8, 2), 'x', X - 40, X - 17.1) for i in range(5)], prism(rect(415, 78, 17, 13, 2, 4), 'x', X - 40, X - 17.3)); add('body', o, POLY, wear=1.3)
    add('body', bevel(prism(rnd([(X + 3, 70), (X - 2, 70), (X - 2, 87), (X + 3, 87)], 0.5), 'y', 380, 424), 0.8, 2), GRAPHITE, wear=1.2)
    add('body', lathe([(430, 8.2), (431, 9.4), (443, 10.4), (446, 10.4), (447, 9.6), (447, 8.4), (444, 7.8), (444, 0.05)], 44, (X - 9.4, 0, 76), wob=lambda i, y: -0.7 * (i % 5 < 2) if 431.5 < y < 445 else 0), GRAPHITE, wear=1.4)
    add('body', lathe([(430, 3.6), (437, 3.6), (437.5, 3.1), (437.5, 2.2), (436, 2.1), (436, 0.05)], 24, (X - 6.5, 0, 88.4)), GRAPHITE, wear=1.2)
    add('body', lathe([(371, 5.6), (366, 5.6), (365, 4.8), (365, 0.05)], 30, (X - 9.4, 0, 78), wob=lambda i, y: -0.5 * (i % 3 == 0) if y < 370.5 and y > 365.2 else 0), GRAPHITE, wear=1.3, smooth=30)
    for y in (377, 427): screw('body', (X - 6, y, 91), (-0.55, 0, 0.83) if 0 else (0, 0, 1), 1.9, 0.6, 'torx', dens=1.1)
    for y, z in ((377, 70.8), (427, 70.8), (377, 85.8), (427, 85.8)): screw('body', (X - 17.9, y, z), (-1, 0, 0), 1.5, 0.5, 'torx', dens=1.1)
    # cable with two clips
    way = [(X - 5, 372, 86), (X - 5, 362, 87.5), (X - 1.4, 350, 89), (-22.2, 336, 90.5), (-20.2, 322, 93.5), (-17.0, 312, 98), (-13.6, 303, 104), (-10, 297, 110.4), (-6, 294, 111.4)]; P = [Vector(p) for p in way]; path = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(5): t = j / 5; path.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(P[-1]); rings = []
    for i, q in enumerate(path): t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); u = t.cross(Vector((0.2, 0.1, 1))).normalized(); v = t.cross(u); rings.append([tuple(q + (u * math.cos(k * math.pi / 5) + v * math.sin(k * math.pi / 5)) * 1.55) for k in range(10)])
    add('body', loft(rings), RUBBER, wear=0.6, dens=0.9, smooth=60)
    o = bevel(prism(rnd(mirror([(11.8, 102.5), (13.6, 105), (12.6, 110), (8, 112.4)]), 1.4, 3), 'y', 230, 294), 1.5, 3, 40); cut(o, *[prism(slant(0, 246 + i * 5.2, 12, 1.8, 0, 0.8, 3), 'z', 111.7, 130) for i in range(7)]); add('body', o, RUBBER, wear=1, dens=1.1)

def extras():
    # riveted data plate, sling ring, cocking stop, side sling loop
    add('body', bevel(prism(rnd(rect(8, 67, 66, 13.4, 2.4, 4), 0), 'x', -20.6, -19.2), 0.3, 1), STEEL, wear=1.1, dens=1.3)
    for y in (-21, 37): pin('body', (-20.5, y, 67), (-1, 0, 0), 1.3, 0.5, BARE, 16, 1.2, False)
    ring = strip(rnd([(-2, 60), (-9, 57), (-9, 41), (-2, 38), (-1.99, 60)], 0), 3.0) if 0 else None
    o = bevel(cut(prism(rnd([(18, 58), (31, 55), (31, 39), (18, 36)], [1, 5, 5, 1], 6), 'y', -50.4, -47), prism(rnd([(10, 54.4), (27.6, 52.4), (27.6, 41.6), (10, 39.6)], [0, 3, 3, 0], 6), 'y', -100, 100)), 0.9, 2, 40); both('body', o, STEEL, wear=1.5) if 0 else add('body', flipx(o), STEEL, wear=1.5); bpy.data.objects.remove(o)
    for s in (-1, 1): add('body', bevel(prism(rnd([(126, 91.2), (150, 91.2), (156, 87), (132, 87)] if 0 else [(-44, 80), (-6, 80), (-10, 83.4), (-44, 83.4)], 0.8, 2), 'x', *sorted((s * 19.8, s * 21.4))), 0.5, 2), GRAPHITE, wear=1.2)

def barrel():
    fl = lambda i, y: 0
    add('body', lathe([(150, 11), (300, 11), (303, 9.6), (470, 9.6), (472, 9.0), (549, 9.0), (549.6, 8.4), (556, 8.4)], 40, (0, 0, BORE)), STEEL, wear=0.8)
    add('body', lathe([(168, 17), (190, 17), (191, 16), (191, 12)], 24, (0, 0, BORE)), STEEL, dens=0.5)
    add('body', lathe([(160, 3.1), (486, 3.1)], 20, (0, 0, 91.5)), BARE, dens=0.7)
    gb = bevel(prism(rnd([(9, 63), (13.2, 69), (13.2, 80), (7.4, 87), (7.4, 96), (4.5, 98.4), (-4.5, 98.4), (-7.4, 96), (-7.4, 87), (-13.2, 80), (-13.2, 69), (-9, 63)], 1.6, 3), 'y', 477, 501), 1.0, 2, 40); cut(gb, *[prism(slant(484 + i * 6.4, 74, 2.6, 9, 4, 0.8, 2), 'x', *r) for i in range(3) for r in ((12.4, 30), (-30, -12.4))]); add('body', gb, STEEL, wear=1.2)
    kn = lathe([(500, 5.6), (501.6, 6.2), (508, 6.2), (509.4, 5.2), (509.4, 2.4), (508.4, 2.2), (508.4, 0.05)], 36, (0, 0, 90.4), wob=lambda i, y: -0.45 * (i % 3 == 0) if 501 < y < 509 else 0); add('body', kn, STEEL, wear=1.3)
    for y in (482.5, 495.5): screw('body', (0, y, 62.9), (0, 0, -1), 2.3, 0.8, 'hex')
    # flash hider: crowned, five slanted slots, wrench flats, washer
    add('body', lathe([(546.5, 10.4), (547, 11.2), (549.5, 11.2), (550, 10.4)], 36, (0, 0, BORE)), BARE, wear=1)
    fh = lathe([(550, 9.6), (551, 10.9), (559, 10.9), (560.2, 10.2), (561.6, 10.2), (563, 11.6), (594, 11.6), (598, 10.6), (600, 9.2), (600, 7.6), (597, 6.3), (566, 5.4), (566, 0.05)], 48, (0, 0, BORE))
    for k in range(5): c = prism(slant(580, 0, 21, 4.6, 0, 2.2, 5), 'x', 3.2, 20); turn(c, 'Z', 7, (0, 580, 0)); turn(c, 'Y', 72 * k + 18); move(c, Matrix.Translation((0, 0, BORE))); cut(fh, c)
    cut(fh, *[box((s * 14.6, 555, BORE), (8, 7, 20)) for s in (-1, 1)]); add('body', fh, STEEL, wear=1.4)

def stock():
    add('body', bevel(prism(rnd(mirror([(10, 31), (17.4, 33.5), (18.2, 51), (20.4, 56), (20.4, 82), (14.5, 91.5), (9, 93)]), 2, 3), 'y', -51.2, -46.3), 0.9, 2, 40), GRAPHITE, wear=1.2)
    add('body', lathe([(-51, 18.2), (-52, 19), (-60, 19), (-61.4, 18), (-61.4, 14)], 48, (0, 0, 71), wob=lambda i, y: -1.7 * (i % 8 < 3) if -61 < y < -51.5 else 0), STEEL, wear=1.3)
    add('body', lathe([(-51, 14.4), (-214, 14.4), (-216, 13), (-216, 0.05)], 40, (0, 0, 71)), GRAPHITE, wear=1.1)
    for i in range(5): add('body', bevel(box((0, -66 - i * 6, 85.0), (7, 3.2, 1.6)), 0.4, 1), GRAPHITE, wear=1.2, dens=0.8)
    # tube housing and skeleton blade
    H = [(10, 51), (16, 53), (19.4, 60), (19.4, 80), (14, 89), (8, 91.5)]
    o = bevel(prism(rnd(mirror(H), 2.4, 3), 'y', -246, -99), 1.4, 3, 40); cut(o, lathe([(-230, 14.7), (-80, 14.7)], 40, (0, 0, 71)))
    for s in (-1, 1):
        for i in range(4): cut(o, prism(slant(-128 - i * 17, 70, 6.5, 15 - i * 1.6, -8, 2, 3), 'x', *sorted((s * 17.9, s * 40))))
    add('body', o, SANDPOLY, wear=0.9)
    out = [(-101, 56), (-104, 47), (-124, 45), (-160, 40), (-190, 21), (-207, -8), (-220, -27), (-250, -31), (-250, 56)]
    o = prism(rnd(out, [0, 5, 6, 10, 14, 12, 8, 3, 0], 5), 'x', -11.5, 11.5); hole = prism(rnd([(-178, 43), (-201, 24), (-218, -6), (-232, -8), (-232, 43)], [4, 8, 6, 5, 6], 5), 'x', -30, 30); cut(o, hole); bevel(o, 2.2, 3, 50); add('body', o, SANDPOLY, wear=0.9)
    # cheek rest, length lever, plate, rubber pad
    ch = bevel(prism(rnd(mirror([(9, 84), (18.2, 85.5), (17.4, 93), (10.5, 98.2)]), 2.5, 4), 'y', -236, -112), 2.4, 3, 40); cut(ch, *[prism(slant(-216 + i * 7, 93, 2, 30, 0, 0.6, 2), 'x', *r) for i in range(13) for r in ((16.4, 30), (-30, -16.4))]); add('body', ch, POLY, wear=0.8)
    for s in (-1, 1): screw('body', (s * 18.3, -122, 88.6), (s, 0, 0), 2.6, 0.9, 'hex'); add('body', orient(lathe([(-0.5, 7.2), (0.5, 7.2), (1.0, 6.7), (1.0, 5.1), (-2.5, 4.9), (-2.5, 0.05)], 36, axis='z'), (s * 19.3, -232, 71), (s, 0, 0)), STEEL, wear=1)
    lv = bevel(prism(rnd([(-108, 49), (-112, 41), (-150, 33.5), (-153, 36.5), (-150, 41), (-128, 46)], 2.5, 4), 'x', -7, 7), 1.2, 2, 40); cut(lv, *[prism(rect(-136 - i * 4, 34.6 - i * 0.8, 1.6, 4, 0.5, 2), 'x', -20, 20) for i in range(4)]); add('body', lv, POLY, wear=1.2)
    add('body', bevel(prism(rnd([(-246, 96), (-254, 95), (-257, -31), (-249, -35), (-244, -30), (-244, 92)], 3, 4), 'x', -15.5, 15.5), 2.4, 3, 40), SANDPOLY, wear=1)
    pad = bevel(prism(rnd([(-253, 95.5), (-265, 91), (-271, 70), (-270.5, 0), (-271, -30), (-266, -37), (-255, -35.5)], [2, 8, 20, 30, 8, 5, 2], 6), 'x', -16.4, 16.4), 3.6, 4, 40); cut(pad, *[box((0, -272.5, -24 + i * 8.2), (50, 7, 2.6)) for i in range(13)]); add('body', pad, RUBBER, wear=0.8)

def iron_sights():
    for y, d, g in ((-22, 1, 'body'), (442, -1, 'body')):
        add(g, bevel(prism(rnd(mirror([(12.6, 101.5), (13.8, 104), (13.8, 107), (11.4, 111.4)]), 1, 2), 'y', y - 9, y + 9), 0.8, 2, 35), GRAPHITE, wear=1.2, dens=1.15)
        a = bevel(prism(rnd([(y + d * 7, 111), (y + d * 7, 114.6), (y - d * 6, 115.6), (y - d * 13, 114.4), (y - d * 13, 111.4)], [2, 3, 1, 2, 1]), 'x', -7.6, 7.6), 0.7, 2, 35); cut(a, prism(rect(0, y - d * 6, 6.4, 9, 2, 4), 'z', 113.6, 130)); add(g, a, STEEL, wear=1.4, dens=1.15)
        for s in (-1, 1): add(g, bevel(prism(rnd([(y + d * 9, 110), (y + d * 9, 116), (y + d * 3, 117.4), (y - d * 2, 110)], 1.5), 'x', *sorted((s * 8.2, s * 11.2))), 0.6, 2, 35), GRAPHITE, wear=1.4); screw(g, (s * 13.7, y - 1 * d, 105.4), (s, 0, 0), 2.7, 1.0, 'torx')

def magazine():
    # centre line: straight in the well, then a gentle forward curve
    Y0, Z0 = 122, 47; path = []; a = math.radians(4); y, z = Y0 - 3, Z0
    for i in range(37): path.append((y, z, a)); st = 5; z -= st * math.cos(a); y += st * math.sin(a); a += math.radians(0.75) if z < 5 else 0
    def side(off): return [(y + math.cos(a) * off, z + math.sin(a) * off) for y, z, a in path]
    F, B = side(30.6), side(-30.6); o = bevel(prism(rnd(B + F[::-1], [3] + [0] * 35 + [2, 2] + [0] * 35 + [6]), 'x', -11.75, 11.75), 2.0, 3, 60)
    holes = []
    for s in (-1, 1):
        for k in range(5): i = 14 + k * 4; y, z, a = path[i]; holes.append((y - 19 * math.cos(a), z - 19 * math.sin(a), a)); c = prism(rect(0, 0, 15, 5.4, 2.6, 5), 'x', *sorted((s * 6.2, s * 30))); turn(c, 'X', math.degrees(a)); move(c, Matrix.Translation((0, holes[-1][0], holes[-1][1]))); cut(o, c)
        # long slanted relief panels
        P = [(path[i][0] + math.cos(path[i][2]) * v, path[i][1] + math.sin(path[i][2]) * v) for i, v in [(k, -8) for k in range(12, 34)] + [(k, 21) for k in range(31, 11, -1)]]; cut(o, prism(rnd(P, [2] + [0] * 20 + [2, 2] + [0] * 18 + [2]), 'x', *sorted((s * 10.7, s * 30))))
    cut(o, prism(rect(0, Y0 - 1, 15.5, 52, 2), 'z', 40, 60)); add('magazine', o, POLY, wear=0.9)
    for s in (-1, 1):
        for y, z, a in holes[:5]: c = lathe([(-6, 4.3), (6, 4.3)], 18); turn(c, 'X', math.degrees(a)); move(c, Matrix.Translation((s * 5.2, y, z))); add('magazine', c, BRASS, dens=0.7)
        for k in range(7):
            i = 13 + k * 3; y, z, a = path[i]; c = bevel(prism(slant(6.5, 0, 25, 3.4, 0, 1.2, 3), 'x', *sorted((s * 10.2, s * 12.15))), 0.55, 2, 40); turn(c, 'X', math.degrees(a) + 14); move(c, Matrix.Translation((0, y, z))); add('magazine', c, POLY, wear=1.1)
    for k in range(9):
        i = 13 + k * 2; y, z, a = path[i]
        for v in (31, -31): c = bevel(box((0, 0, 0), (17, 2.4, 4.6)), 0.8, 1, 40); turn(c, 'X', math.degrees(a)); move(c, Matrix.Translation((0, y + v * math.cos(a), z + v * math.sin(a)))); add('magazine', c, POLY, wear=1.1)
    # base plate
    y, z, a = path[34]; b = bevel(prism(rnd([(-34.5, 5), (-35.5, -4), (-31, -9), (32, -9), (38, -3), (36, 5)], [2, 2, 3, 3, 4, 2], 4), 'x', -14.6, 14.6), 1.6, 3, 40); cut(b, *[prism(slant(-16 + i * 8, -1.5, 3, 7, 3, 1, 2), 'x', *r) for i in range(5) for r in ((13.6, 30), (-30, -13.6))]); turn(b, 'X', math.degrees(a)); move(b, Matrix.Translation((0, y, z))); add('magazine', b, SANDPOLY, wear=1.3)
    # feed lips, follower, two rounds
    for s in (-1, 1): add('magazine', bevel(prism(rnd([(s * 11.6, 40), (s * 11.6, 48), (s * 7.6, 51.6), (s * 6.4, 50.4), (s * 9, 47), (s * 9, 40)], 0.6, 2), 'y', 98, 140), 0.4, 1), BARE, dens=0.8)
    add('magazine', bevel(box((0, 121, 42), (15, 50, 3)), 0.8, 2), ACCENT, dens=0.5)
    for x, z in ((-1.6, 50.2), (2.6, 44.6)): cartridge('magazine', x, 95, z)
    m = 126; 
def cartridge(g, x, y, z, k=1.0):
    add(g, lathe([(0, 0.05), (0, 3.9), (0.4, 4.7), (1.4, 4.75), (1.7, 4.1), (2.8, 4.1), (3.4, 4.75), (33, 4.6), (36.5, 3.3), (42, 3.2), (42, 2.6)], 28, (x, y, z)), BRASS, dens=0.8, wear=0.5)
    add(g, lathe([(41, 2.85), (44, 2.85), (49, 2.35), (53, 1.4), (55, 0.6), (55.4, 0.05)], 24, (x, y, z)), COPPER, dens=0.8, wear=0.4)

def bolt():
    b = lathe([(-2, 7), (-1, 12.6), (124, 12.6), (125, 11.8), (125, 9.5), (130, 9.5), (130, 0.05)], 48, (0, 0, BORE)); cut(b, prism(rnd([(70, 70), (118, 70), (112, 82), (76, 82)], 2), 'x', 11.6, 30), prism(rect(22, 75, 60, 9, 4), 'x', 11.2, 30), *[prism(rect(88 + i * 9, 86.6, 3.2, 3.4, 0.5, 2), 'x', 2, 30) for i in range(4)]); add('bolt', b, BARE, wear=0.8)
    lug = lathe([(130, 8.6), (137, 8.6), (138, 7.8), (138, 4.6), (136, 4.4), (136, 0.05)], 48, (0, 0, BORE), wob=lambda i, y: -1.9 * (i % 6 < 2) if y < 137.8 else 0); add('bolt', lug, BARE, wear=1)
    # charging handle on the left: arm, knurled knob with cap screw
    add('bolt', bevel(prism(rnd([(103, 83.0), (125, 83.0), (125, 88.2), (108, 88.2), (103, 86)], [1, 2, 2, 3, 1]), 'x', -24, -8), 0.7, 2, 35), STEEL, wear=1.4, dens=1.2)
    kn = lathe([(0, 4.6), (1, 5.4), (2.2, 5.4), (2.8, 4.7), (3.4, 5.9), (15.4, 5.9), (16.8, 4.9), (16.8, 3.2)], 48, axis='z', wob=lambda i, a: -0.5 * (i % 3 == 0) if 3.2 < a < 15.6 else 0); orient(kn, (-22.6, 117.5, 85.6), (-1, 0.12, 0.06)); add('bolt', kn, STEEL, wear=1.5, dens=1.25, smooth=30); screw('bolt', (-39.2, 119.5, 86.6), (-1, 0.12, 0.06), 3.3, 0.6, 'torx', dens=1.25)

def trigger():
    o = prism(rnd([(40.5, 40), (50, 40), (49.4, 33), (47.6, 26), (48.8, 19), (52, 13.6), (50, 11.6), (45.6, 14.6), (43, 21), (43, 29)], [0, 0, 4, 8, 6, 1.4, 1.4, 4, 8, 6], 5), 'x', -3.6, 3.6); bevel(o, 1.1, 3, 45); add('trigger', o, STEEL, wear=1.4)
    add('trigger', bevel(prism(rnd([(50.0, 31), (48.6, 25), (49.8, 19), (48.8, 18.6), (47.6, 25), (48.9, 31)], 0.3, 2), 'x', -1.5, 1.5), 0.3, 1), ACCENT, wear=0.8)

def optic():
    """Own reflex sight "SICHTEL R1": short octagonal hood on a slanted riser."""
    y0, y1 = 48, 104
    add('sight', bevel(prism(rnd(mirror([(11.2, 101.4), (14.6, 104.6), (14.6, 108), (12.6, 113.6)]), 0.8, 2), 'y', y0, y1), 0.9, 2, 35), OPTIC, wear=1.2, dens=1.2)
    r = bevel(prism(rnd([(y0 + 1, 112.6), (y1 - 1, 112.6), (y1 - 5, 131), (y0 + 9, 131)], 1, 2), 'x', -10.6, 10.6), 1.2, 2, 35)
    for s in (-1, 1): cut(r, prism(slant(y0 + 31, 120, 26, 8, -4, 2.4), 'x', *sorted((s * 9.2, s * 30))))
    add('sight', r, OPTIC, wear=1, dens=1.1)
    O = [(13.5, 128), (21, 134.5), (21, 155), (14.5, 162.5)]; I = [(12, 131.0), (17.6, 136), (17.6, 153.8), (12.6, 159.4)]
    h = bevel(prism(rnd(mirror(O), 2, 3), 'y', y0 + 5, y1 - 4), 1.1, 3, 30); cut(h, prism(rnd(mirror(I), 1.6, 3), 'y', 0, 200)); cut(h, prism([(y1 - 14, 170), (y1 + 4, 170), (y1 + 4, 138)], 'x', -40, 40), prism([(y0 - 4, 126), (y0 + 10, 126), (y0 - 4, 158)], 'x', -40, 40))
    for s in (-1, 1): cut(h, *[prism(slant(y0 + 22 + i * 6.2, 145, 2.6, 13, -5, 1, 3), 'x', *sorted((s * 20.1, s * 40))) for i in range(4)])
    cut(h, prism(rect(0, y0 + 27, 17, 15, 2.5, 4), 'z', 161.4, 190)); add('sight', h, OPTIC, wear=1.1, dens=1.25)
    for y in (y0 + 13, y1 - 19): f = cut(prism(rnd(mirror(scale_in2(I, -0.4)), 1.6, 3), 'y', y, y + 2.2), prism(rnd(mirror(scale_in2(I, 1.3)), 1.4, 3), 'y', 0, 200)); add('sight', f, DARK, wear=0.3, dens=1.0)
    # brightness dial (right), battery cap (left), cover screws, clamp bar with lever (left) and nut (right)
    dial = lathe([(-1, 8.6), (1.2, 8.6), (1.8, 8.0), (1.8, 7.4), (2.4, 7.9), (9.6, 7.9), (10.6, 7.0), (10.6, 5.6), (10.0, 5.4), (10.0, 0.05)], 54, axis='z', wob=lambda i, a: -0.55 * (i % 3 == 0) if 2.3 < a < 9.8 else 0); add('sight', orient(dial, (10.2, y0 + 27, 121.5), (1, 0, 0)), OPTIC, wear=1.4, dens=1.2, smooth=30)
    cap = lathe([(-1, 8.4), (3.4, 8.4), (4.2, 7.6), (4.2, 6.4), (3.6, 6.2), (3.6, 0.05)], 48, axis='z', wob=lambda i, a: -0.4 * (i % 4 == 0) if 0 < a < 3.5 else 0); cut(cap, box((0, 0, 4.6), (11, 1.7, 2.2))); add('sight', orient(cap, (-10.2, y0 + 30, 121.5), (-1, 0, 0)), OPTIC, wear=1.4, dens=1.25, smooth=30)
    for x in (-10.5, 10.5): screw('sight', (x, y1 - 23, 162.4), (0, 0, 1), 1.7, 0.5, 'torx', dens=1.3)
    for s in (-1, 1): screw('sight', (s * 10.4, y1 - 14, 117), (s, 0, 0), 2.0, 0.6, 'torx', dens=1.2)
    for y in (y0 + 10, y1 - 11): screw('sight', (14.4, y, 106.4), (1, 0, 0), 4.2, 2.6, 'hex')
    lv = bevel(prism(rnd([(y0 + 4, 103), (y0 + 14, 102.4), (y0 + 45, 104), (y0 + 50, 106.4), (y0 + 45, 109.2), (y0 + 14, 111), (y0 + 4, 110)], [3, 3, 2, 2, 2, 3, 3]), 'x', -18.2, -14.8), 0.9, 2, 40); cut(lv, *[prism(rect(y0 + 34 + i * 3.4, 106.4, 1.3, 8, 0.4, 2), 'x', -30, -17.4) for i in range(4)]); add('sight', lv, STEEL, wear=1.5, dens=1.2); screw('sight', (-18, y0 + 9, 106.6), (-1, 0, 0), 3.0, 0.9, 'torx')
    return I, y0, y1
def scale_in2(half, d): c = Vector((0, EYE)); return [tuple(Vector(p) - (Vector(p) - c).normalized() * d) for p in half]

def attachments():
    A = (0, 0, BORE)
    o = lathe([(546, 9.8), (547.2, 13), (557, 13), (558, 12.2), (560, 12.2), (561, 14.2), (606, 14.2), (610, 13), (612, 11), (612, 6), (604, 5), (604, 0.05)], 48, A)
    for i in range(3): cut(o, prism(slant(570 + i * 12.5, BORE + 1, 6.4, 13, 4, 2, 4), 'x', -40, 40))
    cut(o, *[prism(rect(s * 5.4, 570 + i * 12.5, 4.4, 6, 2, 4), 'z', BORE + 6, 120) for i in range(3) for s in (-1, 1)]); add('att_kompensator', o, STEEL, wear=1.4)
    pr = [(541, 12), (543, 16.5), (552, 16.5), (553, 15.4), (556, 15.4), (557.5, 19.2)]
    for i in range(3): y = 572 + i * 46; pr += [(y, 19.2), (y + 1, 18.3), (y + 5, 18.3), (y + 6, 19.2)]
    pr += [(736, 19.2), (739, 18.2), (742, 15), (742, 7), (738, 5), (738, 0.05)]; o = lathe(pr, 54, A)
    cut(o, *[turn(prism(rect(562.5 if k % 2 else 562.5, BORE, 5, 7, 2.2, 4), 'x', 17.2, 40), 'Y', 45 * k, A) for k in range(8)]); add('att_schalldaempfer', o, GRAPHITE, wear=1.2)
    add('att_schalldaempfer', bevel(cut(lathe([(600, 20.6), (601, 21.4), (708, 21.4), (709, 20.6)], 12, A), lathe([(500, 19.1), (800, 19.1)], 40, A)), 0.5, 1), SAND, wear=1)
    o = lathe([(502, 10), (503, 12.6), (538, 12.6), (541, 11.4), (545, 11.4), (546, 9.4)], 48, A, wob=lambda i, y: -1.5 * (i % 8 < 4) if 504 < y < 537 else 0); add('att_langlauf', o, STEEL, wear=1.2)
    cut_o = bevel(cut(prism(rnd(mirror(scale_in(HG, -1.6)), 2, 3), 'y', 455, 476.5), prism(mirror(scale_in(HG, 2.7)), 'y', 0, 900)), 0.8, 2, 40); add('att_langlauf', cut_o, GRAPHITE, wear=1.3)
    add('att_langlauf', bevel(cut(prism(rnd(mirror([(9, 62), (16, 66), (16, 84), (9, 88)]), 2.5, 3), 'y', 474, 524), lathe([(400, 13), (600, 13)], 40, A), *[prism(slant(484 + i * 10.5, 75, 5.6, 9, 4, 2, 4), 'x', -40, 40) for i in range(4)]), 0.6, 2, 40), GRAPHITE, wear=1.2)
    rings = []; N = 36
    for z, cy, d, w in [(41, 318, 19, 13), (36, 318, 18.6, 13.4), (30, 317, 15.5, 12.6), (18, 315, 14.6, 12.4), (0, 311, 15, 13), (-18, 307, 15.4, 13.4), (-32, 304, 16.6, 14.2), (-39, 302.5, 17, 14.6), (-41, 302.2, 16, 13.8), (-41.8, 302, 13, 11)]: rings.append([(w * math.copysign(abs(math.cos(t)) ** 0.8, math.cos(t)), cy + d * math.copysign(abs(math.sin(t)) ** 0.8, math.sin(t)), z) for t in [2 * math.pi * i / N for i in range(N)]])
    add('att_vordergriff', loft(rings), SANDPOLY, wear=1, smooth=50); add('att_vordergriff', bevel(prism(rect(0, 318, 24, 52, 4, 4), 'z', 36.5, 42.5), 1, 2, 40), GRAPHITE, wear=1.2)
    for y in (298, 338): screw('att_vordergriff', (0, y, 36.7), (0, 0, -1), 3, 0.8, 'hex')
    # pull loop under the magazine base plate, child of the magazine
    y, z = 156, -131; b = bevel(prism(rect(0, 0, 80, 14, 5, 5), 'x', -16.4, 16.4), 2.2, 3, 40); turn(b, 'X', 17); move(b, Matrix.Translation((0, y - 1, z + 6))); add('att_schnellmagazin', b, RUBBER, wear=1)
    l = bevel(prism(strip(rnd([(-15, 3), (-11, -20), (11, -20), (15, 3)], [0, 8, 8, 0], 6), 3.4), 'y', -8, 8), 1.0, 2, 40); l2 = l; turn(l2, 'X', 17); move(l2, Matrix.Translation((0, y + 3, z - 0))); add('att_schnellmagazin', l2, RUBBER, wear=1)

def build():
    upper(); rail(-36, 167); rail(169.5, 471); lower(); grip(); handguard(); light(); extras(); barrel(); stock(); iron_sights(); magazine(); bolt(); trigger(); lens = optic(); attachments(); return lens
