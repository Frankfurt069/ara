"""Frame with window, recoil shield, trigger guard and grip tang; crane, release latch, screws."""
from dims import *
BACK = smooth2([(-3.5, 95), (-6.5, 91.5), (-8.6, 84), (-11, 76.5), (-15.5, 69), (-23, 61.5), (-31, 55), (-35.6, 50.6), (-37.4, 46.8), (-36.0, 42), (-32.6, 34), (-30.0, 24), (-29.2, 12), (-30.6, -2), (-34.2, -18), (-39.5, -35), (-44.2, -50)], 5)
GUARD = [(12, 6), (15.0, 2.0), (22, -1.2), (34, -2.2), (47, -2.0), (58, 0.4), (65.5, 5.6), (69.8, 13.0), (73.0, 20.4), (77.4, 26.4), (82, 31.6), (84.6, 37.4)]
def profile(): return BACK + [(-14, -50), (-6, -34), (4, -14), (9, -4)] + smooth2(GUARD, 5) + [(FRONT, 41), (FRONT, TOP)]
def crane_outline(g=0.0, top=0.0):
    """Section (x, z) of the crane arm; g makes it larger for the recess in the frame."""
    hub, neck = 5.2 + g, 6.6 + g; L = W + (6 if g else 0); a = math.degrees(math.atan2(A - PZ, -PX)); far = math.hypot(PX, A - PZ) + neck + top
    p = arc(PX, PZ, hub, 300, 190, 10) + [(-L, PZ - 1), (-L, 66.0 if not g else 72)]
    if g: p += [(PX + far * math.cos(math.radians(t)), PZ + far * math.sin(math.radians(t))) for t in range(110, 82, -4)]
    p += arc(0, A, neck, 118, -22, 16); return p
def frame(m):
    o = prism(profile(), 'x', -W, W)
    shield = lathe([(3, 0), (3, 7.5), (7, 11.5), (11, 15.2), (15.5, 18.4), (20.5, 20.6), (24, 21.3), (SHIELD, 21.3), (SHIELD, 0)], 96, (0, 0, A), r=[0, 2, 6, 6, 6, 6, 2, 0, 0], rn=3)
    o = union(o, shield)
    o = cut(o, prism(rnd([(SHIELD, 40), (WIN, 40), (WIN, UNDER), (SHIELD, UNDER)], [0, 1.2, 2.4, 2.0]), 'x', -7.4, 40), prism(rnd([(SHIELD, 40), (WIN, 40), (WIN, UNDER), (SHIELD, UNDER)], [0, 1.2, 2.4, 2.0]), 'x', -40, 7.4)) if False else o
    win = prism(rnd([(SHIELD, 47), (WIN, 47), (WIN, UNDER), (SHIELD, UNDER)], [0, 0, 2.6, 1.6]), 'x', -40, 40)
    o = cut(o, win, cyl(SHIELD, WIN, CR + 0.75, 'y', (0, 0, A), 96), prism(circle(-31.4, 38.6, CR + 0.9, 96), 'y', SHIELD + 0.4, WIN - 0.2))
    # recess for the crane, open to the left; seat of the barrel
    o = cut(o, prism(crane_outline(0.18, 0.2), 'y', WIN - 1.5, FRONT + 3)); o = cut(o, cyl(WIN - 2, FRONT + 2, 8.6, 'y', (0, 0, B), 64), cyl(38, WIN + 4, 3.5, 'y', (PX, 0, PZ), 40))
    # slot of the hammer, seat of the rear sight, room for the trigger
    o = cut(o, prism([(-40, 53.2), (-22, 53.2), (-9, 46), (11, 46), (11, 100), (-40, 100)], 'x', -3.55, 3.55)); o = cut(o, prism([(-3.5 - 4, TOP - 2.4), (22.2, TOP - 2.4), (22.2, TOP + 5), (-7.5, TOP + 5)], 'x', -5.75, 5.75))
    hole = smooth2([(17.4, 21), (17.0, 12), (20.0, 5.4), (27, 2.6), (36, 1.6), (47, 1.8), (57, 4.2), (63.4, 9.6), (66.6, 17), (67.6, 24), (64.6, 29.0), (56, 30.2), (40, 30.4), (28, 29.8), (20.6, 27.2)], 6, closed=True)
    o = cut(o, prism(hole, 'x', -20, 20)); o = cut(o, box((0, 34, 34), (8.4, 25, 14)))
    # guard thinner than the frame, tang thinner still, with soft run-outs
    base = rnd([(11.5, -12), (11.5, 13), (17, 25), (30, 29.2), (62, 29.2), (74, 29.0), (92, 29.5), (92, -12)], [0, 8, 10, 6, 0, 0, 0, 0], 6)
    def ring(x, k): return [(x, y, z - (k if z > -11 else 0)) for y, z in base]
    o = cut(o, join([loft([[(s * x, y, z) for _, y, z in ring(0, k)] for x, k in ((4.5, 5.4), (4.9, 3.6), (5.8, 1.9), (7.2, 0.7), (9.0, 0.05), (30, 0))], strip=False) for s in (1, -1)]))
    tang = rnd([(-60, 37.4), (-36, 37.4), (-22, 43.6), (-6, 43.0), (7, 34.5), (13.4, 22), (13.4, -70), (-60, -70)], [0, 12, 12, 12, 10, 0, 0, 0], 6)
    o = cut(o, join([prism(tang, 'x', *((6.2, 40) if s > 0 else (-40, -6.2))) for s in (1, -1)]))
    # sides of the front drawn in towards the lug, corners of the strap broken, rear edge of the cheeks rounded
    o = cut(o, join([prism([(s * 9.3, TOP - 4.4), (s * 6.6, TOP + 0.02), (s * 20, TOP + 0.02), (s * 20, TOP - 4.4)], 'y', -20, FRONT + 5) for s in (1, -1)]))
    back = lambda e: all(v.co.y < -5 and v.co.z > -49 for v in e.verts) and abs(e.verts[0].co.x - e.verts[1].co.x) < 0.02 and abs(abs(e.verts[0].co.x) - 6.2) < 0.02 or all(v.co.y < -6.8 and v.co.z > 38 and abs(abs(v.co.x) - W) < 0.02 for v in e.verts)
    o = bevel(o, 1.7, 4, 40, only=back, warn=False)
    guard_ = lambda e: all(abs(abs(v.co.x) - 4.5) < 0.06 and v.co.z < 26 and v.co.y > 14 for v in e.verts) and any(abs(f.normal.x) < 0.3 for f in e.link_faces)
    o = bevel(o, 1.35, 4, 40, only=guard_, warn=False); o = tidy(o, 0.45, 2, 33, warn=False)
    f = m.add('body', o, STEEL_, wear=0.8, label='frame', rough=0.06, brush='y')
    # firing pin bushing, cylinder stop
    m.add('body', lathe([(20, 0), (20, 3.6), (SHIELD + 0.12, 3.6), (SHIELD + 0.12, 1.4), (SHIELD - 0.8, 1.0), (SHIELD - 0.8, 0)], 40, (0, 0, B), r=[0, 0, .15, .1, 0, 0]), 'steel_dark', brush='ry', label='bushing')
    m.add('body', bevel(box((4.4, 40, 42.4), (3.0, 6.5, 3.6)), 0.5, 2), 'steel_dark', tp=False, label='cyl_stop')
    # side plate on the right with its screws, hinge pins, crane screw
    seam = smooth2([(-33.4, 46.5), (-25, 57), (-14, 66.5), (-2, 71.5), (8, 69), (13, 60), (18, 50), (28, 45), (36, 40), (37, 33), (28, 30.8), (18, 29.6)], 6); y0, z0 = -40, 25
    m.mark(marks.lines([[(80 - (y - y0) if False else (y - y0), z - z0) for y, z in seam]], 85, 52, 0.17), (W, y0 + 42.5, z0 + 26), (1, 0, 0), kind='engrave', depth=0.22, on=f, reach=0.6)
    for y, z in ((-25.5, 50.5), (9.6, 62.0), (30.0, 34.6)): m.add('body', screw((W - 0.02, y, z), (1, 0, 0), 2.5, 0.35, 'slot', 'cap', turned=int(y * 37) % 180), 'steel_dark', wear=1.1, brush='rx', dens=1.2, tp=False)
    m.add('body', screw((W - 0.02, 68.5, 37.6), (1, 0, 0), 2.6, 0.4, 'slot', 'cap', turned=70), 'steel_dark', wear=1.1, brush='rx', dens=1.2, tp=False)
    for s in (-1, 1): m.add('body', pin((s * W, HAM[0], HAM[1]), (s, 0, 0), 2.1, 0.25, False), 'steel_dark', brush='rx', wear=1.2)
    for s in (-1, 1): m.add('body', pin((s * W, TRIG[0], TRIG[1]), (s, 0, 0), 1.7, 0.25, False), 'steel_dark', brush='rx', wear=1.2) if s < 0 else None
    # lock bolt in the front of the shield below the bore is hidden; the pin of the release latch shows at the back
    m.mark(marks.text('H44-01977', 2.3), (W, 51, 36.0), (1, 0, 0), kind='engrave', depth=0.16, on=f); m.mark(marks.crystal(9.5, 0.04), (W, 3.4, 58.8), (1, 0, 0), kind='engrave', depth=0.2, on=f)
    m.mark(marks.text('ARA WERK SALZKUESTE', 1.6), (-W, 49, 36.0), (-1, 0, 0), kind='engrave', depth=0.14, on=f)
    return f
def crane(m):
    o = prism(rnd(crane_outline(), 0.0), 'y', WIN - 0.9, FRONT - 0.25); o = tidy(o, 0.5, 2, 40)
    tube_ = cyl(58, FRONT - 2, 4.9, 'y', (0, 0, A), 56); o = union(o, tube_, cyl(39.5, FRONT - 3, 3.35, 'y', (PX, 0, PZ), 40, 0.5)); o = cut(o, cyl(50, FRONT + 3, 3.25, 'y', (0, 0, A), 40), cyl(FRONT - 1.1, FRONT + 1, 2.0, 'y', (PX, 0, PZ), 32))
    m.add('crane', o, STEEL_, wear=0.9, brush='z', rough=0.05, label='crane'); m.add('crane', lathe([(FRONT - 0.7, 0), (FRONT - 0.7, 1.2), (FRONT - 1.0, 1.9), (FRONT - 3, 1.9)], 28, (PX, 0, PZ)), 'steel_dark', brush='ry', tp=False, label='crane_pin')
def latch(m):
    """Thumb piece that frees the cylinder: slides forward."""
    p = rnd([(-6.5, 55.8), (5.4, 56.6), (9.6, 60.2), (9.0, 65.4), (3.0, 67.6), (-7.4, 66.2), (-9.0, 60.5)], [2.6, 2.4, 2.4, 2.4, 2.6, 3, 3], 5); o = prism(p, 'x', -W - 4.0, -W + 0.4)
    o = slices(o, 1, np.arange(-8, 9.6, 1.3)); bend(o, lambda x, y, z: (x + (1.9 * ((y + 1.5) / 10) ** 2 if x < -W - 1 and y > -1.5 else 0) - (0.7 * max(0, 1 - ((y + 5) / 4) ** 2) if x < -W - 1 else 0), y, z)); o = tidy(o, 0.55, 3, 45, warn=False)
    r = m.add('release', o, DARK, wear=1.2, dens=1.25, label='latch'); r.pattern('checker', rnd([(-6.6, 57.6), (4.6, 58.2), (7.4, 60.8), (6.9, 64.4), (2.4, 65.8), (-6.4, 64.6), (-7.4, 60.8)], 1.4), 'x', 1.15, 0.34, border=0.5, side=-1)
    m.add('release', screw((-W - 0.9, 12.4 - 14.4, 61.4), (-1, 0, 0), 0.6, 0.1, 'none'), 'steel_dark', tp=False) if False else None
