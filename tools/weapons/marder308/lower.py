"""Lower receiver and its controls."""
from kit import *
from dims import *
W = 13.6                                                                                  # half width of the rear part
def frame(m):
    # rear part, ring for the buffer tube and magazine well sink into each other, so that each keeps clean edges
    o = prism(rnd([(-51, 65), (-51, 56), (-46, 46.5), (-34, 38.5), (-22, 34.2), (-6, 32.4), (94, 32.4), (97, 33), (97, 64.9), (-35, 64.9), (-39, 69), (-51, 69)], [0, 10, 6, 14, 24, 30, 0, 0, 0, 2, 0, 0], 9), 'x', -W, W)
    bevel(o, .9, 3); o = cut(o, box((0, 34, 60), (17, 92, 30)), box((0, 58, 40), (9, 36, 30))); inn = part(o, lambda c, n: abs(c.x) < 8.7 and -13 < c.y < 81 and abs(n.z) < .9 or abs(c.x) < 8.4 and -12 < c.y < 80); l = m.add('body', o, 'anodised_grey', wear=0.85, label='lower'); m.add('body', inn, 'anodised_grey', tp=False, dens=0.25, label='lower_in')
    t = lathe([(TOWER[0], 13.6), (TOWER[0], 18.3), (TOWER[1], 18.3), (TOWER[1], 13.6)], 64, (0, 0, B), closed=True, r=.8); t = cut(t, box((0, -45, 111), (60, 40, 18.4))); m.add('body', bevel_at(t, .5, lambda x, y, z: z > 100.8), 'anodised_grey', wear=1.0, label='tower')
    for s in (-1, 1): m.add('body', cut(bevel(prism(rnd([(-51.4, 54), (-34, 54), (-29, 60), (-33, 68), (-38.2, 86), (-51.4, 86)], [5, 4, 3, 4, 4, 0]), 'x', s * 11, s * 17.8), 1.2, 3), cyl(min(s * 12.2, s * 22), max(s * 12.2, s * 22), 5.4, 'x', (0, -43.4, 70.5), 28)), 'anodised_grey', wear=1.0, label='cheek')
    # magazine well: flared mouth, thicker below a slanted step
    def ring(z, w, a, b, k=0): return [(u, v, z) for u, v in rect(0, (a + b) / 2, w, b - a, [4, 4, 9 + k, 9 + k], 6)]
    w = loft([ring(64.8, 35.6, 91, 182.8), ring(25, 35.8, 91, 182.8), ring(15.5, 40.2, 90, 185.6, 1), ring(1, 41.4, 89.4, 186.2, 1)]); w = cut(w, prism([(70, 15.4), (95, 15.4), (190, 6.6), (200, 6.6), (200, -20), (70, -20)], 'x', -40, 40))
    w = cut(w, join([prism(rnd([(80, 36.5), (112, 36.5), (126, 48.4), (200, 48.4), (200, 80), (80, 80)], [0, 6, 6, 0, 0, 0]), 'x', s * 16.4, s * 30) for s in (-1, 1)]), join([cyl(-40, 40, 3.4, 'x', (0, 185.2 + (1.6 if i < 1 else 0), 21.4 + i * 5.8), 28) for i in range(4)]))
    bevel(w, 0.6, 2, 25); w = cut(w, prism(rnd(rect(0, 135, 24.8, 77.4), 2.6), 'z', -20, 90), loft([[(u, v, z) for u, v in rect(0, 135 + d, a, b, 3)] for z, a, b, d in ((24, 24.4, 77.0, 0), (0, 36, 88, 1))]), box((0, 92, 60), (17, 14, 30)))
    bevel_at(w, .45, lambda x, y, z: z < 17 and abs(x) < 18.2 and 90.6 < y < 180); inn = part(w, lambda c, n: (abs(c.x) < 12.6 and 96 < c.y < 174) or c.z > 64.6); wl = m.add('body', w, 'anodised_grey', wear=0.85, dens=0.85, label='well'); m.add('body', inn, 'anodised_grey', wear=1.0, tp=False, dens=0.25, label='well_in')
    # fence round the magazine release, bosses of the bolt catch
    f = cut(prism(rect(104, 42, 23, 18, 5.5), 'x', 13, 18.4), prism(rect(104, 42, 15.2, 10.4, 4), 'x', 0, 30)); m.add('body', bevel(f, .8, 3), 'anodised_grey', wear=1.1, label='fence')
    m.add('body', join([bevel(cyl(y - 2.8, y + 2.8, 3.6, 'y', (-15.6, 0, 55.4), 22), .5, 2) for y in (76.4, 89.6)]), 'anodised_grey', wear=1.1, label='catch_boss'); m.add('body', rod([(-15.6, 73, 55.4), (-15.6, 93, 55.4)], 1.4, 20), 'steel', brush='ry', label='catch_rod')
    # trigger guard: wide, squared bow, one piece with the receiver
    g = band(smooth2([(95.6, 27), (94, 12), (88.6, 1.6), (76, -2.6), (56, -3.0), (43, .6), (34.6, 10), (30.4, 23), (29, 35)], 5), 3.3); m.add('body', bevel(prism(g, 'x', -6.6, 6.6), 1.0, 3, 50), 'anodised_grey', wear=1.1, label='guard')
    for y, z, h in ((-25, 56, W), (178, 56.6, 16.4)):
        for s in (-1, 1):
            k = orient(lathe([(-1, 0), (-1, 4.5), (.7, 4.5), (1.5, 3.8), (1.5, 2.7), (.8, 2.2), (.8, 0)], 28, axis='z'), (s * h, y, z), (s, 0, 0)); m.add('body', k, 'steel_dark', wear=1.1, brush='rx', twin='takedown', dens=1.2, label='takedown')
    for y, z in ((52, 45), (67.5, 52)):
        for s in (-1, 1): m.add('body', pin((s * W, y, z), (s, 0, 0), 2.6, .5, n=22), 'steel_dark', twin='pin2', brush='rx', dens=1.2, label='trigger_pin')
    for s in (-1, 1): m.add('body', cup((s * 17.8, -43.4, 70.5), (s, 0, 0), 6.2, 4.7, 5.0), 'steel_dark', twin='qd', dens=1.1, label='qd')
    # end plate stays when the stock is changed
    e = prism(rnd([(-16, 60), (-18.6, 72), (-18.6, 94), (-14, 101.6), (14, 101.6), (18.6, 94), (18.6, 72), (16, 60)], [4, 5, 5, 4, 4, 5, 5, 4]), 'y', PLATE, TOWER[0] + .5); m.add('body', bevel(e, .7, 2), 'phosphate', wear=1.2, label='endplate')
    # marks
    k = 16.4; m.mark(marks.text('MARDER 308', 5.6, 0.10), (-k, 141.5, 57), (-1, 0, 0), kind='engrave', depth=.24, color=(.022, .022, .023), on=wl); m.mark(marks.crystal(10.5), (-17.9, 152, 36), (-1, 0, 0), depth=.24, on=wl); m.mark(marks.text('ARA  M3-000817', 2.8), (-W, 58, 37.8), (-1, 0, 0), kind='engrave', depth=.16, color=(.30, .29, .27), on=l)
    m.mark(marks.text('MARDER 308', 4.6, .10), (17.9, 150, 40.4), (1, 0, 0), kind='engrave', depth=.2, on=wl); m.mark(marks.text('M3-000817', 2.6), (17.9, 150, 32.6), (1, 0, 0), kind='engrave', depth=.14, on=wl)
    for s in (-1, 1):
        for q, y, z, c in (('one', 44.0 if s < 0 else 40.4, 50, (.60, .03, .014)), ('safe', -1.6, 50, CREAM)): m.mark(marks.symbol(q, 4.8), (s * W, y, z), (s, 0, 0), depth=.18, color=c, on=l)
def controls(m):
    # selector on both sides, lever forward: ready to fire; 180 degrees back: safe
    m.node('safety', (0, 20, 50), 'body', moves=True)
    for s in (-1, 1):
        ln = 17 if s < 0 else 13.4; M_ = Matrix(((0, 0, s, s * W), (0, 1, 0, 20), (1, 0, 0, 50), (0, 0, 0, 1))); up_ = lambda o: (move(o, M_), o.data.flip_normals() if M_.to_3x3().determinant() < 0 else None)[0]     # drawn with the lever along +v, thickness away from the gun
        m.add('safety', up_(lathe([(-1, 0), (-1, 7), (2.4, 7), (3.4, 6), (3.4, 0)], 32, axis='z', r=.4, rn=2)), 'phosphate', wear=1.3, dens=1.3, brush='rx', label='selhub')
        lv = loft([[(u * k, v, z) for u, v in rnd([(-4.6, -4), (-3.4, 6), (-3.0, ln - 5), (-4.2, ln - 1), (-2.4, ln + 1), (2.4, ln + 1), (4.2, ln - 1), (3.0, ln - 5), (3.4, 6), (4.6, -4)], 1.3, 3)] for z, k in ((.6, 1), (3.2, 1), (5.2, .82))]); lv = cut(lv, turn(box((0, 4, 8.6), (30, 60, 6)), 'X', 6, (0, 6, 5))); bevel(lv, .5, 2)
        lv = cut(lv, join([box((0, ln - 1.4 - i * 2.2, 5.9), (14, 1.0, 2.2)) for i in range(4)])); m.add('safety', up_(lv), 'phosphate', wear=1.4, dens=1.35, label='selector'); m.add('safety', screw((s * (W + 4.2), 20, 50), (s, 0, 0), 2.4, .5, 'torx', 'button', 22), 'steel', twin='selscrew', dens=1.2, tp=False, label='selscrew')
    # bolt catch: tall paddle with a round lower lobe
    m.node('catch', (-15.6, 83, 55.4), 'body', moves=True)
    p = loft([[(x, y, z) for y, x in rnd([(83 - w, x0), (83 + w, x0), (83 + w, x1), (83 - w, x1)], 1.0, 3)] for z, w, x0, x1 in ((39.6, 4.6, -20.0, -16.4), (41, 6.6, -20.6, -15.8), (45, 7.0, -20.0, -15.4), (49, 4.8, -18.8, -14.8), (55.4, 3.5, -19.4, -13.6), (60, 3.6, -19.6, -14.6), (64, 6.2, -21.0, -16.6), (75, 7.6, -22.4, -18.6), (76.6, 6.6, -22.2, -19))]); bevel(p, .45, 2, 30)
    p = cut(p, join([box((-23, 83, 65.6 + i * 2.3), (3.2, 24, 1.05)) for i in range(4)]), join([box((-21, 83, 41.8 + i * 2.3), (2.4, 24, 1.05)) for i in range(2)])); m.add('catch', p, 'phosphate', wear=1.5, dens=1.35, label='boltcatch')
    # magazine release: button on the right, paddle on the left
    m.node('release', (0, 104, 42), 'body', moves=True)
    b = prism(rect(104, 42, 13.8, 9.4, 3.4), 'x', 13, 20.2); b = cut(b, join([box((20.4, 104 - 4.8 + i * 2.4, 42), (1.6, 1.05, 14)) for i in range(5)])); m.add('release', bevel(b, .45, 2), 'phosphate', wear=1.5, dens=1.3, label='magrelease')
    q = prism(rnd([(97, 36), (108, 36), (111, 40), (111, 45), (106, 48), (97, 46)], 2), 'x', -20.6, -13); q = cut(q, join([box((-20.8, 100 + i * 2.4, 42), (1.6, 1.05, 16)) for i in range(4)])); m.add('release', bevel(q, .45, 2), 'phosphate', wear=1.5, dens=1.3, label='magrelease_l')
    m.node('trigger', (0, 52, 45), 'body'); t = trigger((0, 54.5, 44), 7.6, 34.5, 5.5, 5.6, 'flat'); m.add('trigger', t, 'steel_dark', wear=1.2, dens=1.2, brush='x', label='trigger')
