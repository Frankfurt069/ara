"""Zweibein: clamp with lever, swivel head, two telescoping legs with springs, notches and rubber feet, folded forward."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def leg(m, s):
    N = 'leg_l' if s < 0 else 'leg_r'; X = s * 17.5; Z = -19.0; m.node(N, (X, 0, Z), moves=True)
    m.add(N, bevel(union(cyl(-6.2, 6.2, 8.2, 'x', (X, 0, Z), 40), box((X, 11, Z), (12, 18, 14.4), 2)), .5, 2), 'anodised', wear=1.4, label='knuckle')
    m.add(N, lathe([(17, 0), (17, 7.0), (19, 7.6), (24, 7.6), (25, 6.6), (92, 6.6), (93, 7.8), (104, 7.8), (105.5, 6.6), (105.5, 0)], 48, (X, 0, Z), r=.4, wob=lambda i, n, al: -.55 if 26 < al < 91 and (i // 3) % 4 == 0 else 0), 'anodised', wear=1.25, dens=1.1, label='tube')
    m.add(N, gear((X, 93.5, Z), (0, 1, 0), 8.6, 7.4, 20, .6, .2, bore=6), 'phosphate', wear=1.6, dens=1.1, tp=False, label='lockring')
    t = [(104, 0), (104, 4.7)]
    for i in range(6): y = 112 + i * 9; t += [(y - 1.4, 4.7), (y - .9, 3.9), (y + .9, 3.9), (y + 1.4, 4.7)]
    m.add(N, lathe(t + [(171, 4.7), (171, 0)], 40, (X, 0, Z), r=.15, rn=1), 'steel', wear=1.2, brush='ry', label='rod')
    m.add(N, lathe([(168, 0), (168, 6.4), (171, 7.2), (175, 7.2), (177, 8.8), (186, 9.2), (190, 7.6), (191, 0)], 48, (X, 0, Z), r=[0, .5, .5, .6, 1, 1.5, 1.5, 0]), 'rubber', wear=1.3, label='foot'); m.add(N, gear((X, 178.4, Z), (0, 1, 0), 9.7, 7, 14, 1.0, .3, bore=5), 'rubber', wear=1.2, tp=False, label='tread')
    m.add(N, screw((X + s * 6.1, 0, Z), (s, 0, 0), 4.6, 1.4, 'torx', 'button'), 'steel_dark', wear=1.4, dens=1.2, tp=False)
    m.add(N, bevel(box((X, 21, Z - 7.6), (5, 9, 4), 1), .5, 2), 'steel_dark', wear=1.5, tp=False, label='release')
def build(m):
    m.node('housing', moves=True); H = 'housing'; u = below(m); foot(u, H, -18, 18, 7.6, w=14, bolts=(0,), sfx='z')
    u.add(H, orient(lathe([(0, 0), (0, 13), (3, 13), (4, 12), (4, 0)], 56, axis='z', r=.4), (0, 0, 6.8), (0, 0, 1)), 'phosphate', wear=1.3, label='swivel')
    b = prism(rnd([(-9, 10), (9, 10), (10.8, 14), (10.8, 26), (6, 30), (-6, 30), (-10.8, 26), (-10.8, 14)], 1.6), 'y', -13, 13); b = cut(b, prism(rect(0, 20, 13, 8, 2), 'x', -30, 30)) ; k = u.add(H, bevel(b, .7, 2), 'anodised', wear=1.3, label='head')
    m.add(H, cyl(-18, 18, 4.4, 'x', (0, 0, -19), 32, .4), 'steel', brush='rx', wear=1.2, label='axle')
    m.add(H, spring((0, -10.5, -13), (0, -10.5, -28), 3.4, .7, 7), 'steel', dens=.6, tp=False); m.add(H, knurl((0, -12.6, -21), (0, -1, 0), 6.2, 7, 1.6, .5, .9), 'phosphate', wear=1.5, dens=1.2, tp=False, label='tension'); u.mark(marks.text('Z-2', 3.2), (0, 0, 30), (0, 0, 1), up=(0, 1, 0), kind='laser', on=k)
    leg(m, -1); leg(m, 1)
M = model('zweibein', 6)
if __name__ == '__main__': M.run(build)
