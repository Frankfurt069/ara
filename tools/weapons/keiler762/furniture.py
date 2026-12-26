"""Keiler 762: walnut stock, polymer grip, pressed steel magazine."""
from kit import *
from dims import *
L, R = (-1, 0, 0), (1, 0, 0)
def grip_(m):
    S = [((0, -7, 36), 27.0, 50, 0), ((0, -6.4, 31), 26.6, 45, -4), ((0, -4.4, 23), 26.4, 39.6, -11), ((0, -3.2, 10), 27.4, 36.4, -17), ((0, -5.8, -6), 29.0, 35.8, -20), ((0, -11.6, -24), 29.2, 35.4, -21), ((0, -18.2, -42), 28.6, 35.6, -20), ((0, -24.2, -58), 29.0, 38.0, -15), ((0, -27.8, -70), 30.0, 41.4, -8), ((0, -28.8, -76), 30.0, 42, -3)]
    g = m.add('body', grip(S, 44), 'polymer', color=POLY, wear=.95, dens=.9, dirt=.8, label='grip'); a = rnd([(-19, 21), (10, 23), (12.5, 8), (8.4, -10), (1.4, -30), (-6.5, -52), (-14, -62), (-36, -60), (-31, -44), (-26, -26), (-21.6, -8)], 5)
    for s in (-1, 1): g.pattern('checker', a, 'x', pitch=2.0, depth=.42, border=1.2, side=s)
    g.pattern('ribs', [(-7.6, 12), (7.6, 12), (7.6, -54), (-7.6, -54)], 'y', pitch=3.4, depth=.45, side=1); g.pattern('ribs', [(-8.4, 10), (8.4, 10), (8.4, -58), (-8.4, -58)], 'y', pitch=3.4, depth=.4, side=-1)
    m.add('body', bevel(prism(superellipse(0, -29.2, 31.4, 43.4, 2.6, 48), 'z', -79.6, -75.4), 1.1, 3, 50), 'polymer', color=POLY, wear=1.2, label='gripfloor'); m.add('body', lathe([(-80, 0), (-80, 5.6), (-79.2, 6.2), (-79, 6.2), (-79, 0)], 36, (0, -29.2, 0), 'z', r=.2), 'steel_dark', tp=False, brush='rz'); m.add('body', screw((0, -29.2, -79.8), (0, 0, -1), 4.4, 1.4, 'slot', 'button'), 'steel', tp=False, wear=1.2); m.mark(marks.crystal(7), (0, -41.5, -79.6), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.3)
def wd(y): return 7.0 if y > -98 else max(.8, math.sqrt(max(0, 49 - ((-98 - y) / 9.6 * 7) ** 2)))      # half width of the tang
def tang(g, y0):
    h = [(wd(-98 - 9.6 * math.sin(i * PI / 24)) + g, -98 - (9.6 + g) * math.sin(i * PI / 24)) for i in range(12)] + [(.4, -107.6 - g)]; return [(7 + g, y0)] + h + [(-x, y) for x, y in h[::-1]] + [(-7 - g, y0)]
def sec(y, w, zt, zb, p=2.7, n=48): return [(x, y, z) for x, z in superellipse(0, (zt + zb) / 2, w, zt - zb, p, n)]
def stock(m):
    """Oiled walnut with a straight comb, sling slot with steel lining, steel tang, ribbed pad."""
    N = 'std_stock'; m.node(N, (0, RECV[0], B), 'body', moves=False); y0 = RECV[0] - .5
    K = [(y0, 32.6, 82.4, 33.4, 5.5), (-72, 32.8, 82.0, 33.0, 5.0), (-84, 32.0, 80.4, 32.4, 4.0), (-104, 30.4, 77.0, 31.4, 3.1), (-128, 31.0, 74.8, 25.4, 2.8), (-160, 33.0, 73.0, 11.0, 2.8), (-200, 34.6, 71.0, -8.0, 2.9), (-240, 35.6, 69.0, -28.6, 3.0), (-262, 36.0, 67.8, -40.4, 3.1)]
    c = [smooth2([(k[0], k[i]) for k in K], 5) for i in range(1, 5)]; o = loft([sec(c[0][i][0], c[0][i][1], c[1][i][1], c[2][i][1], c[3][i][1]) for i in range(len(c[0]))]); bevel(o, .8, 3, 55)
    slot_ = prism(slant(0, 0, 8.4, 40, 0, 4.1, 7), 'x', -40, 40); slot_ = move(turn(slot_, 'X', 12), (0, -226, 22)); o = cut(o, slot_, prism(tang(.22, y0 + 9), 'z', 75.6, 100)); bevel_at(o, 1.3, lambda x, y, z: abs(x) > 12 and -236 < y < -214 and -4 < z < 48, 3, 50); m.add(N, o, 'wood', color=WOOD, rough=.12, wear=1.0, dens=.68, label='stock')
    # lining of the sling slot
    ring = lambda k, n=7: slant(0, 0, 8.4 - 2 * k, 40 - 2 * k, 0, max(.5, 4.1 - k), n); ln = loft([[(x, u, v) for u, v in ring(k)] for x, k in ((-15.4, -.1), (15.4, -.1), (15.4, 1.1), (-15.4, 1.1))], closed=True, breaks=(1, 2, 3)); m.add(N, move(turn(bevel(ln, .3, 2, 50), 'X', 12), (0, -226, 22)), 'steel_dark', wear=1.2, dens=.7, label='lining')
    # tang: strap from the receiver on the wrist with two wood screws
    T = smooth2([(-58, 82.7), (-70, 82.5), (-84, 80.9), (-100, 78.1), (-107.6, 76.7)], 6); t = loft([[(-wd(y), y, z - 5), (wd(y), y, z - 5), (wd(y), y, z - .3), (wd(y) * .55, y, z + .25), (-wd(y) * .55, y, z + .25), (-wd(y), y, z - .3)] for y, z in T], strip=False); m.add(N, bevel(t, .45, 2, 40), 'phosphate', wear=1.5, dens=1.25, label='tang')
    for y, z in ((-75, 82.1), (-96, 78.9)): m.add(N, screw((0, y, z), (0, .13, 1), 4.0, 1.1, 'slot', 'button'), 'steel', wear=1.3, dens=1.2, twin='tangscrew')
    # steel plate and rubber pad
    e = lambda g, y: [(x * (36.0 + g) / 36.0, y, 13.7 + (z - 13.7) * (108.2 + g) / 108.2) for x, _, z in sec(0, 36.0, 67.8, -40.4, 3.1, 48)]; m.add(N, loft([e(-.6, -261), e(.5, -261.4), e(.5, -264.2), e(-.6, -264.6)]), 'phosphate', wear=1.2, dens=.55, label='buttplate')
    pd = loft([e(-.4, -264.3), e(.5, -265.2), e(.6, -272), e(-1.2, -276.6), e(-5, -278.4), e(-12, -279)]); pd = cut(pd, join([move(turn(prism(rect(-269, 0, 2.6, 40, 1.2), 'x', s * 10, s * 30), 'X', 0), (0, 0, z)) for s in (-1, 1) for z in (-14, 13, 40)] if False else [prism(rect(-269.6, -26 + i * 11.4, 3.4, 7.4, 1.6, 3), 'x', s * 14.2, s * 30) for s in (-1, 1) for i in range(8)])); p = m.add(N, bevel(pd, .35, 1, 45), 'rubber', dens=.75, wear=1.1, label='pad'); p.pattern('ribs', [(-14, 60), (14, 60), (14, -34), (-14, -34)], 'y', pitch=4, depth=.7, side=-1)
    m.add(N, rivet((-17.4, -112, 50), L, 0.1, 0) if False else lathe([(-250, 0), (-250, 3.6), (-247, 3.6), (-247, 0)], 24, (0, 0, -31.6), r=.3), 'steel_dark', tp=False, label='swivelbase') if False else None
    m.mark(marks.crystal(13, .03), (-17.2, -178, 42), L, depth=.35)
    m.mark(marks.text('K7', 5.2, .1), (17.2, -180, 40), R, depth=.3)
# ---------------------------------------------------------------- magazine
Z0, RAD, YM = 32.0, 238.0, 124.0       # straight down to Z0, then a curve of this radius
def at(s, top=72.0):
    """s = way down from the top edge. Returns y, z of the middle line and the lean."""
    if s < top - Z0: return YM, top - s, 0.0
    a = (s - (top - Z0)) / RAD; return YM + RAD * (1 - math.cos(a)), Z0 - RAD * math.sin(a), a
def loc(s, u, off=0.0): y, z, a = at(s + off); return y + u * math.cos(a), z + u * math.sin(a)             # u = forward from the middle line
def magazine(m, length=246.0, node='std_magazine'):
    if 'magazine' not in m.files[m._file]['nodes']: m.node('magazine', MAG, 'body')
    m.node(node, MAG, 'magazine'); half = [(0, -33.2), (8.4, -33.2), (8.8, -26.4), (12.9, -25.0), (12.9, 21.4), (11.0, 23.2), (11.0, 31.4), (9.6, 33.0), (0, 33.0)]; out = flat(half, [0, 1.6, 1.0, 1.4, 1.2, 1.0, 1.8, 1.4, 0], 3)
    ring = lambda s, k=1, g=0: [(x * k, *loc(s, u + (g if u > 0 else -g))) for x, u in out]; n = 30; o = loft([ring(5.6)] + [ring(s) for s in linspace(38, length, n)]); o = cut(o, prism(rnd([(YM - 28.4, 44), (YM + 30, 44), (YM + 30, 80), (YM - 28.4, 80)], 2), 'x', -10.4, 10.4), prism(rnd([(YM + 16, 80), (YM + 20, 60), (YM + 40, 60), (YM + 40, 80)], 2), 'x', -30, 30))
    o = bevel(o, .4, 2, 45); o, q = part(o, lambda c, n: c.z > 34); m.add(node, q, 'phosphate', wear=1.2, dens=.5, brush='z', label='magtop'); b = m.add(node, o, 'phosphate', wear=1.45, dens=.8, label='magbody'); b.pattern
    # pressed ribs across the sides, long bead along the front edge
    def bar(s, u0, u1, h, sx):
        pts = [loc(s, u0, -h / 2), loc(s, u1, -h / 2), loc(s, u1, h / 2), loc(s, u0, h / 2)]; return prism(rnd(pts, h * .48, 6), 'x', sx * 11.6, sx * 14.2)
    ribs = [s for s in linspace(74, length - 20, 9)]
    for sx in (-1, 1): m.add(node, bevel(join([bar(s, -20.5, 17.0, 6.6, sx) for s in ribs]), 1.15, 3, 45), 'phosphate', wear=1.6, dens=1.0, label='magribs')
    sp = [m.add(node, bevel(prism(band([loc(s, u) for s in linspace(58, length - 6, 26)], 1.7), 'x', sx * 10.2, sx * (11.75 if u > 0 else 9.4)), .5, 2, 45), 'phosphate', wear=1.1, dens=.9, label='magbead') for sx in (-1, 1) for u in (27.2,)]
    for sx in (-1, 1):                                                                      # spot welds of the two halves on the spine
        for s in linspace(66, length - 16, 8): y, z = loc(s, -29.8); m.add(node, orient(lathe([(-.3, 1.9), (.1, 1.7), (.25, 1.2), (.05, .6), (0, 0)], 12, axis='z'), (sx * 8.55, y, z), (sx, 0, 0)), 'phosphate', wear=1.2, twin='spot', tp=False)
    # locking lug at the back, floor plate with button
    y, z = loc(46, -33); m.add(node, bevel(prism(rnd([(y + 3, z + 7), (y - 4.6, z + 7), (y - 5.4, z + 2), (y - 3.6, z - 3), (y + 3, z - 7)], [0, 1, 1.4, 3, 0]), 'x', -5.4, 5.4), .5, 2), 'steel_dark', wear=1.6, dens=1.1, label='maglug')
    fo = flat([(0, -34.8), (9.8, -34.8), (14.3, -27.4), (14.3, 24.2), (11.6, 34.6), (0, 34.6)], [0, 3, 3, 4, 3, 0], 5); rg = lambda s, k: [(x * k, *loc(s, u * k)) for x, u in fo]; f = loft([rg(length - 3.4, .985), rg(length - 2.8, 1), rg(length + 1.0, 1), rg(length + 2.2, .975)]); fl = m.add(node, bevel(f, .4, 2, 40), 'phosphate', wear=1.5, dens=1.0, label='floor')
    y, z, a = at(length + 2); d = (0, math.sin(a), -math.cos(a)); m.add(node, orient(lathe([(-1, 0), (-1, 4), (.5, 4), (1.2, 3.2), (1.2, 0)], 32, axis='z', r=.3), (0, y, z), d), 'steel_dark', brush='rz', tp=False, wear=1.4, label='floorbutton'); y, z = loc(length + 2.2, 19); m.mark(marks.crystal(8), (0, y, z), d, (0, 1, 0), depth=.2, on=fl)
    # lips and the two uppermost rounds
    for sx in (-1, 1): m.add(node, bevel(prism(rnd([(sx * 11.6, 50), (sx * 11.6, 62.6), (sx * 9.2, 65.2), (sx * 4.9, 65.9), (sx * 4.6, 64.7), (sx * 8.4, 63.6), (sx * 9.9, 61.2), (sx * 9.9, 50)], [0, 3, 2, .3, .3, 1.5, 2, 0], 4), 'y', YM - 27.6, YM + 14), .3, 2, 45), 'phosphate', wear=1.7, dens=1.0, label='lips')
    for i, (x, z) in enumerate(((3.2, 57.2), (-3.9, 48.6))):
        ca, bu, pr = cartridge('762x39', (x, YM - 27, z), (0, 1, .035), 28)
        for q, mt in ((ca, 'brass'), (bu, 'copper'), (pr, 'brass')): m.add(node, q, mt, brush='ry', tp=False, dens=.8, twin=f'round{mt}{q is pr}', label='round')
    for t, s in (('30', 52), ('20', ribs[3] - (ribs[1] - ribs[0]) / 2), ('10', ribs[6] - (ribs[1] - ribs[0]) / 2)): y, z = loc(s, 0); a = at(s)[2]; m.mark(marks.text(t, 3.0), (-12.9, y, z), L, (0, -math.sin(a), math.cos(a)), depth=.16, color=(.42, .40, .35), on=b)
