"""Barrel, heat shield, magazine tube, clamp with front sight and side rail, pump, muzzle."""
from kit import *
from shapes import *
from dims import *
PH = dict(mat='phosphate'); A = (0, 0, B)
def cut_ring(o, y):
    """A ring of edges at y, so that split() can part the tube there."""
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0)); bm.to_mesh(o.data); bm.free(); return o
def barrel(m):
    N = 'std_barrel'; o = lathe([(197, 9.6), (197, 13.2), (212.3, 13.2), (212.3, 14.9), (213, 15.4), (219.6, 15.4), (220.4, 14.6), (220.4, 13.4), (252, 13.2), (300, 12.0), (350, 11.2), (430, 11.0), (570, 11.0), (654, 11.0), (655.5, 12.5), (667.2, 12.5), (668, 11.8), (668, 9.6)], 72, A, closed=True, r=[0, 0, 0, .2, .3, .3, .3, .4, 0, 0, 0, 0, 0, .5, .5, .4, .2, 0], rn=1)
    o = cut_ring(cut_ring(o, 480), 238); o, mid = split(o, lambda c, n: 238 < c.y < 480); m.add(N, o, wear=1.4, brush='ry', dens=1.05, label='barrel', **BLUE); m.add(N, mid, wear=1.0, brush='ry', dens=.5, label='barrel_covered', mat='blued', color=(.022, .024, .029), rough=.10)          # stays under the shield, also when `lang` stretches it; the node is baked alone, so its shade is painted
    th, end = split(thread(666.6, 683.4, 11.4, 1.6, n=30, at=A), lambda c, n: abs(n.y) > .95 and math.hypot(c.x, c.z - B) < 8); bpy_del(end); m.add(N, th, 'steel', wear=0.9, dens=1.1, tp=False, label='thread'); m.add(N, join([lathe([(329, 9.18), (329, 9.4), (640.5, 9.4), (640.5, 9.23), (674, 9.23), (674, 9.18)], 64, A, closed=True), cyl(328, 330, 9.4, 'y', A, 48)]), 'rubber', color=(.003, .003, .0032), rough=.1, wear=0, dirt=0, dens=.3, tp=False, keep=True, label='bore')
    m.add(N, lathe([(640, 9.25), (685.0, 9.25), (686.2, 10.2), (686.2, 10.3), (685.4, 10.9), (682.6, 10.9), (682.6, 9.8), (640, 9.8)], 64, A, closed=True, r=[0, .4, 0, 0, .3, 0, 0, 0], rn=2), 'steel', brush='ry', wear=1, dens=.8, label='crown')
def muzzle(m):
    """Stand-off device: toothed front, slanted gas ports, knurled ring for the hand."""
    N = 'std_muzzle'; a, b = SHOULDER + 0.3, MUZZLE; o = lathe([(a, 11.5), (a, 14.2), (a + .8, 15.0), (a + 3.2, 15.0), (a + 3.8, 14.2), (a + 14.2, 14.2), (a + 14.8, 15.0), (b - 1.2, 15.0), (b, 14.0), (b, 11.6), (b - 1.0, 10.6), (a + 19, 10.6), (a + 19, 11.5)], 72, A, closed=True, r=[0, .3, .3, .3, .3, .3, .3, .5, .4, .4, .4, 0, 0], rn=2)
    teeth = join([turn(prism([(x, y) for y, x in rnd([(b - 6.4, 3.25), (b - 6.4, -3.25), (b + 3, -3.25), (b + 3, 3.25)], [2.4, 2.4, 0, 0], 4)], 'z', B + 6, B + 24), 'Y', 45 * i, A) for i in range(8)])
    ports = join([turn(turn(prism(rect(0, a + 25.4, 5.0, 11.5, 2.45, 4), 'z', B + 6, B + 24), 'Z', 22, (0, a + 25.4, 0)), 'Y', 60 * i + 30, A) for i in range(6)])
    o = bevel(cut(o, teeth, ports), 0.4, 2, 40, only=lambda e: all(math.hypot(v.co.x, v.co.z - B) > 13 for v in e.verts)); o, i = split(o, inward(0, B, 12)); m.add(N, i, 'steel_dark', dens=.4, wear=.6, dirt=1.6, tp=False, label='breacher_inside'); m.add(N, o, 'steel_dark', wear=1.55, brush='ry', dens=1.15, label='breacher')
    m.add(N, orient(knurl((0, 0, 0), (0, 0, 1), 15.3, 9.2, 2.0, .6, .6, 'diamond', bore=12.5), (0, a + 4.4, B), (0, 1, 0)), 'steel_dark', wear=1.5, dens=1.0, label='breacher_knurl')
def shield(m):
    # the outline's points are chosen so that no facet edge runs along the edge of a slot
    y0, y1 = SHIELD; a0, a1 = -17, 197; A_ = [a0, a0 + 9] + [18 + 36 * k + q for k in range(5) for q in ((-18, -14.3, -10.3, -5.2, 0, 5.2, 10.3, 14.3) if k else (-14.3, -10.3, -5.2, 0, 5.2, 10.3, 14.3))] + [180, a1 - 9, a1]; path = [(14.9 * math.cos(math.radians(q)), B + 14.9 * math.sin(math.radians(q))) for q in A_]; o = prism(band(path, 1.2), 'y', y0, y1); P = 31.6; C = []
    for r, ang in enumerate((-72, -36, 0, 36, 72)):
        for k in range(10):
            y = y0 + 23 + k * P + (P / 2 if r % 2 else 0)
            if y + 11 < y1 - 21: C.append(turn(prism(rect(0, y, 6.6, 20, 3.29, 5), 'z', B + 9, B + 22), 'Y', ang, A))
    o = cut(o, join(C)); o = bevel(o, 0.3, 2, 40, only=lambda e: all(math.hypot(v.co.x, v.co.z - B) > 15.3 for v in e.verts)); o, i = split(o, inward(0, B, 14.6)); m.add('body', i, dens=0.35, wear=.6, tp=False, label='shield_inside', **PH); m.add('body', o, wear=.9, dens=1.1, label='shield', **PH)
    # rolled lower edges, bead at the back, strap with its cross bolt in front
    for s in (0, 1): q = math.radians(a0 if s else a1); m.add('body', rod([(14.9 * math.cos(q), y, B + 14.9 * math.sin(q) - .2) for y in (y0 + .3, y1 - .3)], 1.15, 14), wear=1.0, dens=1.0, label='hem', **PH)
    ang = lambda r, w, u, v, n=44: band([(r * math.cos(math.radians(u + (v - u) * i / n)), B + r * math.sin(math.radians(u + (v - u) * i / n))) for i in range(n + 1)], w)
    m.add('body', bevel(prism(ang(15.8, 1.6, a0 + 4, a1 - 4), 'y', y0 + 1.6, y0 + 7.6), .45, 2, 40), wear=.95, dens=1.1, label='shield_bead', **PH)
    y = y1 - 11; st = prism(ang(16.0, 1.5, -46, 226, 56), 'y', y - 5.5, y + 5.5); m.add('body', bevel(st, .45, 2, 40), 'steel_dark', wear=1.5, dens=1.1, label='strap')
    for s in (-1, 1): m.add('body', screw((s * 13.0, y, B - 10.3), (s * .85, 0, -.5), 3.0, 1.8, 'hex' if s < 0 else 'none', 'cap'), 'steel', wear=1.2, dens=1.2, tp=False, label='strapscrew')
    m.add('body', cyl(-9, 9, 1.6, 'x', (0, y, B - 12.6), 16), 'steel', tp=False, dens=.6)
def tube_(m):
    m.add('body', lathe([(196, 0), (196, 12.9), (630, 12.9), (630, 0)], 72, (0, 0, T)), wear=1.0, brush='y', dens=0.7, label='tube', **BLUE)
    m.add('body', lathe([(211.9, 12.6), (211.9, 14.6), (215.6, 14.6), (216.4, 13.8), (216.4, 12.6)], 52, (0, 0, T), closed=True, r=.3, rn=1), 'steel_dark', brush='ry', tp=False, label='tube_collar')
    cap(m, 'std_magazine', JOINT + .5)
def cap(m, N, y, at=(0, 0), n=(9.4, 16.6), tag=''):
    """Knurled cap that closes the tube: ring grip, turned dome, coin slot. at = (x, z) of the axis."""
    x, z = at if tag else (0, T); m.add(N, orient(knurl((0, 0, 0), (0, 0, 1), 15.0, n[0], 2.05, .62, .8, 'diamond'), (x, y, z), (0, 1, 0)), 'steel_dark', wear=1.3, dens=1.0, label='cap_knurl' + tag)
    e = y + n[1]; m.add(N, lathe([(y + n[0] - 1.4, 0), (y + n[0] - 1.4, 14.2), (e - 5, 14.2), (e - 2, 12.8), (e - .2, 9.6), (e, 7.4), (e - 1.6, 6.6), (e - 1.6, 0)], 56, (x, 0, z), r=[0, 0, .6, 2, 1.4, .5, .4, 0], rn=2), 'steel_dark', brush='ry', wear=1.3, label='cap' + tag); m.add(N, screw((x, e - 1.6, z), (0, 1, 0), 5.4, 1.3, 'slot', 'button'), 'steel', wear=1.1, tp=False, label='cap_screw' + tag)
def big_tube(m):
    """parts/gross: coupling, extension with two inspection slots on each side and a red hull behind them, cap. Ends at y 666, in front of it suppressors need the room."""
    m.file('parts/gross'); N = m.node('housing'); m.add(N, orient(knurl((0, 0, 0), (0, 0, 1), 15.6, 9.0, 2.6, .7, .8, 'straight', bore=9), (0, .5, 0), (0, 1, 0)), 'steel_dark', wear=1.3, dens=1.0, label='coupling')
    m.add(N, lathe([(9.0, 10), (9.0, 14.9), (9.6, 15.3), (11.6, 15.3), (12.2, 14.6), (12.2, 10)], 56, (0, 0, 0), closed=True, r=.25, rn=1), 'steel_dark', brush='ry', wear=1.2, label='coupling_ring')
    o = lathe([(6, 11.7), (6, 13.4), (32, 13.4), (32, 11.7)], 72, (0, 0, 0), closed=True); o = cut(o, join([prism(rect(19.9, z, 11.0, 5.0, 2.45, 5), 'x', s * 6, s * 20) for s in (-1, 1) for z in (0,)])); o = bevel(o, .35, 2, 40, only=lambda e: all(math.hypot(v.co.x, v.co.z) > 13 for v in e.verts)); o, i = split(o, inward(0, 0, 12.2)); m.add(N, i, 'steel_dark', dens=.4, tp=False, label='extension_inside'); m.add(N, o, wear=1.0, brush='y', dens=1.0, label='extension', **BLUE)
    m.add(N, cyl(8, 31, 10.4, 'y', (0, 0, 0), 48), 'polymer', color=(.215, .010, .007), rough=-.26, wear=.4, dens=.8, tp=False, label='round_inside'); cap(m, N, 27.4, (0, 0), tag='_big')
    m.file('brecher12')
def yoke(m):
    y0, y1 = YOKE; r = lambda R, z: cyl(y0, y1, R, 'y', (0, 0, z), 64); o = union(r(15.4, B), r(17.0, T), prism(rect(0, 60, 25, 22, 0), 'y', y0, y1)); o = cut(o, r_long(11.05, B, y0, y1), r_long(12.95, T, y0, y1), prism(rect(0, 60.3, 40, 1.4, 0), 'y', y0 - 5, y1 + 5))
    o = union(o, prism(rnd([(-8.6, B + 13), (8.6, B + 13), (8.6, 92.4), (6.8, 94.4), (-6.8, 94.4), (-8.6, 92.4)], [0, 0, 1, 1, 1, 1]), 'y', y0 + 4, y1 - 4)); o = cut(o, join([prism(rect((y0 + y1) / 2, 60, 24, 11, 5.4, 6), 'x', -30, -11.6)]), join([prism(rect((y0 + y1) / 2, 60, 24, 14, 1), 'x', 11.6, 30)])); o = bevel(o, 0.6, 2, 40); o, i = split(o, lambda c, n: inward(0, B, 11.4)(c, n) or inward(0, T, 13.2)(c, n)); m.add('body', i, dens=.2, tp=False, label='yoke_inside', **PH); p = m.add('body', o, wear=1.45, dens=1.1, label='yoke', **PH)
    for y in (y0 + 10.5, y1 - 10.5): m.add('body', screw((-11.8, y, 60.3), (-1, 0, 0), 3.9, 3.2, 'hex'), 'steel_dark', wear=1.4, dens=1.2, twin='yokebolt')
    # side rail on the right
    s = move(turn(rail(578, 630, 28.5, 5.2, foot=15.6), 'Y', 90), (0, 0, 59)); m.add('body', s, 'anodised', wear=.9, dens=1.0, label='siderail'); m.add('body', bevel(prism(rect(604, 59, 30, 13.6, 1.5), 'x', 11, 21), .5, 2), wear=1.2, dens=.7, label='siderail_foot', **PH)
    for y in slots_y(578, 630)[::4]: m.add('body', screw((25.5, y, 59), (1, 0, 0), 2.5, 1.2, 'torx', 'flat'), 'steel', twin='sidescrew', tp=False, dens=1.2)
    # sling loop on the left of the tube ring
    m.add('body', orient(lathe([(-.8, 0), (-.8, 4.4), (2.2, 4.4), (2.8, 3.8), (2.8, 0)], 32, axis='z', r=.3), (-16.4, 604, 40), (-1, 0, -.18)), 'steel_dark', brush=None, wear=1.3, tp=False, label='loop_base')
    L = [(-21.4, 604 + 13 * u, 39 - 17 * v) for u, v in rnd([(-1, 0), (1, 0), (1, 1), (-1, 1)], .22, 6)]; m.add('body', rod(L, 1.5, 10, closed=True), 'steel_dark', wear=1.5, dens=1.0, label='sling_loop'); m.add('body', bevel(prism(rect(604, 39, 9, 6.6, 2.6), 'x', -23.6, -18.6), .5, 2), 'steel_dark', wear=1.3, tp=False, label='loop_eye')
    # front sight: ramp, blade with a brass bead, two guards
    c = (y0 + y1) / 2; N = 'sight'; base = prism(rnd([(c - 13, 93.4), (c - 13, 97.6), (c - 11, 99.2), (c + 11, 99.2), (c + 13, 97.6), (c + 13, 93.4)], .8), 'x', -7.6, 7.6); m.add(N, bevel(base, .5, 2), 'nitride', wear=1.3, dens=1.4, label='front_base')
    w = [prism(rnd([(c - 11.5, 97), (c - 8, 108), (c - 3.6, SIGHT + 4.2), (c + 3, SIGHT + 4.2), (c + 7, 108), (c + 10.5, 97)], [0, 6, 2.5, 2.5, 6, 0]), 'x', s * 5.0, s * 7.1) for s in (-1, 1)]; w = join([bend(bevel(q, .5, 2, 40), lambda x, y, z: (x + math.copysign(max(0, z - 100) ** 1.5 * .035, x), y, z)) for q in w]); m.add(N, w, 'nitride', wear=1.45, dens=1.4, label='front_guards')
    bl = prism(rnd([(c - 7.6, 97), (c - 6.2, 104), (c - 4.4, SIGHT), (c + 1, SIGHT), (c + 8.6, 97)], [0, 4, .8, 1.2, 0]), 'x', -1.35, 1.35); m.add(N, bevel(bl, .25, 2), 'steel_dark', wear=1.1, dens=1.8, label='blade'); m.add(N, lathe([(c - 6.4, 0), (c - 6.1, .7), (c - 5.4, 1.15), (c - 3, 1.15), (c - 3, 0)], 24, (0, 0, SIGHT - 1.5), r=.1), 'brass', wear=.8, dens=1.8, tp=False, label='bead')
    m.add(N, screw((-7.6, c, 95.9), (-1, 0, 0), 1.5, .5, 'slot', 'button'), 'steel', dens=1.3, tp=False)
def r_long(R, z, a, b): return cyl(a - 6, b + 6, R, 'y', (0, 0, z), 64)
def pump(m):
    """Walnut fore-end with ring grooves, steel sleeve and nut inside, two bars that run into the receiver."""
    N = 'pump'; a, b = 313.0, 488.0; rows = []; cz = 43.2
    def sec(y): e = min(1, (y - a) / 16) if y < 400 else min(1, (b - y) / 26); e = max(0, e); return 41 + 7.2 * e ** .5, 39.6 + 6.4 * e ** .5
    ys = [(a, 0), (a + .8, 0), (a + 3, 0), (a + 7, 0), (a + 12, 0)]; g0 = 334; k = 10
    for i in range(k): c = g0 + i * 13.8; ys += [(c - 3.2, 0), (c - 2.4, .35), (c - 1.0, 2.1), (c + 1.0, 2.1), (c + 2.4, .35), (c + 3.2, 0)]
    ys += [(b - 18, 0), (b - 11, 0), (b - 6, 0), (b - 2.4, 0), (b - .7, 0), (b, 0)]; R = []
    for y, d in ys: w, h = sec(y); q = 1.0 if y in (a, b) else .35 if y in (a + .8, b - .7) else 0; R.append([(x, y, z) for x, z in superellipse(0, cz, w - 2 * d - 2 * q, h - 2 * d - 2 * q, 2.45, 52)])
    o = loft(R); o = cut(o, cyl(a - 10, b + 10, 16.9, 'y', A, 72)); e = lambda e: all(math.hypot(v.co.x, v.co.z - B) < 17.2 for v in e.verts) and any(abs(f.normal.x * f.calc_center_median().x + f.normal.z * (f.calc_center_median().z - B)) < 15 for f in e.link_faces); bevel(o, .7, 2, 30, only=e, warn=False)
    o = cut(o, cyl(a - 10, b + 10, 14.6, 'y', (0, 0, T), 56), prism(rect(0, 402, 17.4, 101.4, 4), 'z', 10, 24.6)); o, i = split(o, inward(0, T, 14.8)); bpy_del(i); p = m.add(N, o, wear=1.35, dens=1.05, label='foreend', **WOOD)
    m.add(N, lathe([(306, 13.1), (306, 15.1), (488.1, 15.1), (488.1, 13.1)], 56, (0, 0, T), closed=True), 'steel_dark', brush='ry', dens=.2, label='sleeve')
    nut_ = cut(lathe([(488.4, 13.1), (488.4, 17.2), (489.2, 18.0), (497.6, 18.0), (499.4, 16.4), (499.4, 13.1)], 52, (0, 0, T), closed=True, r=.4), join([turn(box((0, 497, T + 18), (4.6, 9, 4)), 'Y', 60 * i + 30, (0, 0, T)) for i in range(6)]), cyl(480, 505, 16.8, 'y', A, 64)); m.add(N, bevel(nut_, .4, 2, 40), 'steel_dark', brush='ry', wear=1.5, dens=1.0, label='pump_nut')
    pl = cut(prism(superellipse(0, 42.6, 41, 38.6, 2.4, 64), 'y', 306.4, 312.8), cyl(300, 320, 13.2, 'y', (0, 0, T), 56), cyl(300, 320, 16.9, 'y', A, 64)); m.add(N, bevel(pl, .5, 2, 40), 'steel_dark', wear=1.5, dens=1.0, label='pump_plate')
    for s in (-1, 1): m.add(N, bevel(prism(rnd([(150, 50.0), (309, 50.0), (309, 58.6), (190, 58.6), (178, 56), (150, 56)], [1, 0, 0, 3, 3, 1]), 'x', s * 11.5, s * 13.6), .4, 2), 'steel', wear=1.2, brush='y', dens=.9, label='action_bar')
    u = cut(prism(rect(0, 402, 16.8, 100.8, 3.8), 'z', 19.4, 25), slotcut()); m.add(N, bevel(u, .45, 2, 40), 'steel_dark', wear=1.4, dens=.8, label='under_plate')
    for y in (358, 446): m.add(N, screw((0, y, 19.9), (0, 0, -1), 3.4, .6, 'torx', 'flat'), 'steel', twin='underscrew', tp=False, wear=1.2)
def slotcut(): return join([prism(rect(0, 402 + s * 21, 7, 27, 3.49, 6), 'z', 10, 23.4) for s in (-1, 1)])
