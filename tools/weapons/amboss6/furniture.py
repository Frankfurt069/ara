"""Pistol grip and stock."""
from kit import *
from dims import *
def grip_(m):
    S = [((0, 3, 37.0), 25, 54, 2), ((0, 4.6, 30), 26, 48, -5), ((0, 4.6, 21), 27.4, 42, -12), ((0, 1.8, 7), 29.4, 38.4, -17), ((0, -3.2, -9), 30.6, 38.6, -19), ((0, -9.4, -27), 29.8, 37.4, -19), ((0, -15.4, -45), 29.4, 38.4, -18), ((0, -20.6, -62), 31, 42, -13), ((0, -23.2, -75), 32.2, 45, -7), ((0, -23.8, -81), 31.8, 45, -3)]
    g = m.add('body', grip(S, 40), 'polymer', color=GREENP, wear=1.0, dens=.8, label='grip')
    big = [((0, c[1] - .8, c[2]), w + 1.3, d + 1.8, t) for (c, w, d, t) in S]; line = [(-80, 60), (-20, 60), (-19, 26), (-13, 8), (-16, -9), (-22, -27), (-28, -45), (-34, -60), (-38, -71), (-80, -71)]
    b = bevel(cut(grip(big, 48), prism(rnd(line, [0, 0, 14, 14, 20, 20, 20, 8, 3, 0]), 'x', -30, 30), op='INTERSECT'), .6, 3, 40); m.add('body', b, 'rubber', color=BLK, wear=.7, dens=.9, label='backstrap').pattern('cubes', None, 'x', pitch=3.0, depth=.3)
    side = [(-8, 21), (14, 21), (20, 12), (13.6, -9), (4.6, -31), (-3, -60), (-19, -65), (-31, -61), (-25, -46), (-18, -28), (-12, -9), (-8.6, 7)]
    for s in (-1, 1): g.pattern('checker', rnd(side, 4), 'x', pitch=1.7, depth=.34, border=1.1, side=s)
    m.add('body', bevel(prism(superellipse(0, -24.2, 30.6, 43.4, 2.6, 40), 'z', -84.6, -80.4), .8, 2), 'rubber', color=BLK, wear=.9, dens=.8, label='grip_floor'); m.mark(marks.crystal(10), (0, -24, -84.6), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.35)
def sliced(o, ys):
    """Extra edges across the length, so that bending follows the curve instead of the few points of the outline."""
    import bmesh; bm = bmesh.new(); bm.from_mesh(o.data)
    for y in ys: bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, y, 0), plane_no=(0, 1, 0))
    bm.to_mesh(o.data); bm.free()
def stock(m):
    m.node('std_stock', (0, PLATE, 72), 'body')
    m.add('std_stock', plate([(-20.6, 50), (-15, 45), (15, 45), (20.6, 50), (20.6, 93), (15.4, 98.6), (-15.4, 98.6), (-20.6, 93)], 'y', -80, PLATE - .3, .9, 2, corner=3), 'phosphate', wear=1.3, dens=1.0, label='stock_flange')
    for s in (-1, 1): m.add('std_stock', screw((s * 20.6, -73, 60), (s, 0, 0), 3.4, 1.4, 'torx', 'cap', 24), 'steel_dark', wear=1.2, dens=1.1, twin='flscrew', label='flange_screw'); m.add('std_stock', screw((s * 20.6, -73, 84), (s, 0, 0), 3.4, 1.4, 'torx', 'cap', 24), 'steel_dark', wear=1.2, dens=1.1, twin='flscrew', label='flange_screw')
    W = lambda y: 14.8 + 3.4 * max(0, min(1, (-y - 130) / 150)) + 3.0 * max(0, min(1, (y + 108) / 28)) ** 2
    ol = [(-79.6, 47.4), (-79.6, 95.6), (-96, 96.6), (-293, 96.6), (-293, -30), (-270, -30), (-256, -14), (-214, 18), (-160, 41), (-112, 47.4)]
    o = prism(rnd(ol, [0, 0, 20, 2, 3, 6, 30, 40, 40, 16], 8), 'x', -1, 1); sliced(o, (-84, -90, -98, -108, -130, -280)); o = bevel(bend(o, lambda x, y, z: (x * W(y), y, z)), 5.6, 4, 60, only=lambda e: all(-292.5 < v.co.y < -80.4 for v in e.verts))
    win = [(-150, 63), (-262, 63), (-262, 4), (-256, 0), (-246, 6), (-214, 32)]; o = cut(o, prism(rnd(win, [10, 6, 3, 4, 12, 14], 6), 'x', -40, 40))
    o = cut(o, join([prism(rnd([(-92, 58), (-150, 55), (-166, 55), (-140, 66), (-92, 70)], [3, 10, 2, 8, 3]), 'x', s * 12.8, s * 40) for s in (-1, 1)]), join([prism(slant(-276.5, -6 + i * 12, 14, 5.4, 0, 2.6), 'x', s * 16.4, s * 40) for s in (-1, 1) for i in range(5)]))
    bevel_at(o, .6, lambda x, y, z: True, 2, 48); o = cut(o, join([cyl(*sorted((s * (W(-98) - 5.6), s * 30)), 6.1, 'x', (0, -98, 82), 32) for s in (-1, 1)])); k = m.add('std_stock', o, 'polymer', color=GREENP, wear=1.0, dens=.7, label='stock')
    # buffer tube shows in the window, steel strut under it
    m.add('std_stock', cyl(-270, -140, 8.6, 'y', (0, 0, 66.5), 40), 'nitride', brush='ry', wear=.8, dens=.7, label='buffer_tube')
    # cheek pad
    base = rnd([(-14.8, 80), (-16.4, 82), (-15.6, 94), (-9, 102), (9, 102), (15.6, 94), (16.4, 82), (14.8, 80)], [.5, 1, 7, 9, 9, 7, 1, .5], 5); sec = lambda y, k_, zt: [(u * k_ * W(y) / 15, y, 80 + (v - 80) * (zt - 80) / 22) for u, v in base]
    c = loft([sec(-116, .96, 99.0), sec(-118, .99, 100.2), sec(-124, 1.0, 101.2), sec(-190, 1.0, 102), sec(-250, 1.0, 101.6), sec(-256, .99, 100.6), sec(-258, .96, 99.2)]); p = m.add('std_stock', bevel(c, .6, 2, 50), 'rubber', color=BLK, wear=.8, dens=.8, label='cheek'); p.pattern('cubes', rnd([(-9.6, -249), (9.6, -249), (9.6, -121), (-9.6, -121)], 3), 'z', pitch=3.2, depth=.3, border=1.0, side=1)
    for s in (-1, 1): m.add('std_stock', cup((s * (W(-98) + .55), -98, 82), (s, 0, 0)), 'steel_dark', wear=1.2, dens=1.0, twin='qdst', label='qd'); m.add('std_stock', screw((s * W(-282), -282, 84), (s, 0, 0), 3.2, .9, 'torx', 'button', 24), 'steel_dark', wear=1.2, twin='stscrew', tp=False, label='stock_screw')
    m.mark(marks.text('AMBOSS 6', 6, .11), (-W(-206), -206, 72), (-1, 0, 0), kind='engrave', color=BLK, depth=.25, on=k, reach=3); m.mark(marks.text('AMBOSS 6', 6, .11), (W(-206), -206, 72), (1, 0, 0), kind='engrave', color=BLK, depth=.25, on=k, reach=3)
    # rubber butt
    pd = [(-291.6, 97.4), (-291.6, -31), (-304, -34), (-314, -26), (-317, 0), (-318, 45), (-316.6, 78), (-311, 94), (-303, 99)]; q = prism(rnd(pd, [1, 1, 6, 10, 40, 80, 40, 10, 6], 5), 'x', -20, 20); q = bend(q, lambda x, y, z: (x * (.78 + .22 * min(1, max(0, (z + 34) / 70)) ** .8), y, z)); q = bevel(q, 2.0, 3, 40); q = cut(q, join([box((0, -320.5, z), (60, 11, 2.6)) for z in range(-20, 92, 8)])); m.add('std_stock', q, 'rubber', color=BLK, dens=.55, wear=.7, label='pad')
    m.add('std_stock', rod([(-9, -280, -28), (-9, -280, -37), (-6, -280, -40), (6, -280, -40), (9, -280, -37), (9, -280, -28)], 2.0, 14), 'steel_dark', wear=1.3, dens=.6, label='sling_bow')
