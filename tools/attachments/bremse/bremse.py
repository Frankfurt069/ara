"""Muendungsbremse, two sizes: square-shouldered body with three raked chambers, top vents, clamp collar with cross screws."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def one(m, s, r, L, bore, seat):
    size(m, s); H = 'housing' + s; m.node('muzzle' + s, (0, L, 0), 'fit' + s); c = L * .27; w = r * 1.12; h = r * .92
    m.add(H, lathe([(-1.2, bore + .6), (-1.2, seat), (c + 2, seat), (c + 2, bore + .6)], 72, closed=True, r=.5), 'phosphate', brush='ry', wear=1.2, label='sleeve' + s)
    # clamp around the sleeve, slit at the bottom, two screws
    k = prism(rnd([(-r * .96, -r * .55), (-r * .6, -r * 1.1), (r * .6, -r * 1.1), (r * .96, -r * .55), (r * .96, r * .6), (r * .55, r * .98), (-r * .55, r * .98), (-r * .96, r * .6)], r * .3), 'y', 2, c - 1); k = cut(k, cyl(-5, L, seat - .3), box((0, c / 2, -r), (1.8, c * 2, r * 1.2)))
    m.add(H, bevel(k, .5, 2), 'phosphate', wear=1.4, label='clamp' + s)
    for i in (0, 1): y = 2 + (c - 3) * (.27 + .46 * i); m.add(H, screw((r * .74, y, -r * .82), (.7, 0, -.7), r * .17, .9, 'torx'), 'steel', wear=1.3, dens=1.2, tp=False, twin='c' + s); m.add(H, pin((-r * .74, y, -r * .82), (-.7, 0, -.7), r * .16, .4), 'steel_dark', tp=False, twin='d' + s)
    out = rnd([(-w * .62, -h), (w * .62, -h), (w, -h * .55), (w, h * .5), (w * .58, h), (-w * .58, h), (-w, h * .5), (-w, -h * .55)], r * .16, 3); b = prism(out, 'y', c, L); b = cut(b, cyl(c - 5, L + 5, bore, n=48))
    n = 3; p = (L - c - 6) / n; ys = [c + 6 + p * (i + .42) for i in range(n)]; b = cut(b, ports(ys, p * .56, -h * .62, h * .66, 60, -p * .34))
    b = cut(b, join([prism(rect(sx * w * .33, y - p * .06, w * .2, p * .5, w * .09, 4), 'z', 0, r * 3) for y in ys for sx in (-1, 1)])); b = cut(b, join([prism(slant(y, h + .1, 1.4, 2.4, -1.2, .3), 'x', -60, 60) for y in (c + 2.6,)]))
    q = m.add(H, bevel(b, .42 if r < 14 else .55, 2), 'nitride', wear=1.35, label='body' + s)
    m.add(H, lathe([(L - 2.6, bore + .1), (L - 2.6, r * .7), (L + .7, r * .7), (L + 1.2, r * .62), (L + 1.2, bore + 1.4), (L - .2, bore + .1)], 64, closed=True, r=.25), 'steel_dark', brush='ry', wear=1.5, dens=1.3, label='crown' + s)
    m.mark(marks.text('B-3', r * .2), (0, c + 3.4, -h), (0, 0, -1), up=(1, 0, 0), kind='laser', on=q)
def build(m): one(m, '_m', 12.8, 66, 4.6, 11.0); one(m, '_l', 17.0, 84, 9.7, 15.6)
M = model('bremse', 9)
if __name__ == '__main__': M.run(build)
