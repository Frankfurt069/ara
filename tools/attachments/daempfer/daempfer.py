"""Schalldaempfer in three sizes: ratchet mount, stepped tube with welded seams, relieved grip flats, castellated front cap."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def one(m, s, r, L, bore, teeth, text):
    size(m, s); H = 'housing' + s; m.node('muzzle' + s, (0, L, 0), 'fit' + s); c = 26 * r / 19.5
    # mount: tapered collar with ratchet teeth, then a knurled lock ring
    m.add(H, lathe([(-1.5, bore + 1), (-1.5, r * .66), (1.5, r * .72), (7, r * .76), (7, bore + 1)], 80, closed=True, r=[0, .5, .8, .2, 0]), 'phosphate', wear=1.3, brush='ry', label='collar' + s)
    m.add(H, gear((0, 6.4, 0), (0, 1, 0), r * .86, 4.2, teeth, 1.1, .2, duty=.45, bore=r * .5), 'steel_dark', wear=1.5, dens=1.2, label='ratchet' + s)
    m.add(H, knurl((0, 10.2, 0), (0, 1, 0), r * .95, c - 12, 2.1, .55, 1.4), 'phosphate', wear=1.6, dens=1.15, label='lock' + s)
    prof = [(c - 2.4, bore + 2), (c - 2.4, r * .9), (c + 1.5, r - .9), (c + 2.5, r)]; rr = [0, .3, .4, .5]
    n = 4 if L > 150 else 3; a, b = c + 12, L - 15
    for i in range(n): y = a + (b - a) * i / (n - 1); prof += [(y - 1.7, r), (y - .9, r - .75), (y + .9, r - .75), (y + 1.7, r)]; rr += [.4, .5, .5, .4]
    prof += [(L - 4.4, r), (L - 1.4, r - 2.6), (L - 1.4, r * .5)]; rr += [1.2, .6, 0]
    t = lathe(prof, 80, r=rr, rn=2)
    # long shallow flats that catch the light, between the seams
    fl = []; step = (b - a) / (n - 1)
    for k in range(8):
        for i in range(n - 1): fl.append(turn(prism(rect(0, a + step * (i + .5), r * .34, step - 9, r * .16, 3), 'z', r - .95, r + 5), 'Y', 45 * k + 22.5))
    p = m.add(H, bevel(cut(t, join(fl)), .22, 1, 40), 'anodised', wear=1.15, brush='ry', label='tube' + s)
    # front cap with six notches for the wrench and a crowned bore
    f = lathe([(L - 3.4, bore), (L - 3.4, r - 3.2), (L - .3, r - 3.2), (L + .6, r - 4.4), (L + .6, bore + 3.6), (L - 1.2, bore + .4), (L - 1.8, bore)], 80, closed=True, r=[0, 0, .4, .4, .5, .2, 0])
    f = cut(f, join([turn(prism(rect(0, L + .5, 2.6, 4.2, .8, 3), 'z', r - 6.8, r), 'Y', 60 * k) for k in range(6)])); m.add(H, bevel(f, .25, 1, 40, warn=False), 'steel_dark', wear=1.3, brush='ry', dens=1.3, label='cap' + s)
    m.add(H, lathe([(8, bore), (8, bore + 1.4), (L - 3, bore + 1.4), (L - 3, bore)], 40, closed=True), 'steel_dark', dens=.3, wear=.4, tp=False, label='bore' + s)
    y = a + step * .5; m.mark(marks.text(text, 3.0 * r / 19.5), (-(r - .95), y, 0), (-1, 0, 0), up=(0, 0, 1), kind='laser', on=p); m.mark(marks.crystal(6.5 * r / 19.5), ((r - .95), y, 0), (1, 0, 0), kind='laser', on=p)
    m.mark(marks.text('HEISS', 2.6 * r / 19.5), (-(r - .95), a + step * 1.5, 0), (-1, 0, 0), kind='engrave', color=(.55, .12, .03), on=p)
def build(m):
    one(m, '_s', 16.2, 136, 6.2, 18, 'S-9\nARA TECHNIK'); one(m, '_m', 19.4, 164, 5.4, 22, 'S-30\nARA TECHNIK'); one(m, '_l', 23.0, 196, 9.8, 26, 'S-50\nARA TECHNIK')
M = model('daempfer', 4.6)
if __name__ == '__main__': M.run(build)
