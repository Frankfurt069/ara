"""Wespe 9: roller-delayed 9 mm submachine gun. Own design on the mechanics of that type: pressed steel receiver, cocking tube above the barrel with its handle on the
left, slim ventilated handguard, polymer trigger group, curved double-row magazine, telescoping stock on two flat rails.
Run: tools/weapons/kit/run.sh tools/weapons/wespe9/wespe9.py [steps]     clean soldiers' copy afterwards: step `glb` does it by itself (see Wespe.run)"""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
from kit.geo import *
from kit import parts as _p
def pin(at, axis, r=2.5, h=0.5, dish=True): return _p.pin(at, axis, r, h, dish, 20)
def screw(at, axis, r=3.0, h=1.8, kind='torx', head='cap'): return _p.screw(at, axis, r, h, kind, head, 24)
Z, TOP, TUBE, SIGHT = 70, 110, 91, 122          # bore, top of the rail, cocking tube, open sights
MAG = (0, 111, 22); R_MAG = 460                 # pivot of the magazine, radius of its curve
STEEL = dict(mat='phosphate'); POLY = dict(mat='polymer', dirt=0.7, color=(.017, .0185, .019))
def ell(cx, cz, rx, rz, n=14): return [(cx + rx * math.sin(PI / 2 * i / n), cz + rz * math.cos(PI / 2 * i / n)) for i in range(n + 1)]     # quarter of an ellipse, top to side
HALF = [(0, 102.4)] + ell(7, 84, 11.4, 18.4) + [(18.4, 62), (17.6, 56.5), (15.2, 53), (0, 53)]; HALF_R = [0] * 16 + [6, 4, 2, 0]
def outline(half, r, n=5): p = mirror(half); return rnd(p, r + r[1:-1][::-1], n)
def tilt(o, deg, at=(0, 0, TUBE)): return turn(o, 'Y', deg, at)
def part(o, pred):
    """Take the faces with pred(centre, normal) out as an object of their own: insides get fewer texels than outsides. Returns (rest, taken)."""
    t = copy(o); t.data.name = 'inside'
    for q, keep in ((o, False), (t, True)):
        bm = bmesh.new(); bm.from_mesh(q.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if bool(pred(f.calc_center_median(), f.normal)) != keep], context='FACES'); bm.to_mesh(q.data); bm.free()
    return o, t
def facing_in(x, z, rmax): return lambda c, n: math.hypot(c.x - x, c.z - z) < rmax and n.x * (c.x - x) + n.z * (c.z - z) < -0.35 * math.hypot(c.x - x, c.z - z)
def build(m):
    m.node('body'); m.node('bolt', (0, 90, Z), 'body'); m.node('trigger', (0, 51, 41), 'body'); m.node('charge', (0, 226, TUBE), 'body'); m.node('safety', (0, 2, 42), 'body')
    m.node('release', (0, 82.5, 45), 'body', moves=True); m.node('magazine', MAG, 'body'); m.node('std_magazine', MAG, 'magazine'); m.node('sight', (0, -44, 103), 'body', moves=False); m.node('std_optic', (0, -44, 112), 'sight', moves=False)
    m.node('std_barrel', (0, 144, Z), 'body', moves=False); m.node('std_muzzle', (0, 306, Z), 'body', moves=False); m.node('std_stock', (0, -118, Z), 'body', moves=False)
    receiver(m); magwell(m); lower(m); endcap(m); tube_(m); handguard(m); sights(m); bolt(m); barrel(m); muzzle(m); stock(m); magazine(m)
    s = m.sock; s('sock_optic', (0, 60.01, TOP), 'body'); s('sock_rear', (0, -10.06, TOP), 'body'); s('sock_front', (0, 120.07, TOP), 'body'); s('sock_canted', (0, 110.06, TOP), 'body'); s('sock_muzzle', (0, 306, Z), 'body'); s('sock_barrel', (0, 144, Z), 'body')
    s('sock_under', (0, 196, 50.5), 'body'); s('sock_side', (27.5, 206, 68), 'body'); s('sock_mag', MAG, 'magazine'); s('sock_stock', (0, -122, Z), 'body'); s('sock_grip', (0, 0, 0), 'body')
    s('muzzle', (0, 350, Z), 'body'); s('ejection', (20, 106, 72), 'body', rot('Y', 60)); s('aim', (0, -125, SIGHT), 'body'); s('butt', (0, -259, 34), 'body'); s('hand_r', (0, 0, 0), 'body', rot('Y', 90)); s('hand_l', (0, 200, 50.5), 'body', rot('Z', -20) @ rot('Y', -150))

# ---------------------------------------------------------------- receiver
def receiver(m):
    o = prism(outline(HALF, HALF_R, 6), 'y', -98, 134)
    # grooves for the stock rails, pressed stiffening beads, a sunk field for the marks
    o = cut(o, join([prism(rect(-22, 68.7, 176, 13.4, 3.2), 'x', s * 14.5, s * 26) for s in (-1, 1)]))
    beads = [prism(rect(y, 87.6, w, 4.6, 2.29), 'x', s * 16.7, s * 26) for s in (-1, 1) for y, w in ((-62, 46), (4, 66))] + [prism(rect(66, 87.6, 34, 4.6, 2.29), 'x', -26, -16.7), prism(rect(104, 89.4, 40, 3.4, 1.69), 'x', 16.4, 26)]
    o = cut(o, join(beads), prism(rnd([(74, 60), (128, 60), (128, 82), (84, 82), (74, 74)], 3.5), 'x', -26, -17.6))
    bevel(o, 0.5, 2, 32)
    # inside, port and magazine opening: their edges are covered by other parts
    o = cut(o, cyl(74, 127, 14.3, 'y', (0, 0, Z + 1), 56), cyl(120, 140, 9.4, 'y', (0, 0, Z), 48), prism(rect(0, 111, 23.6, 36.6, 2), 'z', 40, 70), prism(rnd([(87, 60), (129, 60), (129, 80.5), (126, 83), (90, 83), (87, 80)], 2.4), 'x', 8, 30))
    # spot welds: shallow craters in rows
    pts = [(-90, 57.6), (-78, 57.6), (-66, 57.6)] + [(131, z) for z in (64, 74, 84)]
    o = cut(o, join([orient(lathe([(-0.35, 0), (-0.3, 1.3), (0.1, 2.1), (4, 2.6), (4, 0)], 20, axis='z'), (s * (17.75 if z < 60 else 18.4), y, z), (s, 0, 0)) for s in (-1, 1) for y, z in pts]))
    o, i = part(o, facing_in(0, Z + 1, 14.8)); m.add('body', i, 'phosphate', dens=0.45, wear=0.4, tp=False, label='receiver_inside'); o, i = part(o, lambda c, n: (n.z < -.9 and c.z < 54) or c.y < -95.4 or c.y > 133.8 or (n.z > .97 and abs(c.x) < 7.6 and c.y > -60)); m.add('body', i, 'phosphate', dens=0.25, tp=False, label='receiver_covered'); r = m.add('body', o, wear=1.0, dens=1.2, dirt=0.7, label='receiver', **STEEL); m.rec = r
    m.add('body', rail(-19, 131.4, TOP, 6, foot=15.6, first=-10.06), 'phosphate', wear=1.35, dens=1.25, label='rail')
    for y in (-10.06, 60.01, 120.07): m.add('body', screw((0, y, 107.0), (0, 0, 1), 2.5, 1.2, 'torx', 'flat'), 'steel_dark', dens=1.3, wear=1.2, tp=False, twin='railscrew')
    # weld seams of the rail and of the magazine well
    for s in (-1, 1): m.add('body', weld([(s * 8.0, y, 102.35) for y in linspace(-18.6, 131, 90)], 0.75), 'phosphate', wear=0.7, tp=False, label='railseam')
    # port lip with brass-rubbed case deflector
    p = prism(rnd([(84.6, 57.4), (131.4, 57.4), (131.4, 81.5), (127, 85.4), (89, 85.4), (84.6, 81)], 3.4), 'x', 17.4, 19.3); p = cut(p, prism(rnd([(87, 60), (129, 60), (129, 80.5), (126, 83), (90, 83), (87, 80)], 2.4), 'x', 10, 30)); m.add('body', bevel(p, 0.45, 2), wear=1.5, label='portlip', dens=1.2, **STEEL)
    d = prism(rnd([(17, 71), (18.6, 71), (24, 82.6), (24, 85.6), (17, 85.6)], [0, 0, 3, 1, 0]), 'z', 60.6, 80); m.add('body', bevel(d, 0.8, 3), wear=1.6, label='deflector', **STEEL)
    # trunnion with the barrel seat, seen through the port
    m.add('body', lathe([(127.2, 5.2), (127.2, 13.9), (133, 13.9), (133, 5.2)], 40, (0, 0, Z), closed=True, r=0.3), 'steel', brush='ry', tp=False, label='trunnion')
    for s in (-1, 1):
        for y, z in ((131, 94),): m.add('body', pin((s * 16.4, y, z), (s, 0, .42), 2.6, 0.7), 'steel', brush='rx', twin='pin26', wear=1.2)
    k = dict(on=r); L = (-1, 0, 0); x = -17.6
    m.mark(marks.text('WESPE 9', 3.9, 0.11), (x, 103.5, 75.4), L, kind='engrave', depth=0.2, color=(.40, .39, .35), **k); m.mark(marks.text('KAL. 9x19\nSALZWERK  W9-02617', 2.1), (x, 104.5, 67.4), L, kind='engrave', depth=0.14, **k); m.mark(marks.crystal(6.5), (x, 80.6, 67.6), L, depth=0.16, **k)
    m.mark(marks.code(5.5, seed=29), (18.3, 60, 81.6), (1, 0, 0), kind='laser', **k) if False else None
def weld(path, r):
    """Hand-laid seam: a bead whose thickness ripples."""
    P = [Vector(p) for p in path]; rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = Vector((0, 0, 1)) - t * t.z; u = (u if u.length > .05 else Vector((1, 0, 0))).normalized(); s = t.cross(u); q = r * (1 + 0.16 * math.sin(i * 2.1) + 0.07 * math.sin(i * 5.3)); rings.append([p + s * (q * math.cos(a)) + u * (q * math.sin(a)) for a in [2 * PI * k / 6 for k in range(6)]])
    return loft(rings)
def linspace(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]

def magwell(m):
    o = prism(rnd([(87.4, 56), (135, 56), (137.4, 23), (135.4, 18.4), (90, 16.6), (87.4, 20)], [1, 1, 3, 2.2, 2.2, 3]), 'x', -15.2, 15.2)
    o = cut(o, join([prism(rnd([(94, 50), (129.5, 50), (131.5, 27), (94.5, 25.6)], 3), 'x', s * 14.4, s * 20) for s in (-1, 1)])); bevel(o, 0.55, 2)
    o = cut(o, prism([(x, y) for y, x in rect(111.6, 0, 36.6, 23.4, 2)], 'z', 10, 70), loft([[(x, y, z) for y, x in rect(112.2 + (22 - z) * .1, 0, 36.4 + 2 * q, 23.2 + 2 * q, 2 + q)] for z, q in ((24, 0), (20, 1.0), (15, 3.4))], strip=False))
    m.add('body', o, wear=1.25, label='magwell', **STEEL)
    ribs = join([bevel(prism(slant(112.4, 31.4 + i * 4.6, 27, 1.7, 0, 0.8), 'x', s * 14.2, s * 15.5), 0.35, 2, warn=False) for s in (-1, 1) for i in range(4)]); m.add('body', ribs, wear=1.5, label='wellribs', **STEEL)
    for s in (-1, 1): m.add('body', weld([(s * 15.5, y, 53.4) for y in linspace(88, 134, 46)], 1.0), 'phosphate', wear=0.8, tp=False, label='wellseam')
    # paddle that frees the magazine
    w = [(80.6, 48), (85.4, 48), (85.8, 38), (84.6, 28), (82.2, 19), (79.0, 14.6), (76.6, 16), (78.8, 23), (80.6, 33)]; o = prism(rnd(w, [1.5, 1.5, 6, 6, 5, 1.4, 1.4, 5, 8]), 'x', -6.2, 6.2); bevel(o, 0.7, 3, 40); o = cut(o, join([orient(cyl(-9, 9, 0.75, 'x', n=16), (0, 77.4 + i * 0.72, 17.6 + i * 2.5), (0, 0, 1)) for i in range(4)])); m.add('release', o, 'steel_dark', wear=1.5, label='paddle')
    for s in (-1, 1): m.add('body', bevel(prism(rnd([(76, 54), (88, 54), (88, 40), (84, 38.4), (78, 41)], 1.6), 'x', s * 6.8, s * 9.6), 0.5, 2), wear=1.0, label='paddle_ear', tp=False, **STEEL); m.add('body', pin((s * 9.6, 82.5, 45), (s, 0, 0), 2.1, 0.5), 'steel', twin='pin21', tp=False)

# ---------------------------------------------------------------- polymer trigger group with grip
def lower(m):
    side = [(-74, 55.4), (-75, 47), (-66, 39.5), (-48, 33), (-28, 26), (10, 22), (60, 24), (80, 27), (80, 55.4)]; o = prism(rnd(side, [1.5, 4, 8, 14, 10, 6, 10, 3, 1.5], 6), 'x', -15.7, 15.7); bevel(o, 1.6, 3, 40)
    inner = smooth2([(74.5, 27), (75.5, 8), (70, -3.6), (54, -7.4), (34, -7.2), (18, -2.5), (8, 3), (-3, 7)], 7); g = prism(band(inner, [5.5] * 4 + [4.2] * (len(inner) - 16) + [4.6, 5, 5.5, 6, 6.5, 7, 7.5, 8] + [8] * 4), 'x', -6.6, 6.6); bevel(g, 1.3, 3, 50)
    S = [((0, -18, 34), 29.6, 74, 4), ((0, -14.5, 26), 28.6, 58, -5), ((0, -12.5, 17), 27.0, 46, -13), ((0, -13.2, 6), 27.2, 41, -17), ((0, -17.8, -8), 29.4, 40.5, -18), ((0, -24.4, -26), 30.4, 40.5, -18), ((0, -30.4, -45), 29.0, 38.5, -16), ((0, -35.0, -61), 29.4, 41, -11), ((0, -37.6, -74), 30.6, 45.5, -4)]
    o, i = part(union(o, g), lambda c, n: n.z > .9 and c.z > 55); m.add('body', i, dens=0.2, tp=False, label='group_top', **POLY); p = m.add('body', o, label='trigger_group', dens=1.05, **POLY); h = m.add('body', grip(S), label='grip', dens=0.85, **POLY); m.low = p
    area = rnd([(-28, 11), (-6, 12.5), (-2, 0), (-9, -24), (-17, -50), (-22, -60), (-45, -56), (-40, -36), (-31.5, -10)], 5)
    for s in (-1, 1): h.pattern('stipple', area, 'x', depth=0.34, border=1.1, side=s)
    h.pattern('ribs', [(-9, 9), (9, 9), (9, -58), (-9, -58)], 'y', pitch=3.2, depth=0.4, side=-1); h.pattern('ribs', [(-8.5, 6), (8.5, 6), (8.5, -52), (-8.5, -52)], 'y', pitch=3.2, depth=0.32, side=1)
    m.mark(marks.crystal(8.5), (-14.6, -36.5, -66), (-1, 0, 0), kind='emboss', depth=0.35, on=h)
    c = prism(superellipse(0, -38.6, 26, 40, 2.6, 48), 'z', -78.4, -73); m.add('body', bevel(c, 0.8, 3, 50), 'rubber', label='gripcap'); m.add('body', screw((0, -38.6, -78.2), (0, 0, -1), 4, 0.8, 'slot'), 'steel', twin=None, tp=False)
    # push pins, axles
    for y, z in ((-62, 47.2), (70, 47.0)):
        for s in (-1, 1): m.add('body', lathe_x(s, 15.4, y, z, [(0, 5.2), (0.5, 5.2), (0.9, 4.7), (0.9, 4.1), (0.35, 3.8)]), 'steel_dark', wear=1.1, twin='bush', tp=False); m.add('body', pin((s * 15.8, y, z), (s, 0, 0), 3.6, 1.0), 'steel', wear=1.35, brush='rx', twin='push', dens=1.2)
    for y, z, r in ((51, 41, 2.2), (30, 37, 1.9), (-30, 42, 1.9)):
        for s in (-1, 1): m.add('body', pin((s * 15.6, y, z), (s, 0, 0), r, 0.35, False), 'steel_dark', twin=f'ax{r}', tp=False)
    m.add('trigger', trigger((0, 51, 41), 7.4, 41, 5.5, 6), 'steel_dark', wear=1.2, brush='x', dens=1.2, label='trigger')
    # selector on both sides; it points at single / burst of fire / safe, rests on automatic
    for s in (-1, 1):
        lv = orient(lathe([(-0.5, 0), (-0.5, 6.4), (2.4, 6.4), (3.4, 5.6), (3.4, 3.2), (2.9, 2.6), (2.9, 0)], 40, axis='z', r=0.3, rn=2), (0, 0, 0), (0, 0, 1)); arm = prism(rnd([(2, -4.2), (15.6, -3.0), (17.6, -1), (17.6, 1.4), (15.8, 3.2), (2, 4.2)], [1, 2, 1.6, 1.6, 2, 1]), 'z', 0.7, 3.0); th = bevel(prism(rnd([(8.6, -3.3), (16.8, -2.7), (16.8, 2.7), (8.6, 3.5)], 1.3), 'z', 1.6, 5.4), 0.6, 2); th = cut(th, join([box((10.4 + i * 1.75, 0, 5.6), (0.75, 12, 1.2)) for i in range(4)])); lv = join([lv, bevel(arm, 0.4, 2), th])
        M4 = Matrix(((0, 0, s, s * 15.6), (1, 0, 0, 2), (0, 1, 0, 42), (0, 0, 0, 1))); lv = move(lv, Matrix.Translation((0, 2, 42)) @ rot('X', -32) @ Matrix.Translation((0, -2, -42)) @ M4)
        if s < 0: lv.data.flip_normals()
        m.add('safety', lv, 'steel_dark', wear=1.5, dens=1.35, label='selector')
        for sym, a, c in (('safe', 31, (.72, .70, .64)), ('one', 0, (.60, .035, .015)), ('auto', -32, (.60, .035, .015))): q = math.radians(a); m.mark(marks.symbol(sym, 4.2), (s * 15.7, 2 + 22.6 * math.cos(q), 42 + 19.5 * math.sin(q) - (2.4 if a > 0 else 0)), (s, 0, 0), depth=0.18, color=c, on=p)
    m.mark(marks.text('ARA', 3.4, 0.12), (-15.7, -44, 41), (-1, 0, 0), kind='emboss', depth=0.25, on=p)
def lathe_x(s, x, y, z, ring): return orient(lathe([(-0.6, ring[-1][1])] + [(-0.6, ring[0][1])] + ring, 28, axis='z', closed=True), (s * x, y, z), (s, 0, 0))

# ---------------------------------------------------------------- rear end: cap with rail channels, latch, sling sockets; stock on two rails
def endcap(m):
    half = [(0, 104)] + ell(8, 79, 15.6, 25) + [(23.6, 62), (21, 54.5), (16, 50.2), (0, 50.2)]; o = prism(outline(half, [0] * 16 + [6, 6, 4, 0], 6), 'y', -122, -100)
    m.add('body', bevel(cut(prism([(u * 1.014, 78 + (v - 78) * 1.014) for u, v in outline(half, [0] * 16 + [6, 6, 4, 0], 6)], 'y', -101, -95), join([prism(rect(s * 17.1, 68.7, 5.0, 12.9, 0.8), 'y', -130, -90) for s in (-1, 1)])), 0.6, 2), 'phosphate', wear=1.4, dens=1.2, label='collar')
    o = cut(o, join([prism([(x, z) for x, z in rect(s * 17.1, 68.7, 5.0, 12.9, 0.8)], 'y', -130, -90) for s in (-1, 1)]), prism(rnd([(-10.5, 96.5), (10.5, 96.5), (12.4, 90), (12.4, 60), (9, 56.2), (-9, 56.2), (-12.4, 60), (-12.4, 90)], 2.6), 'y', -126, -120.6))
    Q = [(s * 21.6, -110.6, 91.6) for s in (-1, 1)]; o = cut(bevel(o, 0.8, 3), join([orient(cyl(-10, 5, 5.6, 'z', n=48), q, (q[0], 0, 10.4)) for q in Q]), join([prism(rect(-110.5 + i * 4, 104.2, 1.8, 2.6, 0.5), 'x', -6, 6) for i in range(-2, 3)])); o, i = part(o, lambda c, n: n.y > .9 and c.y > -101); m.add('body', i, 'coat', color=(.016, .0175, .018), dens=0.2, tp=False, label='cap_front'); c = m.add('body', o, 'coat', color=(.016, .0175, .018), wear=1.25, dens=1.25, label='endcap')
    m.add('body', lathe([(-124.4, 0), (-124.4, 4.2), (-124.9, 4.8), (-124.9, 7.6), (-124.2, 8.6), (-119, 8.6), (-119, 0)], 48, (0, 0, 76), r=0.3, rn=2), 'steel_dark', brush='ry', wear=1.3, dens=1.2, label='buffer'); m.add('body', nut((0, -124.2, 76), (0, -1, 0), 3.7, 1.6), 'steel', dens=1.3, wear=1.2, tp=False)
    for z in (91.6, 61): m.add('body', screw((0, -120.6, z), (0, -1, 0), 2.9, 1.5, 'torx', 'button'), 'steel', dens=1.4, wear=1.2, twin='capscrew')
    m.mark(marks.crystal(5), (-8.8, -120.6, 91.5), (0, -1, 0), depth=0.15, on=c); m.mark(marks.text('W9', 3), (8.6, -120.6, 91.5), (0, -1, 0), depth=0.15, on=c)
    for q in Q: m.add('body', qd(q, (q[0], 0, 10.4), 6.4, 4.7, 9.5, 28), 'nitride', dirt=0, wear=1.0, dens=1.0, label='qd')
    # latch that frees the stock
    l = prism(rnd([(-121, 52), (-97, 52), (-97, 47.5), (-103, 45.4), (-116, 42.8), (-121, 44.4)], [1, 1, 1.5, 4, 3, 1.6]), 'x', -9.5, 9.5); l = cut(l, join([prism(circle(-119 + i * 3.1, 42.2 + i * .52, 0.85, 14), 'x', -12, 12) for i in range(5)])); m.add('body', bevel(l, 0.6, 2, 45), 'steel_dark', wear=1.5, label='latch')
    for s in (-1, 1): m.add('body', pin((s * 20.9, -101, 56.6), (s, 0, -.35), 2.3, 0.7), 'steel', brush='rx', twin='cappin', tp=False)
def stock(m):
    N = 'std_stock'
    for s in (-1, 1):
        o = prism(rnd([(-240, 62.9), (-26, 62.9), (-22, 66), (-22, 71.6), (-26, 74.5), (-240, 74.5)], [0, 3, 2, 2, 3, 0]), 'x', s * 15.1, s * 19.1); o = cut(o, prism(rect(-150, 68.7, 150, 4.6, 2.29), 'x', s * 18.2, s * 24), join([cyl(s * 13, s * 23, 2.6, 'x', (0, -60 - i * 26, 61.6), 24) for i in range(6)])); o, i = part(bevel(o, 0.5, 2), lambda c, n: n.x * s < -0.8); m.add(N, i, 'steel_dark', dens=0.5, brush='y', label='stockrail_in'); m.add(N, o, 'steel_dark', wear=1.3, dens=0.9, brush='y', label='stockrail')
    b = [(-226, 80), (-234, 83), (-250, 86), (-256, 80), (-254.6, 52), (-251.6, 20), (-253.6, -20), (-256, -40), (-250, -45.6), (-243, -41), (-240, -20), (-238, 14), (-233, 40), (-226, 56)]; o = prism(rnd(b, [3, 6, 5, 3, 20, 40, 20, 3, 4, 4, 20, 30, 16, 4], 6), 'x', -14.6, 14.6)
    o = cut(o, prism(rnd([(-248, 44), (-240.6, 38), (-245.4, 12), (-247, 10)], 1.5), 'x', -20, 20)) if False else o; hd = prism(rnd([(-23.4, 58), (23.4, 58), (23.4, 79), (17, 84), (-17, 84), (-23.4, 79)], 3.5, 6), 'y', -246, -224); o = union(o, hd)
    o = cut(o, join([prism(rnd([(-236, 34), (-242.4, 34), (-246.4, 8), (-248, -34), (-245, -34), (-243, 6)], 1.2), 'x', s * 12.6, s * 20) for s in (-1, 1)])); p = m.add(N, bevel(o, 1.4, 3, 40), label='butt', dens=0.62, **POLY)
    pad = prism(rnd([(-247, 84.4), (-252, 86.2), (-258.6, 80), (-257.4, 52), (-254.4, 20), (-256.4, -20), (-258.8, -40), (-252, -46), (-248, -40), (-248, -20), (-246, 20), (-249, 52)], [2, 3, 5, 20, 40, 20, 4, 3, 3, 20, 40, 20], 6), 'x', -15.4, 15.4); pd = m.add(N, bevel(pad, 1.3, 3, 40), 'rubber', dens=0.5, label='pad'); pd.pattern('ribs', [(-13, 76), (13, 76), (13, -38), (-13, -38)], 'y', pitch=4, depth=0.6, side=-1)
    for s in (-1, 1): m.add(N, screw((s * 23.4, -235, 68.7), (s, 0, 0), 3.2, 1.5, 'torx', 'button'), 'steel', twin='buttscrew', tp=False)

# ---------------------------------------------------------------- front half
def tube_(m):
    o = lathe([(130, 8.2), (130, 10), (258, 10), (258, 8.2)], 64, (0, 0, TUBE), closed=True, r=0.3); C = [tilt(prism(rnd([(-3.1, 174), (3.1, 174), (3.1, 236), (-3.1, 236)], 3.0, 6), 'z', TUBE + 3, TUBE + 20), -52)]; C += [tilt(prism(rect(0, 178, 7.4, 8.4, 2.4), 'z', TUBE + 3, TUBE + 20), a) for a in (-46, -38, -30, -22)]
    for c in C: o = cut(o, c)
    o, i = part(bevel(o, 0.45, 2, 40), facing_in(0, TUBE, 8.6)); m.add('body', i, 'phosphate', dens=0.4, wear=0.4, tp=False, label='tube_inside'); m.add('body', o, wear=1.2, dens=1.2, dirt=0.8, label='cocking_tube', brush='ry', **STEEL)
    N = 'charge'; d = (-math.sin(math.radians(52)), 0, math.cos(math.radians(52))); at = Vector((0, 226, TUBE)); m.add(N, lathe([(186, 0), (186, 6), (188, 7.9), (244, 7.9), (247, 6.4), (247, 0)], 48, (0, 0, TUBE), r=0.4), 'steel_dark', brush='ry', wear=0.8, tp=False, dens=0.7, label='cocking_rod')
    st = orient(lathe([(4, 0), (4, 2.9), (13.4, 2.9), (14.2, 4.9), (15.4, 5.7), (16.6, 5.7), (17.4, 5.0)] + [(18.4 + i * 2.3 + k, q) for i in range(6) for k, q in ((0, 5.0), (0.45, 5.75), (1.45, 5.75), (1.9, 5.0))] + [(32.6, 5.2), (34.2, 6.2), (36, 6.1), (37.4, 4.8), (37.9, 0)], 28, axis='z', r=0.2, rn=1), at, d); m.add(N, st, 'steel_dark', wear=1.6, dens=1.35, label='handle', brush=None)
def handguard(m):
    half = [(0, 84), (11.6, 84), (18.6, 77), (19.5, 73.6), (19.5, 61), (17.6, 56.2), (12, 50.6), (0, 50.6)]; out = outline(half, [0, 3, 2.5, 3, 3, 3, 4, 0], 4); g = shell(out, 2.7, 134.8, 257, 0)
    side = join([move(turn(slot_cutters(3, 36.5, 6.6, 29), 'Y', s * 90), (s * 19, 194.5, 67.6)) for s in (-1, 1)]); under = move(turn(slot_cutters(3, 36.5, 6.6, 29), 'Y', 180), (0, 194.5, 51)); vents = join([move(turn(vent_cutters([146 + i * 14.2 for i in range(8)], 8.4, 3.8, 'x', 1.88, 3, 0, 8), 'Y', -s * 45), (s * 15.1, 0, 80.5)) for s in (-1, 1)])
    g = cut(g, side, under, vents); bevel(g, 0.5, 2, 40); g = cut(g, join([prism(rect(0, y, 20, 1.6, 0), 'z', 40, 51.3) for y in (142, 146, 150, 242, 246, 250)])); g, i = part(g, lambda c, n: facing_in(0, 68, 24)(c, n) and 136 < c.y < 256); m.add('body', i, 'anodised', dens=0.35, wear=0.3, tp=False, label='handguard_inside'); h = m.add('body', g, 'anodised', wear=1.15, dens=1.1, label='handguard')
    # lip that keeps the hand off the muzzle
    m.add('body', bevel(prism(rnd([(253, 54), (258.5, 54), (258.5, 43.5), (255.5, 43), (252, 49.6)], [0, 0, 1.6, 1.6, 4]), 'x', -11, 11), 0.7, 3), 'anodised', wear=1.4, label='handstop')
    r = move(turn(rail(177.5, 234.5, 27.5, 5.6), 'Y', 90), (0, 0, 68)); m.add('body', r, 'anodised', wear=1.3, dens=1.0, label='siderail')
    ys = slots_y(177.5, 234.5)
    for y in (ys[0], ys[-1]): m.add('body', screw((24.5, y, 68), (1, 0, 0), 2.6, 1.2, 'torx', 'flat'), 'steel', twin='railscrew2', tp=False, dens=1.2)
    for y in (139.6, 252):
        for s in (-1, 1): m.add('body', screw((s * 19.0, y, 62.4), (s, 0, -.16), 2.5, 1.1, 'torx', 'button'), 'steel_dark', wear=1.3, dens=1.2, twin='hgscrew')
    m.mark(marks.text('W9-S', 4.2, 0.1), (-15.6, 247, 54.2), (-.75, 0, -.66), kind='engrave', depth=0.22, on=h); m.add('body', lathe([(133.4, 9), (133.4, 15), (137, 15), (137, 9)], 56, (0, 0, Z), closed=True), 'steel_dark', brush='ry', tp=False)
def sights(m):
    # front block: clamps the cocking tube and the barrel
    b = union(cyl(257.4, 279, 13.2, 'y', (0, 0, Z), 52), cyl(257.4, 279, 12.4, 'y', (0, 0, TUBE), 52), prism(rnd([(-11.4, Z), (-11.4, TUBE), (11.4, TUBE), (11.4, Z)], 0), 'y', 257.4, 279)); b = cut(b, cyl(250, 290, 8.7, 'y', (0, 0, Z), 56), join([prism(rnd([(262.4, 72), (274, 72), (274, 90), (262.4, 90)], 2.2), 'x', s * 9.4, s * 20) for s in (-1, 1)])); m.add('body', bevel(b, 0.7, 3, 40), wear=1.3, dens=1.1, label='sightblock', **STEEL)
    m.add('body', lathe([(277, 0), (277, 9.6), (281.4, 9.6), (282.6, 8.4), (282.6, 5.6), (280.4, 5.2), (280.4, 0)], 48, (0, 0, TUBE), r=0.35, rn=1), 'steel_dark', brush='ry', wear=1.2, label='tubeplug')
    for s in (-1, 1): m.add('body', rollpin((s * 13.1, 268, Z + 1.5), (s, 0, 0), 1.7), 'steel', twin='rp', tp=False); m.add('body', pin((s * 9.5, 268, 81.6), (s, 0, 0), 2.6, 0.7), 'steel', twin='pin26b', tp=False)
    # tower with hooded post
    f = prism(rnd([(-10.4, 99), (-9.6, 105), (-6.2, 113), (6.2, 113), (9.6, 105), (10.4, 99)], [0, 5, 3, 3, 5, 0]), 'y', 262, 274.6); f = cut(f, prism(rnd([(-5.2, 104.8), (5.2, 104.8), (3.0, 110.4), (-3.0, 110.4)], 1.2), 'y', 255, 280)); hood = lathe([(261.6, 0), (261.6, 9.3), (262.8, 10.1), (274.4, 10.1), (275.4, 9.4), (275.4, 0)], 60, (0, 0, SIGHT), r=0.25, rn=2); f = cut(union(f, hood), cyl(250, 290, 7.9, 'y', (0, 0, SIGHT), 60)); m.add('sight', bevel(f, 0.45, 2, 40), wear=1.35, dens=1.4, label='tower', **STEEL)
    m.add('sight', lathe([(112.6, 0), (112.6, 3.6), (114.8, 3.6), (115.3, 3.0), (115.3, 1.9), (117, 1.5), (121.7, 1.2), (122, 0.95), (122, 0)], 32, (0, 268, 0), 'z', r=0.12), 'steel_dark', dens=1.6, wear=0.6, label='post'); m.add('sight', cyl(-1.42, -0.5, 0.62, 'y', (0, 268, 120.6), 16), 'paint', color=(.75, .85, .55), wear=0, dens=1.6, tp=False, label='dot')
    # rear: base clamped to the receiver, elevation drum, aperture leaf
    b = prism(rnd([(-63, 100.6), (-61, 106.4), (-58, 107.6), (-31, 107.6), (-27.4, 105), (-26, 100.6)], [0, 2, 2, 2, 2, 0]), 'x', -12, 12); ears = [prism(rnd([(-58, 104), (-55, 111.4), (-50.6, 113.6), (-39.6, 113.6), (-35.2, 111.2), (-32, 104)], [0, 5, 3, 3, 5, 0]), 'x', s * 11.6, s * 14.4) for s in (-1, 1)]; skirt = join([prism(rnd([(-62, 106), (-27, 106), (-27, 97.5), (-32, 94.6), (-57, 94.6), (-62, 97.5)], 2.5), 'x', s * 11.6, s * 18.6) for s in (-1, 1)]); b = bevel(b, 0.6, 2, 40); b = cut(b, cyl(106.0, 130, 10.2, 'z', (0, -45, 0), 60)); m.add('sight', b, wear=1.2, dirt=0.7, dens=1.9, label='rearbase', **STEEL); m.add('sight', bevel(cut(skirt, prism(outline(HALF, HALF_R, 6), 'y', -80, 0)), 0.5, 2, 40), wear=1.2, dirt=0.7, dens=1.9, label='rearskirt', **STEEL); m.add('sight', bevel(join(ears), 0.6, 2, 40), wear=1.2, dirt=0.7, dens=1.9, label='ears', **STEEL)
    for s in (-1, 1):
        for y in (-55, -34): m.add('sight', screw((s * 17.9, y, 99.4), (s * .93, 0, .3), 2.4, 1.1, 'torx', 'button'), 'steel_dark', dens=1.3, wear=1.2, twin='basescrew', tp=False)
    m.add('sight', knurl((0, -45, 105.6), (0, 0, 1), 9.6, 5.0, 1.5, 0.45, 0.6, 'straight'), 'phosphate', wear=1.4, dens=2.2, label='drum')
    for i, t in enumerate(('25', '50', '75', '100')): a = math.radians(205 + i * 43); m.mark(marks.text(t, 1.8, 0.12), (6.9 * math.cos(a), -45 + 6.9 * math.sin(a), 110.6), (0, 0, 1), (-math.cos(a), -math.sin(a), 0), kind='engrave', depth=0.14, color=(.42, .41, .37), reach=.6)
    leaf = prism(rnd([(-4.8, 109.6), (4.8, 109.6), (4.0, 114), (3.3, 117), (-3.3, 117), (-4.0, 114)], [0, 0, 3, 2, 2, 3]), 'y', -46.4, -43.2); ring = lathe([(-47.2, 4.2), (-47.2, 5.1), (-46.6, 5.7), (-42.6, 5.7), (-42, 5.2), (-42, 4.2)], 56, (0, 0, SIGHT), closed=True, r=0.2, rn=2); m.add('std_optic', ring, 'nitride', wear=0.7, dens=2.2, label='aperture'); m.add('std_optic', bevel(leaf, 0.35, 2, 40), 'nitride', wear=0.8, dens=2.2, label='leaf')
    m.add('sight', knurl((14.2, -45, 108.6), (1, 0, 0), 4.0, 4.6, 1.1, 0.35, 0.6), 'phosphate', wear=1.5, dens=1.9, label='windage'); m.add('sight', screw((18.7, -45, 108.6), (1, 0, 0), 2.0, 0.6, 'slot'), 'steel', dens=1.4, tp=False)

# ---------------------------------------------------------------- moving parts, barrel, magazine
def bolt(m):
    N = 'bolt'; c = lathe([(66, 0), (66, 13.2), (100, 13.2), (100, 10.2), (103, 10.2), (103, 0)], 64, (0, 0, Z + 1), r=0.5); c = cut(c, prism(rnd([(84, 76), (99, 76), (106, 71), (106, 60), (84, 62)], 1.5), 'x', 11.0, 20), join([box((12.6, 71 + i * 4.4, Z + 3), (3, 1.7, 11)) for i in range(3)]), box((0, 80, 57.4), (9, 70, 5))); m.add(N, bevel(c, 0.4, 2), 'nitride', wear=1.5, brush='ry', dens=0.9, label='carrier')
    h = lathe([(101, 0), (101, 9.3), (123.6, 9.3), (126.4, 8.4), (126.4, 5.1), (125.2, 5.0), (125.2, 0)], 40, (0, 0, Z), r=0.35, rn=2); h = cut(h, box((9.2, 114, Z), (2.6, 26, 4.8))); m.add(N, bevel(h, 0.3, 2, 40), 'steel', wear=1.2, brush='ry', label='bolthead')
    for s in (-1, 1): m.add(N, bevel(cyl(Z - 6, Z + 6, 3.9, 'z', (s * 8.4, 108.5, 0), 40), 0.4, 2), 'chrome', wear=0.8, brush='rz', tp=False, label='roller')
    e = prism(rnd([(114.6, 8.0), (126.9, 8.0), (126.9, 10.3), (125.4, 11), (118, 10.6), (114.6, 9.6)], [0, 0.4, 0.8, 2, 3, 1]), 'z', Z - 1.9, Z + 1.9); e = move(e, Matrix(((0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))); e.data.flip_normals(); m.add(N, bevel(e, 0.25, 2), 'steel_dark', wear=1.2, tp=False, label='extractor')
def barrel(m):
    N = 'std_barrel'; a = (0, 0, Z); bore = lambda: cyl(235, 330, 5.0, 'y', a, 40); m.add(N, cut(lathe([(133, 0), (133, 10.6), (158, 10.6), (161, 8.0), (287, 7.9), (287, 0)], 72, a, r=0.6), bore()), 'phosphate', brush='ry', wear=1.1, dens=0.45, label='barrel')
    k = []; [k.extend([(q * math.cos(math.radians(90 + 120 * i + g)), q * math.sin(math.radians(90 + 120 * i + g))) for g, q in [(x, 10.9) for x in range(-22, 23, 4)] + [(x, 7.9) for x in range(27, 94, 6)]]) for i in range(3)]; m.add(N, bevel(prism([(x, z + Z) for x, z in k], 'y', 289, 294.4), 0.45, 2), 'phosphate', brush='ry', wear=1.5, label='lugs', dens=1.2)
    m.add(N, cut(lathe([(286, 0), (286, 7.9), (297.6, 7.9), (298.6, 7.2), (301.4, 7.2), (302.4, 7.9), (306, 7.9), (306, 0)], 56, a, r=0.3, rn=2), bore()), 'phosphate', brush='ry', wear=1.2, label='barrel_end'); t, _ = part(thread(304.8, 318.6, 6.35, 1.3, n=40, at=a), lambda c, n: abs(n.y) > .99 and math.hypot(c.x, c.z - Z) < 1); m.add(N, t, 'steel', wear=0.9, dens=1.3, label='thread', tp=False); m.add(N, lathe([(236, 5.4), (317.6, 5.4), (317.6, 5.7), (320.6, 5.7), (321.4, 4.95), (320.6, 4.5), (236, 4.5)], 56, a, closed=True, r=[0, 0, 0, .5, .3, 0, 0], rn=2), 'steel_dark', brush='ry', dens=0.8, label='crown')
def muzzle(m):
    N = 'std_muzzle'; a = (0, 0, Z); o = lathe([(306.2, 6.3), (306.2, 9.6), (307, 10.4), (316.8, 10.4), (318, 9.7), (319.4, 9.7), (320.6, 10.7), (348, 10.7), (350, 9.2), (350, 6.9), (346, 5.9), (323.6, 5.9), (323.6, 6.3)], 60, a, closed=True, r=[0, .4, .5, .5, .4, .4, .5, .8, .5, .4, 0, 0, 0], rn=3)
    o = cut(o, join([turn(prism(rnd([(326, Z), (326, Z + 3.8), (343.6, Z + 3.8), (343.6, Z)], 1.85), 'x', 0, 30), 'Y', 360 / 5 * i + 54, a) for i in range(5)]) if False else join([turn(prism(rect(0, 335, 3.9, 19, 1.94, 6), 'z', Z + 3, Z + 20), 'Y', 72 * i, a) for i in range(5)]), join([box((s * 12.0, 312, Z), (4.6, 7.4, 24)) for s in (-1, 1)])); m.add(N, bevel(o, 0.35, 1, 40), 'phosphate', wear=1.35, brush='ry', dens=1.2, label='hider')
def arc_mag(z): return MAG[1] + max(0, 60 - z) ** 2 / (2 * R_MAG)
def mag_frame(z): t = Vector((0, -max(0, 60 - z) / R_MAG, 1)).normalized(); return Vector((0, arc_mag(z), z)), Vector((0, t.z, -t.y)), t          # centre, forward normal, up along the curve
def mag_shell(z0, z1, sec, steps=22): return loft([[c + Vector((x, 0, 0)) + n * b for x, b in sec] for c, n, t in (mag_frame(z) for z in linspace(z0, z1, steps))], strip=False)     # flat sides are projected, a rolled strip would overlap itself
def in_mag(o, z): c, n, t = mag_frame(z); return move(o, Matrix(((1, 0, 0, c.x), (0, n.y, t.y, c.y), (0, n.z, t.z, c.z), (0, 0, 0, 1))))
def magazine(m, bottom=-122, node='std_magazine', rounds=True):
    N = node; hw = 11.2; half = [(0, -17.4), (8.6, -17.4), (hw, -14.6), (hw, -10.4), (hw - .95, -9.4), (hw - .95, -5.6), (hw, -4.6), (hw, 3.4), (hw - .95, 4.4), (hw - .95, 8.2), (hw, 9.2), (hw, 12.6), (8.0, 17.4), (0, 17.4)]; r = [0, 2, 2, .8, .5, .5, .8, .8, .5, .5, .8, 2, 2.4, 0]
    sec = outline(half, r, 2); o = mag_shell(bottom, 52, sec, 20); o = cut(o, in_mag(prism(rect(0, 0, 20.2, 31.6, 2.5), 'z', -14, 12), 52)); w = [in_mag(orient(cyl(-0.8, 6, 1.5, 'z', n=20), (s * (hw - .95), 6.3, 0), (s, 0, 0)), z) for s in (-1, 1) for z in linspace(-104, 6, 6)]; o = cut(o, join(w)); bevel(o, 0.3, 2, 45); p = m.add(N, o, 'phosphate', wear=1.25, label='magbody', dens=0.9)
    for s in (-1, 1): m.add(N, bevel(prism(band(rnd([(s * 10.5, 49.5), (s * 10.5, 56.2), (s * 6.4, 59.6)], 2.2)[::-1] if False else rndopen([(s * 10.55, 49.5), (s * 10.55, 56.4), (s * 6.2, 59.5)], 3.2, 5), 1.25), 'y', 95, 121), 0.3, 2, 50), 'phosphate', wear=1.6, dens=1.2, label='lips', tp=False)
    if rounds:
        for i, (x, z) in enumerate(((3.9, 53.3), (-4.4, 46.4))):
            ca, bu, pr = cartridge('9', (x, 96.4, z), (0, 1, 0.03), 28); m.add(N, ca, 'brass', brush='ry', tp=False, twin='case'); m.add(N, bu, 'copper', brush='ry', tp=False, twin='bullet'); m.add(N, pr, 'brass', tp=False, twin='primer')
    f = prism(rnd([(-12.4, -19.4), (12.4, -19.4), (12.8, 14), (9.2, 20.6), (-9.2, 20.6), (-12.8, 14)], [3, 3, 3, 4, 4, 3], 6), 'z', -5.4, 1.6); f = cut(f, prism(circle(0, 0, 4.2, 40), 'z', -8, -4.0)); m.add(N, in_mag(bevel(f, 0.9, 3), bottom), label='floorplate', wear=1.3, **POLY); m.add(N, in_mag(lathe([(-5.0, 0), (-5.0, 2.6), (-4.4, 3.4), (-3, 3.4), (-3, 0)], 40, axis='z', r=0.3), bottom), 'steel', brush='rz', tp=False, label='button')
    for z, t in ((6, '10'), (-38, '20'), (-104, '30')): c, n, u = mag_frame(z); m.mark(marks.text(t, 2.6), tuple(c + n * -0.6 + Vector((-hw, 0, 0))), (-1, 0, 0), tuple(u), kind='engrave', depth=0.12, color=(.38, .37, .33), on=p)

class Wespe(Model):
    """The soldiers' copy may have three draws: everything fixed goes into `body`, only the magazine stays apart."""
    def run(s, build, argv=None):
        from kit import glb; old = glb.write
        def write(path, j, name, d, T, tp=False):
            if tp: j = dict(j, pieces=[dict(p, node='body' if p['node'] in ('std_barrel', 'std_muzzle', 'std_stock', 'std_optic', 'sight') else p['node']) for p in j['pieces']])
            return old(path, j, name, d, T, tp)
        glb.write = write; super().run(build, argv)
M = Wespe('wespe9')
if __name__ == '__main__': M.run(build)
