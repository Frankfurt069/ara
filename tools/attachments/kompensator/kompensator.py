"""Kompensator, three sizes: round body, five vents fanned over the top, slim side windows, toothed front."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def one(m, s, r, L, bore):
    size(m, s); H = 'housing' + s; m.node('muzzle' + s, (0, L, 0), 'fit' + s); c = L * .3
    m.add(H, lathe([(-1.6, bore + 1), (-1.6, r * .86), (0, r * .97), (1.2, r * .97), (2.8, r * .86), (2.8, bore + 1)], 72, closed=True, r=.3), 'steel_dark', brush='ry', wear=1.5, dens=1.2, label='washer' + s)
    b = lathe([(2.2, bore), (2.2, r - .7), (3.2, r), (c, r), (c + 1.2, r - 1.1), (c + 3.2, r - 1.1), (c + 4.4, r), (L - 1.4, r), (L, r - 1.4), (L, bore + (r - bore) * .5), (L - 9, bore)], 96, closed=True, r=[0, 0, .3, .4, .4, .4, .4, .3, .3, .3, 0], rn=2)
    # wrench flats, fanned top vents, side windows, teeth
    cu = [box((sx * (r + 4.0 - r * .1), c * .56, 0), (8, c * .5, r * 1.5)) for sx in (-1, 1)]; y0, y1 = c + 7, L - 8.5
    for k in (-56, -28, 0, 28, 56): cu.append(turn(prism(rect(0, (y0 + y1) / 2 + (2 if k % 56 else 0), r * .2, y1 - y0 - (4 if k % 56 else 0), r * .095, 5), 'z', bore * .6, r * 2), 'Y', k))
    for sx in (-1, 1):
        for i in (0, 1): cu.append(prism(slant(y0 + (y1 - y0) * (.27 + .46 * i), -r * .22, r * .34, r * .36, -r * .1, r * .1), 'x', *sorted((sx * bore * .7, sx * r * 2))))
    for k in range(8): cu.append(turn(prism(rect(0, L, r * .24, 5.6, r * .1, 4), 'z', bore, r * 2), 'Y', 22.5 + 45 * k))
    q = m.add(H, bevel(cut(b, join(cu[:2]), *cu[2:]), .28, 2, 40), 'nitride', wear=1.35, brush='ry', label='body' + s)
    m.mark(marks.text('K-5', r * .2), (0, c * .56, r), (0, 0, 1), up=(1, 0, 0), kind='engrave', color=IVORY, on=q, wrap=r)
def build(m): one(m, '_s', 10.8, 42, 5.8); one(m, '_m', 11.8, 54, 4.6); one(m, '_l', 16.4, 66, 9.7)
M = model('kompensator', 9)
if __name__ == '__main__': M.run(build)
