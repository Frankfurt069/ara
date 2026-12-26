"""Laser: machined box with two emitters, adjusters and cable plug (fit_rail) and a flat unit under pistol rails (fit_mini)."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def eye(m, H, x, y, z, r, L, s):
    m.add(H, lathe([(y - 3, r - 1.4), (y - 3, r), (y + 1.6, r), (y + 2.2, r - .6), (y + 2.2, r - 1.3), (y + .2, r - 1.7)], 48, (x, 0, z), closed=True, r=.2), 'steel_dark', wear=1.3, brush='ry', dens=1.4, label='ring' + s); m.add(L, lens((x, y - .4, z), r - 1.4, .5, (0, 1, 0), 32, 3), 'glass')
def rail_unit(m):
    s = '_rail'; size(m, s); H = 'housing' + s; L = 'lens' + s; m.node(L, (0, 0, 0), 'fit' + s, moves=True); foot(m, H, -17, 17, 6.4, w=13.6, bolts=(0,), sfx='l')
    o = prism(rnd([(-15.5, 5.6), (-15.5, 25), (-12, 28.5), (9, 28.5), (15.5, 23), (15.5, 5.6)], [1, 2.4, 2.4, 4, 4, 1]), 'y', -33, 33); o = cut(o, join([prism(rnd([(-22, 10), (16, 10), (12, 20), (-22, 20)], 2), 'x', sx * 14.7, sx * 20) for sx in (-1, 1)]), join([box((0, y, 29), (40, 1.6, 2.4)) for y in (-27, -23.5, -20)]))
    p = m.add(H, bevel(o, .6, 2), 'anodised', wear=1.25, dens=1.2, label='box'); m.add(H, bevel(prism(rnd([(-13.4, 7.4), (-13.4, 24.4), (-11, 26.8), (8.6, 26.8), (13.6, 22), (13.6, 7.4)], [1, 2, 2, 3, 3, 1]), 'y', 32.4, 36), .5, 2), 'steel_dark', wear=1.2, label='face')
    eye(m, H, -5.6, 36.6, 18.4, 6.2, L, s); eye(m, H, 7.4, 36.6, 14.4, 4.6, L, s); m.node('beam' + s, (-5.6, 38.8, 18.4), 'fit' + s)
    q = m.add(H, bevel(prism(rect(-2, 10, 16, 22, 4), 'z', 28, 30.4), .7, 3), 'rubber', wear=1.2, dens=1.2, label='key'); q.pattern('dots', None, 'z', pitch=2.4, depth=.4); m.mark(marks.symbol('one', 5), (-2, -6, 28.5), (0, 0, 1), up=(0, 1, 0), kind='engrave', color=RED, on=p)
    m.add(H, knurl((-8, -32.4, 17), (0, -1, 0), 7.2, 7, 1.7, .5, 1), 'phosphate', wear=1.5, dens=1.1, label='battery'); m.add(H, lathe([(-38, 0), (-38, 3.6), (-32, 4.4), (-32, 0)], 32, (7.6, 0, 14), r=.4), 'rubber', label='plug')
    for a, b in (((15.4, 22, 15), (1, 0, 0)), ((-10.5, -8, 28.4), (0, 0, 1))): m.add(H, screw(a, b, 3.4, 1.0, 'slot', 'button'), 'steel', wear=1.4, dens=1.3, tp=False)
    for sx in (-1, 1): m.add(H, screw((sx * 11.4, 35.9, 9.8), (0, 1, 0), 1.6, .6, 'torx', 'button'), 'steel', dens=1.2, tp=False, twin='facescrew')
    m.mark(marks.text('L-5  KLASSE 3', 2.4), (-14.8, -3, 15), (-1, 0, 0), kind='engrave', color=IVORY, on=p); m.mark(marks.text('NICHT IN DEN\nSTRAHL BLICKEN', 1.7), (14.8, -4, 15), (1, 0, 0), kind='print', color=(.6, .4, .03), on=p); m.add(H, lens((-11, -30.5, 28.3), 1.3, .5, (0, 0, 1), 20, 3), 'led_red')
def mini_unit(m):
    s = '_mini'; size(m, s); H = 'housing' + s; L = 'lens' + s; m.node(L, (0, 0, 0), 'fit' + s, moves=True); u = below(m); foot(u, H, -13, 13, 5.0, w=12.8, bolts=(2,), lever=False, sfx='k')
    o = prism(rnd([(-20, -4), (22, -4), (22, -15), (18, -19), (-9, -19), (-20, -12)], [.6, .6, 3, 3, 6, 3]), 'x', -12, 12); o = cut(o, join([prism(rnd([(-9, -8), (12, -8), (12, -14.5), (-6, -14.5)], 1.6), 'x', sx * 11.2, sx * 20) for sx in (-1, 1)]))
    p = m.add(H, bevel(o, .9, 3), 'polymer', wear=1.2, dens=1.2, label='shell'); m.add(H, bevel(prism(rect(0, -11.6, 20, 12, 3), 'y', 21, 24.4), .5, 2), 'steel_dark', wear=1.3, label='plate'); eye(m, H, 0, 25, -11.6, 5.2, L, s); m.node('beam' + s, (0, 27.2, -11.6), 'fit' + s)
    for sx in (-1, 1): m.add(H, bevel(prism(rect(-16.5, -8.5, 6, 7, 1.5), 'x', *sorted((sx * 11, sx * 14))), .5, 2), 'rubber', wear=1.3, dens=1.2, label='switch'); m.add(H, screw((sx * 11.1, 17.5, -8), (sx, 0, 0), 1.7, .5, 'slot', 'button'), 'steel', dens=1.3, tp=False, twin='adj')
    m.mark(marks.text('L-1', 3), (-11.2, 2, -11.3), (-1, 0, 0), kind='print', color=IVORY, on=p); m.mark(marks.text('L-1', 3), (11.2, 2, -11.3), (1, 0, 0), kind='print', color=IVORY, on=p)
def build(m): rail_unit(m); mini_unit(m)
M = model('laser', 8.5)
if __name__ == '__main__': M.run(build)
