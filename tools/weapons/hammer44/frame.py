"""Frame with window, recoil shield, trigger guard and grip tang; crane, release latch, screws."""
from dims import *
BACK = smooth2([(-3.5, 95), (-6.5, 91.5), (-8.6, 84), (-11, 76.5), (-15.2, 69.4), (-21.6, 63), (-28.4, 57.4), (-33.2, 52.8), (-35.7, 48.6), (-35.9, 44.6), (-33.9, 38.0), (-30.6, 26), (-29.2, 12), (-30.6, -2), (-34.2, -18), (-39.5, -35), (-44.2, -50)], 5)
GUARD = [(12, 6), (15.0, 2.0), (22, -1.2), (34, -2.2), (47, -2.0), (58, 0.4), (65.5, 5.6), (69.8, 13.0), (73.4, 20.4), (77.8, 25.4), (82, 28.8), (84.6, 33.0)]
def profile(): return BACK + [(-14, -50), (-6, -34), (4, -14), (9, -4)] + smooth2(GUARD, 5) + [(FRONT, 36), (FRONT, TOP)]
def crane_outline(g=0.0):
    """Section (x, z) of the crane arm; g makes it larger for the recess in the frame. Its top follows a circle round the hinge, so that it can swing out."""
    hub, neck, L = 4.3 + g, 6.3 + g, 40 if g else W; far = math.hypot(PX, A - PZ) + neck; a = 78 if g else 96
    p = arc(PX, PZ, hub, 300, 222 if g else 182, 10) + ([(-L, PZ - 3.4)] if g else []); e = arc(PX, PZ, far, 112 if g else 97.3, 80, 8); return p + [(-L, e[0][1])] * (1 if g else 0) + e + arc(0, A, neck, 78, -22, 16)
def recoil_shield(rim=21.3, thick=4.8, rear=16.4):
    """Flat plate behind the cartridge heads. Its edge is rounded to the rear, and it runs out into the sides of the frame in a hollow curve whose ends die away.
    Loading cut on the right: a trough beside the chamber at 4 o'clock shows the rim of its cartridge."""
    y = SHIELD - thick; half = [(W - 1.2, rear - 1)] + [(W + 5.6 * (1 - math.cos(t)), rear + (y - rear) * math.sin(t)) for t in np.linspace(0.12, PI / 2, 9)] + [(W + 6.6, y + .03), (W + 8, y + .14), (W + 9.8, y + .4), (W + 11.6, y + .85), (rim + 2, y + 1.7), (rim + 2, SHIELD)]
    o = prism([(-x, v) for x, v in half[::-1]] + half, 'z', A - rim - 3, A + rim + 3)
    edge = [(rear - 2, 9), (rear - .6, 11.4), (rear + .6, 12.9), (y - 3.6, 15), (y - 2.4, 16.7), (y - 1.2, 18.1), (y - .3, 19), (y + .4, 19.7), (y + 1.1, 20.4), (y + 1.9, 20.95), (y + 2.8, rim), (SHIELD + 4, rim)]
    o = cut(o, lathe([(edge[0][0], 0)] + edge + [(SHIELD + 4, 0)], 96, (0, 0, A)), op='INTERSECT')
    a = math.radians(-29); r, u0, q = 7.2, 18.6, 2.4; arc_ = [(u0 - r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, PI / 2, 12)] + [(u0 + q * math.sin(t), r + q * (1 - math.cos(t))) for t in np.linspace(0.3, PI / 2, 6)] + [(u0 + 9, r + q)]     # its corners run out in a curve
    o = cut(o, prism([(u * math.cos(a) - v * math.sin(a), A + u * math.sin(a) + v * math.cos(a)) for u, v in [(u, -v) for u, v in arc_[:0:-1]] + arc_], 'y', 0, SHIELD + 6))
    near = lambda v: math.hypot(v.co.x - 18.6 * math.cos(a), v.co.z - A - 18.6 * math.sin(a)) < 9.8
    return bevel(o, 0.8, 3, 40, only=lambda e: all(near(v) and v.co.y < SHIELD - 0.3 for v in e.verts), warn=False)
def frame(m):
    o = prism(profile(), 'x', -W, W); o = bevel(o, 3.0, 5, 0.5, only=lambda e: all((v.co.y < -3.4 and v.co.z > 37 or v.co.z > TOP - .01) and abs(abs(v.co.x) - W) < 0.01 for v in e.verts) and e.verts[0].co.x * e.verts[1].co.x > 0, warn=False)
    shield = recoil_shield()
    o = union(o, shield)
    win = prism(rnd([(SHIELD, 47), (WIN, 47), (WIN, UNDER), (SHIELD, UNDER)], [0, 0, 2.6, 1.6]), 'x', -40, 40)
    o = cut(o, win, cyl(SHIELD, WIN, CR + 0.75, 'y', (0, 0, A), 96))
    o = cut(o, prism([(-20, PZ - 0.6), (-9.4, PZ - 0.6)] + arc(PX, PZ, 4.65, 180, 72, 14) + [(PX + 1.6, 60), (-20, 60)], 'y', SHIELD + 0.02, WIN - 0.02))   # lip rounded about the hinge: the cylinder rolls over it
    # recess for the crane, open to the left; seat of the barrel
    o = cut(o, prism(crane_outline(0.18), 'y', WIN - 1.5, FRONT + 3)); o = cut(o, cyl(WIN - 2, FRONT + 2, 8.6, 'y', (0, 0, B), 64), cyl(38, WIN + 4, 3.05, 'y', (PX, 0, PZ), 40))
    # slot of the hammer, seat of the rear sight, room for the trigger
    o = cut(o, prism([(-20.6, 70), (-20.6, 57), (-17, 48), (-9, 44), (11, 44), (11, 100), (-20.6, 100)], 'x', -3.55, 3.55)); o = cut(o, prism([(-3.5 - 4, TOP - 2.4), (22.2, TOP - 2.4), (22.2, TOP + 5), (-7.5, TOP + 5)], 'x', -5.75, 5.75))
    hole = smooth2([(17.4, 21), (17.0, 12), (20.0, 5.4), (27, 2.6), (36, 1.6), (47, 1.8), (57, 4.2), (63.4, 9.6), (66.6, 17), (67.6, 24), (64.6, 29.0), (56, 30.2), (40, 30.4), (28, 29.8), (20.6, 27.2)], 6, closed=True)
    o = cut(o, prism(hole, 'x', -20, 20)); o = cut(o, box((0, 34, 34), (8.4, 25, 14)))
    # guard thinner than the frame, tang thinner still, with soft run-outs
    base = rnd([(11.5, -12), (11.5, 13), (17, 25), (30, 29.2), (62, 29.2), (74, 29.0), (92, 29.5), (92, -12)], [0, 8, 10, 6, 0, 0, 0, 0], 6)
    def ring(x, k): return [(x, y, z - (k if z > -11 else 0)) for y, z in base]
    o = cut(o, join([loft([[(s * x, y, z) for _, y, z in ring(0, k)] for x, k in ((4.5, 5.4), (4.9, 3.6), (5.8, 1.9), (7.2, 0.7), (9.0, 0.05), (30, 0))], strip=False) for s in (1, -1)]))
    tang = rnd([(-60, 37.4), (-36, 37.4), (-22, 43.6), (-6, 43.0), (7, 34.5), (13.4, 22), (13.4, -70), (-60, -70)], [0, 12, 12, 12, 10, 0, 0, 0], 6)
    o = cut(o, join([prism(tang, 'x', *((6.2, 40) if s > 0 else (-40, -6.2))) for s in (1, -1)]))
    o = bevel(o, 1.3, 3, 40, only=lambda e: all(v.co.y > FRONT - 0.05 and v.co.z < 52 for v in e.verts) and e.verts[0].co.x * e.verts[1].co.x > 0, warn=False)
    guard_ = lambda e: all(abs(abs(v.co.x) - 4.5) < 0.06 and v.co.z < 26 and v.co.y > 14 for v in e.verts) and any(abs(f.normal.x) < 0.3 for f in e.link_faces)
    o = bevel(o, 1.35, 4, 40, only=guard_, warn=False); o = tidy(o, 0.45, 2, 33, warn=False)
    f = m.add('body', o, STEEL_, wear=0.8, label='frame', rough=0.06, brush='y')
    # serrated back strap, set 0.4 mm proud of the tang
    P = [p for p in BACK if -49.6 < p[1] < 39.5]; n = 9; sec = [(-6.35, -3.4), (6.35, -3.4), (6.35, -0.5), (5.95, 0.34)] + [(x, 0.62 - 0.008 * x * x - d) for k in range(n) for x, d in [(5.2 - 10.4 * k / (n - 1) + 0.52 * q, dd) for q, dd in ((1, .42), (.45, 0), (-.45, 0), (-1, .42))]] + [(-5.95, 0.34), (-6.35, -0.5)]
    rings = []
    for i, (y, z) in enumerate(P): t = (Vector(P[min(i + 1, len(P) - 1)]) - Vector(P[max(i - 1, 0)])).normalized(); rings.append([(u, y + v * t.y, z - v * t.x) for u, v in sec])
    m.add('body', bevel(loft(rings), 0.12, 1, 60, warn=False), STEEL_, wear=0.9, rough=0.06, brush='z', smooth=40, label='backstrap')
    # dark steel behind the joint of wood and strap: nothing can be seen through it, not even in the thinned file of the soldiers
    q = [p for p in BACK if -47 < p[1] < 47][::3]; m.add('body', prism([(y + 0.7, z) for y, z in q] + [(y + 8, z) for y, z in q[::-1]], 'x', -5.95, 5.95), 'steel_dark', dens=0.5, keep=True, label='filler')
    for kd, co in (('engrave', None), ('print', INK)): m.mark(marks.crystal(7.4, 0.05), (0, -27.7, 58.0), (0, -0.64, 0.77), (0, 0.77, 0.64), kind=kd, depth=0.2, on=f, color=co, wear=0.1)
    # firing pin bushing, cylinder stop
    m.add('body', lathe([(20, 0), (20, 3.6), (SHIELD + 0.12, 3.6), (SHIELD + 0.12, 1.4), (SHIELD - 0.8, 1.0), (SHIELD - 0.8, 0)], 40, (0, 0, B), r=[0, 0, .15, .1, 0, 0]), 'steel_dark', brush='ry', label='bushing')
    m.add('body', bevel(box((4.4, 40, 42.4), (3.0, 6.5, 3.6)), 0.5, 2), 'steel_dark', tp=False, label='cyl_stop')
    # side plate on the right with its screws, hinge pins, crane screw
    seam = smooth2([(-33.4, 46.5), (-25, 57), (-14, 66.5), (-2, 71.5), (7.4, 69), (12.4, 60), (14.2, 50), (19, 44.2), (28, 41.6), (35.4, 38.8), (37, 33), (28, 30.8), (18, 29.6)], 6); y0, z0 = -40, 25
    m.mark(marks.lines([[(y - y0, z - z0) for y, z in seam]], 85, 52, 0.17), (W, y0 + 42.5, z0 + 26), (1, 0, 0), kind='engrave', depth=0.22, on=f, color=INK, reach=0.6)
    for y, z in ((-25.5, 50.5), (-9.6, 63.6), (30.0, 34.6)): m.add('body', screw((W - 0.02, y, z), (1, 0, 0), 2.5, 0.35, 'slot', 'cap', turned=int(y * 37) % 180), 'steel_dark', wear=1.1, brush='rx', dens=1.2, tp=False)
    m.add('body', screw((W - 0.02, 68.5, 37.6), (1, 0, 0), 2.6, 0.4, 'slot', 'cap', turned=70), 'steel_dark', wear=1.1, brush='rx', dens=1.2, tp=False)
    for s in (-1, 1): m.add('body', pin((s * W, HAM[0], HAM[1]), (s, 0, 0), 2.1, 0.25, False), 'steel_dark', brush='rx', wear=1.2)
    m.add('body', pin((-W, TRIG[0], TRIG[1]), (-1, 0, 0), 1.7, 0.25, False), 'steel_dark', brush='rx', wear=1.2)
    m.mark(marks.text('H44-01977', 2.6, .115), (W, 51, 36.0), (1, 0, 0), kind='engrave', depth=0.16, on=f, color=INK); m.mark(marks.crystal(9.5, 0.04), (W, 3.4, 58.8), (1, 0, 0), kind='engrave', depth=0.2, on=f, color=INK)
    m.mark(marks.text('ARA WERK SALZKUESTE', 1.9, .115), (-W, 53.0, 36.0), (-1, 0, 0), kind='engrave', depth=0.2, on=f, color=INK)
    return f
def crane(m):
    o = prism(crane_outline(), 'y', WIN - 0.9, FRONT - 0.25); o = bevel(o, 0.45, 2, 40)
    tube_ = cyl(58, FRONT - 2, 4.9, 'y', (0, 0, A), 56); o = union(o, tube_, cyl(39.5, FRONT - 3, 2.9, 'y', (PX, 0, PZ), 40, 0.5)); o = cut(o, cyl(50, FRONT + 3, 3.25, 'y', (0, 0, A), 40), cyl(FRONT - 1.1, FRONT + 1, 2.0, 'y', (PX, 0, PZ), 32))
    m.add('crane', o, STEEL_, wear=0.9, brush='z', rough=0.05, label='crane'); m.add('crane', lathe([(FRONT - 0.7, 0), (FRONT - 0.7, 1.2), (FRONT - 1.0, 1.9), (FRONT - 3, 1.9)], 28, (PX, 0, PZ)), 'steel_dark', brush='ry', tp=False, label='crane_pin')
def latch(m):
    """Thumb piece that frees the cylinder: slides forward."""
    p = rnd([(-6.5, 55.8), (5.4, 56.6), (9.6, 60.2), (9.0, 65.4), (3.0, 67.6), (-7.4, 66.2), (-9.0, 60.5)], [2.6, 2.4, 2.4, 2.4, 2.6, 3, 3], 5); p = [(y - 2.6, z) for y, z in p]; o = prism(p, 'x', -W - 4.0, -W + 0.4)
    o = slices(o, 1, np.arange(-10.6, 7, 1.3)); bend(o, lambda x, y, z: (x + (1.9 * ((y + 4.1) / 10) ** 2 if x < -W - 1 and y > -4.1 else 0) - (0.7 * max(0, 1 - ((y + 7.6) / 4) ** 2) if x < -W - 1 else 0), y, z)); o = tidy(o, 0.55, 3, 45, warn=False)
    r = m.add('release', o, DARK, wear=1.2, dens=1.25, label='latch'); r.pattern('checker', rnd([(y - 2.6, z) for y, z in ((-6.6, 57.6), (4.6, 58.2), (7.4, 60.8), (6.9, 64.4), (2.4, 65.8), (-6.4, 64.6), (-7.4, 60.8))], 1.4), 'x', 1.15, 0.34, border=0.5, side=-1)
