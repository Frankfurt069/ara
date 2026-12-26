"""Schnellmagazin: rubber boot with a pull loop, pushed over the floor of the standard magazine. Origin: middle of the magazine floor, z up."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def build(m):
    m.node('housing', moves=True); H = 'housing'
    o = prism(rnd([(-14.6, -34.6), (14.6, -34.6), (14.6, 34.6), (-14.6, 34.6)], 7, 7), 'z', -5.2, 17); g = m.add(H, bevel(o, 1.4, 4), 'rubber', wear=1.1, label='boot'); g.pattern('ribs', [(-24, 2), (24, 2), (24, 14), (-24, 14)], 'x', pitch=3.2, depth=.5)
    path = [(z, y) for z, y in [(-3, 29), (-16, 28.5), (-27, 21), (-31.5, 8), (-31.5, -8), (-27, -21), (-16, -28.5), (-3, -29)]]; p = smooth2(path, 6); b = prism(band([(y, z) for z, y in p], 5.6), 'x', -8.6, 8.6); l = m.add(H, bevel(b, 1.5, 3, 50), 'rubber', wear=1.4, dens=1.1, label='loop')
    for i in range(7): m.add(H, bevel(box((0, -12 + i * 4, -34.6), (15, 2.0, 2.4), .6), .5, 2), 'rubber', wear=1.4, tp=False, twin='nub')
    for s in (-1, 1): m.add(H, screw((s * 14.5, 0, 4.4), (s, 0, 0), 2.8, .8, 'torx', 'button'), 'steel_dark', wear=1.3, dens=1.2, tp=False, twin='bs'); m.mark(marks.text('ZUG', 3.6), (s * 14.6, 17, 4.6), (s, 0, 0), kind='emboss', on=g)
M = model('schnell', 7)
if __name__ == '__main__': M.run(build)
