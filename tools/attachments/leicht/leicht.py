"""Leichter Schaft: buffer tube with stops, slim skeleton shoulder piece with a cut-out strut and a rubber pad. Origin: back of the receiver, tube axis on it."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def build(m):
    m.node('housing', moves=True); H = 'housing'; L = -226
    m.add(H, lathe([(2, 0), (2, 17.6), (-3.6, 17.6), (-4.8, 16.6), (-4.8, 0)], 72, r=.4), 'phosphate', wear=1.2, brush='ry', label='endplate'); n = gear((0, -4.4, 0), (0, -1, 0), 18.2, 7.4, 12, 1.8, .4, duty=.68); m.add(H, n, 'steel_dark', wear=1.4, label='nut')
    t = cyl(-196, -9, 14.6, 'y', n=72, c=1); t = cut(union(t, bevel(box((0, -100, -15.4), (9.4, 178, 7), 1), .4, 1)), join([cyl(-24, -15.6, 3.1, 'z', (0, -52 - i * 19, 0), 24) for i in range(6)])); m.add(H, bevel(t, .3, 1, 40, warn=False), 'anodised', wear=1.3, brush='y', label='tube')
    # shoulder piece: sleeve around the tube, strut, back plate
    sl = shell(superellipse(0, .6, 37, 38, 3, 56), 3.4, L + 6, -104, .7); sl = cut(sl, join([prism(slant(y, 1, 8, 17, 6, 3.6), 'x', -40, 40) for y in (-126, -144, -162)])); m.add(H, sl, 'polymer', wear=1.15, label='sleeve')
    out = rnd([(-108, -15), (-116, -30), (-190, -78), (L + 8, -96), (L + 2, -96), (L + 2, 20), (L + 14, 20), (L + 22, -14)], [3, 9, 14, 3, 1, 1, 3, 6], 6); st = prism(out, 'x', -11, 11); st = cut(st, prism(rnd([(-137, -27), (L + 20, -27), (L + 20, -80), (-190, -65)], [7, 6, 6, 9], 6), 'x', -30, 30)); g = m.add(H, bevel(st, 1.5, 3), 'polymer', wear=1.2, label='strut')
    m.add(H, bevel(prism(rnd([(-19.5, -96), (19.5, -96), (19.5, 21), (-19.5, 21)], 8, 6), 'y', L - 2, L + 8), 1.2, 3), 'polymer', wear=1.1, label='plate'); pad = m.add(H, bevel(prism(rnd([(-19, -97), (19, -97), (19, 21.6), (-19, 21.6)], 9, 7), 'y', L - 13, L - 1.4), 2.6, 4), 'rubber', wear=1.2, label='pad')
    for i in range(12): m.add(H, bevel(box((0, L - 13.2, -88 + i * 8.6), (29, 2.6, 4.2), .9), .7, 2), 'rubber', wear=1.3, tp=False, twin='padrib')
    m.add(H, bevel(prism(rnd([(-136, -17), (-110, -17), (-108, -23), (-114, -28.6), (-134, -24)], 2), 'x', -6.4, 6.4), .8, 2), 'steel_dark', wear=1.6, label='lever')
    for s in (-1, 1): m.add(H, qd((s * 11, -204, -20), (s, 0, 0)), 'steel_dark', wear=1.3, dens=1.1, tp=False); m.mark(marks.text('S-1 LEICHT', 4), (s * 18.5, -198, 1), (s, 0, 0), kind='emboss')
    m.node('butt', (0, L - 14, -34))
M = model('leicht', 4.2)
if __name__ == '__main__': M.run(build)
