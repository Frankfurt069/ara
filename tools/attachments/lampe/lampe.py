"""Waffenlampe: tube light with cooling fins, crenellated bezel and tail switch on a rail mount (fit_rail), and a compact block for pistols (fit_mini)."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def head_(m, H, L, y, r, x, z, s):
    """Bezel, reflector bowl, emitter and front glass. y = front edge."""
    b = lathe([(y - 13, r - 2.2), (y - 13, r), (y - 1, r), (y, r - .8), (y, r - 1.8), (y - 2.4, r - 2.2)], 72, (x, 0, z), closed=True, r=.3); b = cut(b, join([move(turn(prism(rect(0, y, r * .42, 3.4, 1.2, 4), 'z', r * .5, r * 2), 'Y', 60 * k), Matrix.Translation((x, 0, z))) for k in range(6)])); m.add(H, bevel(b, .25, 1, 40, warn=False), 'steel_dark', wear=1.5, dens=1.2, brush='ry', label='bezel' + s)
    m.add(H, lathe([(y - 3, r - 2.3), (y - 6, r - 3.2), (y - 11, r * .55), (y - 14, r * .22), (y - 14, 0)], 56, (x, 0, z)), 'chrome', wear=.2, dens=.9, tp=False, label='reflector' + s); m.add(H, cyl(y - 14.4, y - 13.2, r * .16, 'y', (x, 0, z), 20), 'led_green' if False else 'paint', color=(.8, .62, .12), tp=False, label='chip' + s)
    m.add(L, lens((x, y - 2.6, z), r - 2.1, .5, (0, 1, 0), 48, 3), 'glass')
def build(m):
    s = '_rail'; size(m, s); H = 'housing' + s; L = 'lens' + s; m.node(L, (0, 0, 0), 'fit' + s, moves=True); foot(m, H, -13, 13, 7.0, w=13.6, bolts=(0,), sfx='t'); Z = 21.5
    prof = [(-46, 0), (-46, 10.2), (-44, 11.6), (-31, 11.6), (-30, 10.9), (12, 10.9), (15, 12.6)]; rr = [0, 1, .6, .3, .3, .5, .5]
    for i in range(5): y = 17 + i * 3.6; prof += [(y, 14.6), (y + 1.8, 14.6), (y + 1.9, 12.4), (y + 3.5, 12.4)]; rr += [.3, .3, 0, 0]
    t = m.add(H, lathe(prof + [(36, 15.4), (44, 15.6), (44, 11)], 80, (0, 0, Z), r=rr + [.6, .3, 0], rn=2), 'anodised', wear=1.25, brush='ry', label='tube'); head_(m, H, L, 55, 16.4, 0, Z, s); m.node('beam' + s, (0, 55, Z), 'fit' + s)
    k = union(cyl(-11, 11, 13.2, 'y', (0, 0, Z), 56), prism(rnd([(-11.4, 6.4), (-9, Z - 6), (9, Z - 6), (11.4, 6.4)], .1), 'y', -11, 11)); k = cut(k, cyl(-20, 20, 10.85, 'y', (0, 0, Z), 56), box((0, 0, Z + 12), (2.2, 40, 8))); m.add(H, bevel(k, .45, 2), 'anodised', wear=1.3, label='ring')
    for y in (-5.5, 5.5): m.add(H, screw((12.4, y, Z + 5), (1, 0, .35), 2.3, 1.1, 'torx'), 'steel', wear=1.3, dens=1.2, tp=False, twin='rs')
    m.add(H, knurl((0, -31.4, Z), (0, -1, 0), 12.1, 11.6, 1.8, .5, 1), 'anodised', wear=1.6, dens=1.1, label='tailcap'); m.add(H, lathe([(-50, 0), (-49.6, 5.6), (-48, 7.2), (-45, 7.2), (-45, 0)], 40, (0, 0, Z), r=[0, 1, 1, 0, 0]), 'rubber', wear=1.2, label='button')
    m.mark(marks.text('W-900', 3), (0, -21, Z + 10.9), (0, 0, 1), up=(1, 0, 0), kind='laser', on=t, wrap=10.9); m.mark(marks.crystal(5), (-10.9, -21, Z), (-1, 0, 0), kind='laser', on=t, wrap=10.9)
    s = '_mini'; size(m, s); H = 'housing' + s; L = 'lens' + s; m.node(L, (0, 0, 0), 'fit' + s, moves=True); foot(below(m), H, -13, 13, 5.0, w=12.8, bolts=(1,), lever=False, sfx='k'); Z = -17.0
    o = loft([[(x, y, z) for x, z in superellipse(0, zc, w, h, p, 56)] for y, w, h, zc, p in ((-22, 21, 13, -11, 4), (-20, 23.4, 16, -12, 4), (-4, 24, 20, -14, 4), (4, 24, 22, -15.4, 3), (10, 25, 24.6, Z, 2.3), (22, 25.2, 25.2, Z, 2))]); p = m.add(H, bevel(o, .4, 2, 50, warn=False), 'polymer', wear=1.2, dens=1.1, label='shell')
    for i in range(3): m.add(H, lathe([(9 + i * 3.6, 11), (9 + i * 3.6, 13.5), (10.8 + i * 3.6, 13.5), (10.8 + i * 3.6, 11)], 64, (0, 0, Z), closed=True, r=.3), 'anodised', wear=1.4, tp=False, label='fin')
    head_(m, H, L, 33, 13.8, 0, Z, s); m.node('beam' + s, (0, 33, Z), 'fit' + s)
    for sx in (-1, 1): m.add(H, bevel(prism(rnd([(-24, -7), (-17, -7), (-16, -15), (-22, -16)], 1.5), 'x', *sorted((sx * 8, sx * 14.6))), .7, 2), 'rubber', wear=1.4, dens=1.2, label='paddle')
    m.mark(marks.text('W-300', 2.6), (-12.0, -8, -13.4), (-1, 0, 0), kind='print', color=IVORY, on=p); m.mark(marks.text('W-300', 2.6), (12.0, -8, -13.4), (1, 0, 0), kind='print', color=IVORY, on=p)
M = model('lampe', 7)
if __name__ == '__main__': M.run(build)
