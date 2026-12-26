"""Schraeggriff: low wedge with an open frame, ribbed front ramp and rubber palm swell."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def build(m):
    m.node('housing', moves=True); H = 'housing'; u = below(m); foot(u, H, -46, 40, 6.4, w=13.6, bolts=(-33, 27), lever=False, sfx='g')
    side = rnd([(-50, 4), (-50, 12), (-43, 33), (-33, 41), (-24, 40), (30, 15), (47, 9.5), (47, 4)], [1, 5, 10, 7, 9, 22, 2.6, 1], 7); o = prism([(y, z) for y, z in side], 'x', -13.8, 13.8); o = cut(o, prism(rnd([(-34, 13), (-31.5, 25), (-27, 28), (7, 13)], [3, 5, 4, 2], 6), 'x', -30, 30))
    g = u.add(H, bevel(o, 3.2, 4, 40), 'polymer', wear=1.2, dens=1.05, label='wedge')
    for s in (-1, 1): g.pattern('cubes', rnd([(-41, -30), (-30, -36), (20, -16), (20, -11.5), (9, -11.5), (-26, -30.5), (-36, -26)], 1.5), 'x', pitch=2.8, depth=.4, border=.7, side=s)
    for i in range(8): # ribs across the ramp
        t = i / 7; y, z = -20 + 46 * t, 38.4 - 21.0 * t; u.add(H, move(bevel(prism(rnd([(-1.9, -2), (-1.3, 1.5), (1.0, 1.5), (1.9, -2)], .5), 'x', -9.5, 9.5), .4, 2), Matrix.Translation((0, y, z)) @ rot('X', -24.5)), 'rubber', wear=1.3, tp=False, label='ramp')
    pad = prism(rnd([(-51.3, 13), (-44.0, 34.4), (-33.5, 42.6), (-25, 42), (-27, 37), (-34, 36), (-40, 30), (-46, 13)], [.8, 7, 7, .8, 1, 5, 7, .8], 6), 'x', -10.4, 10.4); q = u.add(H, bevel(pad, 1.0, 3), 'rubber', wear=1.2, label='pad'); q.pattern('ribs', None, 'z', pitch=2.4, depth=.35)
    for s in (-1, 1):
        for y in (-41, 37): u.add(H, screw((s * 13.7, y, 9.2), (s, 0, 0), 2.6, .9, 'torx', 'button'), 'steel_dark', wear=1.3, dens=1.2, tp=False, twin='sidescrew')
    u.mark(marks.text('ARA G-24', 3.0), (13.8, -8, 9.8), (1, 0, 0), up=(0, 0, -1), kind='emboss', on=g); u.mark(marks.text('ARA G-24', 3.0), (-13.8, -8, 9.8), (-1, 0, 0), up=(0, 0, -1), kind='emboss', on=g)
    m.node('hand_l', (0, -2, -26))
M = model('griff_schraeg', 7)
if __name__ == '__main__': M.run(build)
