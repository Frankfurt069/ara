"""Own bipod as part file parts/zweibein: clamps on the lower rail, legs folded forward under the gas block. Origin = sock_under."""
from kit import *
from dims import *
def build(m):
    m.file('parts/zweibein'); m.node('housing'); hy, hz, hx = 36.0, -14.5, 17.0
    o = prism(rnd([(-22, -1), (22, -1), (24, -4), (46, -6), (46, -20), (41, -23.4), (28, -23.4), (20, -14.6), (-18, -14.6), (-22, -11)], [1, 1, 2, 3, 6, 4, 4, 6, 4, 3], 5), 'x', -9.6, 9.6); o = union(o, prism(rnd([(-22, -.6), (22, -.6), (22, -10), (18, -13), (-18, -13), (-22, -10)], [.5, .5, 1, 3, 3, 1]), 'x', -14.4, 14.4))
    o = cut(o, join([prism(rnd([(-14 + i * 11, -4.4), (-7 + i * 11, -4.4), (-7 + i * 11, -10), (-14 + i * 11, -10)], 1.6), 'x', s * 12.8, s * 20) for s in (-1, 1) for i in range(3)])); m.add('housing', bevel(o, .7, 2), 'anodised', wear=1.3, dens=.6, label='bipod_block')
    for s in (-1, 1): m.add('housing', bevel(prism(rnd([(s * 10.9, -4), (s * 15.2, -4), (s * 15.2, 5.4), (s * 12.6, 8), (s * 8.6, 8), (s * 8.6, 6.4), (s * 11.0, 3.6)], .5), 'y', -20, 20), .5, 2), 'anodised', wear=1.3, dens=.6, label='bipod_jaw')
    m.add('housing', knurl((-14.6, 0, -5.6), (-1, 0, 0), 7.2, 8.0, 1.9, .5, 1.0), 'anodised', wear=1.5, dens=.7, label='bipod_screw'); m.add('housing', nut((14.4, 0, -5.6), (1, 0, 0), 5.2, 3.6), 'steel_dark', wear=1.3, dens=.6, tp=False, label='bipod_nut')
    m.add('housing', cyl(-hx - 8, hx + 8, 3.0, 'x', (0, hy, hz), 24, .4), 'steel', wear=1.3, dens=.6, brush='rx', label='bipod_axis')
    for s, n in ((-1, 'leg_l'), (1, 'leg_r')):
        m.node(n, (s * hx, hy, hz), 'housing', moves=True); n = n.replace('leg', 'strut'); m.node(n, (s * hx, hy, hz), n.replace('strut', 'leg'), moves=True); x = s * hx; at = (x, 0, hz)
        e = union(cyl(x - 6.6, x + 6.6, 8.6, 'x', (0, hy, hz), 40), prism(rnd([(hy - 3, hz - 6.4), (hy + 22, hz - 6.4), (hy + 22, hz + 6.4), (hy - 3, hz + 6.4)], 1), 'x', x - 5.6, x + 5.6)); m.add(n, bevel(e, .5, 2, 40), 'anodised', wear=1.4, dens=.6, label='leg_eye')
        m.add(n, lathe([(hy + 14, 0), (hy + 14, 7.0), (hy + 104, 7.0), (hy + 104, 0)], 32, at, r=[0, .6, .6, 0]), 'anodised', wear=1.2, dens=.6, brush='ry', twin='legtube', label='leg_tube')
        m.add(n, knurl((x, hy + 98, hz), (0, 1, 0), 8.8, 13, 1.7, .5, 1.2, 'straight'), 'anodised', wear=1.5, dens=.7, twin='legring', label='leg_ring')
        pr = [(hy + 100, 0), (hy + 100, 5.0)]
        for i in range(5): c = hy + 122 + i * 13; pr += [(c, 5.0), (c + .8, 4.2), (c + 3.4, 4.2), (c + 4.2, 5.0)]
        m.add(n, lathe(pr + [(hy + 190, 5.0), (hy + 190, 0)], 30, at), 'steel', wear=1.2, dens=.6, brush='ry', twin='leginner', label='leg_inner')
        m.add(n, lathe([(hy + 184, 0), (hy + 184, 5.6), (hy + 188, 7.4), (hy + 193, 8.0), (hy + 194, 7.3), (hy + 196, 7.3), (hy + 197, 8.4), (hy + 200, 8.6), (hy + 201, 7.8), (hy + 203, 7.8), (hy + 204, 8.7), (hy + 208, 8.2), (hy + 211, 5.4), (hy + 211.6, 0)], 28, at, r=.5, rn=2), 'rubber', color=BLK, wear=.9, dens=.6, twin='legfoot', label='leg_foot')
        m.add(n, stud((x + s * 6.6, hy, hz), (s, 0, 0), 3.4, 1.0), 'steel_dark', wear=1.3, dens=.7, tp=False, label='leg_pin'); m.add(n, cyl(5.4, 9.2, 3.2, 'z', (x, hy + 16, hz), 24, .5), 'steel_dark', wear=1.4, dens=.7, tp=False, twin='legbtn', label='leg_button')
    m.file('amboss6')
