"""Barrel group: slab-sided shroud with ventilated rib and full lug, front sight, tensioning nut at the muzzle. Everything here belongs to std_barrel, std_muzzle."""
from dims import *
def section(d=0.0):
    half = [(0, TOP), (5.3, TOP), (5.3, 91.8), (3.3, 91.2), (3.3, 87.6), (7.4, 85.0), (9.0, 81.8), (9.0, 71.4), (7.9, 69.9), (7.9, 55.4), (5.4, 52.2), (0, 52.2)]
    r = [0, 0.7, 0.6, 0.6, 0.9, 2.2, 3.0, 0.7, 0.7, 3.2, 2.0, 0]; h = rnd(half[:1] + half[1:-1] + half[-1:], r, 5); q = [p for p in h]; return q + [(-x, z) for x, z in reversed(q) if x > 1e-6]
def barrel(m, node='std_barrel', end=SHOULDER, name='HAMMER 44'):
    y0 = FRONT + 0.12; o = prism(section(), 'y', y0, end)
    # vents: leaning windows below the rib
    n = max(2, round((end - 98) / 21)); pitch = (end - 34 - (y0 + 9)) / n; vents = []
    for i in range(n): a = y0 + 10 + pitch * i; vents.append(prism(rnd([(a, 87.2), (a + pitch - 7.5, 87.2), (a + pitch - 4.6, 91.6), (a + 2.9, 91.6)], 1.1, 5), 'x', -20, 20))
    o = cut(o, join(vents))
    # nose: lug drawn back, rib sloping down to the nut
    o = cut(o, prism(rnd([(end - 22, 40), (end - 22, 51), (end - 5.5, 68.6), (end + 5, 68.6), (end + 5, 40)], [0, 3, 3, 0, 0]), 'x', -30, 30), prism([(end - 1.6, TOP + 1), (end + 3, 89.0), (end + 3, TOP + 6), (end - 1.6, TOP + 6)], 'x', -30, 30))
    # channel for the ejector rod, open to the left, with a rounded front end
    ch = rnd([(y0 - 5, A - 4.7), (138, A - 4.7), (138, A + 4.7), (y0 - 5, A + 4.7)], [0, 4.6, 4.6, 0], 7); o = cut(o, prism(ch, 'x', -30, 0)); o = cut(o, cyl(y0 - 5, 133.4, 4.7, 'y', (0, 0, A), 48))
    # relief flutes in the lug on both sides in front of the rod
    if end > 180: o = cut(o, join([prism(rnd([(146, 58.2), (end - 21, 58.2), (end - 13.5, 66.0), (146, 66.0)], [2.6, 2.6, 2.6, 2.6], 5), 'x', *((7.0, 20) if s > 0 else (-20, -7.0))) for s in (1, -1)]))
    # cross slots under the lug: seat for lamp and laser
    o = cut(o, join([box((0, y, 52.2), (30, 5.2, 4.2)) for y in (111, 121, 131, 141) if y < end - 30]))
    o = tidy(o, 0.42, 2, 30, warn=False); o = cut(o, cyl(y0 - 6, end + 9, 8.2, 'y', (0, 0, B), 64))
    # glare lines along the rib
    o = cut(o, join([prism([(x - 0.42, TOP + 0.3), (x + 0.42, TOP + 0.3), (x, TOP - 0.42)], 'y', y0 + 2.5, end - 32) for x in [(i - 3) * 1.25 for i in range(7)]]))
    b = m.add(node, o, STEEL_, wear=0.8, brush='y', rough=0.05, dens=1.05, label='shroud')
    # lining: forcing cone behind the frame wall, tube, thread and crown in front
    m.add(node, lathe([(CY1 + 0.25, 6.6), (CY1 + 0.25, 7.3), (WIN + 1.5, 7.3), (WIN + 1.5, 8.3), (end - 0.3, 8.3), (end - 0.3, 7.25), (end + 11.0, 7.25), (end + 11.6, 6.6), (end + 11.0, 5.5), (CY1 + 6, 5.45)], 72, (0, 0, B), closed=True, r=[.2, .4, 0, 0, 0, 0, .3, .3, .3, 0]), 'steel_dark', brush='ry', dens=0.7, label='barrel_tube')
    t = thread(end - 0.4, end + 10.2, 8.0, 1.3, at=(0, 0, B)); bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 8], context='FACES'); bm.to_mesh(t.data); bm.free(); m.add(node, t, 'steel_dark', dens=0.8, tp=False, label='muzzle_thread')
    lands = []
    for k in range(6): c = 2 * PI * k / 6; path = [(5.5 * math.cos(c + t_ * 0.22), end + 10.2 - t_ * 8, B + 5.5 * math.sin(c + t_ * 0.22)) for t_ in range(6)]; lands.append(sweep(rect(0, 0, 2.5, 0.5, 0.12, 1), path, up=(math.cos(c), 0, math.sin(c))))
    m.add(node, join(lands), 'steel', dens=0.6, tp=False, label='rifling')
    m.add(node, lathe([(133.2, 0), (133.2, 2.3), (135.2, 2.3), (136.6, 1.3), (136.6, 0)][::1], 28, (0, 0, A)), 'steel_dark', tp=False, label='rod_detent')
    front_sight(m, node, end)
    L = m.mark
    L(marks.text(name, 5.2, 0.105, 0.5), (-9.0, y0 + 46, 76.8), (-1, 0, 0), kind='engrave', depth=0.26, on=b); L(marks.text('.44 MAGNUM', 3.0, 0.1), (9.0, y0 + 30, 77.6), (1, 0, 0), kind='engrave', depth=0.2, on=b); L(marks.text('ARA STAHLWERK   SECHS SCHUSS', 1.5), (9.0, y0 + 30, 73.6), (1, 0, 0), kind='engrave', depth=0.12, on=b); L(marks.crystal(7.6, 0.045), (-9.0, y0 + 88, 76.8), (-1, 0, 0), kind='engrave', depth=0.24, on=b)
def front_sight(m, node, end):
    """Ramp pinned on the rib, blade with a red insert."""
    a, e = end - 31, end - 5; base = prism(rnd([(a, TOP - 0.4), (a, TOP + 0.6), (a + 5, TOP + 1.9), (e - 1, TOP + 1.9), (e, TOP - 0.4)], [0, .3, 1, .8, 0]), 'x', -3.4, 3.4); m.add(node, tidy(base, 0.35, 2), DARK, wear=0.8, dens=1.4, label='sight_base')
    p = [(a + 3.0, TOP + 1.2), (a + 18.2, AIM), (a + 21.4, AIM), (e - 0.8, TOP + 1.2)]; b = prism(rnd(p, [0, .5, .5, 0]), 'x', -1.6, 1.6); lines = []
    for i in range(13): t = (i + 1.2) / 14.4; y, z = p[0][0] + (p[1][0] - p[0][0]) * t, p[0][1] + (p[1][1] - p[0][1]) * t; lines.append(prism([(y - 0.55, z + 0.34), (y + 0.05, z - 0.42), (y + 0.75, z + 0.62)], 'x', -5, 5)) if t < 0.46 else None
    b = cut(tidy(b, 0.22, 2), join([l for l in lines if l])); t0, t1 = 0.52, 0.93; q = lambda t, d: (p[0][0] + (p[1][0] - p[0][0]) * t - d * 0.41, p[0][1] + (p[1][1] - p[0][1]) * t + d * 0.91)
    b = cut(b, prism([q(t0, -1.3), q(t1, -1.3), q(t1, 2), q(t0, 2)], 'x', -1.05, 1.05)); m.add(node, b, DARK, wear=0.6, dens=1.7, label='front_blade')
    m.add(node, bevel(prism([q(t0 + 0.004, -1.6), q(t1 - 0.004, -1.6), q(t1 - 0.004, -0.02), q(t0 + 0.004, -0.02)], 'x', -1.02, 1.02), 0.12, 1), 'paint', color=(.62, .028, .012), wear=0.15, dens=1.7, paint=False, rough=-0.08, label='insert')
    for s in (-1, 1): m.add(node, pin((s * 3.4, a + 9, TOP + 0.75), (s, 0, 0), 0.7, 0.12, False), 'steel', tp=False, dens=1.4); m.add(node, pin((s * 3.4, e - 5, TOP + 0.75), (s, 0, 0), 0.7, 0.12, False), 'steel', tp=False, dens=1.4)
def nut_(m):
    a, b = SHOULDER, MUZZLE; o = lathe([(a, 7.9), (a, 8.6), (a + .7, 9.1), (a + 7.2, 9.1), (b - 1.0, 8.2), (b, 7.4), (b, 6.4), (b - 1.6, 5.9), (b - 2.4, 5.9), (b - 2.4, 7.9)], 96, (0, 0, B), closed=True, r=[0, .2, .4, .8, .6, .4, .3, .1, 0, 0])
    o = cut(o, join([orient(prism(rect(0, 0, 2.6, 7.4, 1.2, 5), 'z', -1.3, 5), (9.1 * math.cos(t), a + 7.6, B + 9.1 * math.sin(t)), (math.cos(t), 0, math.sin(t))) if False else turn(prism(rnd([(-1.3, a + 5.2), (1.3, a + 5.2), (1.3, b + 3), (-1.3, b + 3)], [1.25, 1.25, 0, 0], 5), 'z', 7.75, 14), 'Y', 60 * i + 30) for i, t in enumerate([0] * 6)]).__class__ and _up([turn(prism(rnd([(-1.3, a + 5.2), (1.3, a + 5.2), (1.3, b + 3), (-1.3, b + 3)], [1.25, 1.25, 0, 0], 5), 'z', 7.75, 14), 'Y', 60 * i + 30) for i in range(6)]))
    m.add('std_muzzle', tidy(o, 0.25, 2, 40, warn=False), DARK, brush='ry', wear=1.0, dens=1.2, label='barrel_nut')
def _up(L): return move(join(L), (0, 0, B))
