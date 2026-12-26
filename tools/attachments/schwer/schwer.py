"""Schwerer Schaft: machined chassis beam, cheek rest and shoulder plate on threaded posts, steel weight below. Origin: back of the receiver, beam axis on it."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def build(m):
    m.node('housing', moves=True); H = 'housing'; L = -238
    m.add(H, bevel(prism(rnd([(-19, -21), (19, -21), (19, 15), (13, 19), (-13, 19), (-19, 15)], [5, 5, 4, 3, 3, 4]), 'y', -11, 2), .7, 2), 'phosphate', wear=1.2, label='endplate')
    o = prism(rnd([(-8, -19), (-8, 15), (-60, 17), (L + 26, 17), (L + 20, 11), (L + 20, -72), (L + 30, -80), (L + 52, -80), (-128, -50), (-52, -24)], [2, 4, 3, 5, 3, 5, 4, 10, 26, 16], 7), 'x', -15.5, 15.5)
    o = cut(o, prism(rnd([(-78, -14), (L + 40, -14), (L + 40, -58), (-140, -38), (-92, -22)], [5, 6, 8, 14, 10], 6), 'x', -30, 30)); o = cut(o, join([prism(rnd([(-70, -7), (-70, 9), (-22, 9), (-22, -7)], 4), 'x', s * 13.6, s * 30) for s in (-1, 1)] + [prism(rnd([(L + 34, -4), (L + 34, 9), (-84, 9), (-84, -4)], 4), 'x', s * 13.6, s * 30) for s in (-1, 1)])); b = m.add(H, bevel(o, 1.3, 3), 'anodised', wear=1.2, label='chassis')
    # cheek rest on two posts with a clamp wheel
    for y in (-112, -176): m.add(H, cyl(14, 32, 4.6, 'z', (0, y, 0), 32, .4), 'steel', brush='rz', wear=1.1, label='post')
    base = rnd([(-17, 25), (17, 25), (18.2, 31), (12.4, 40), (-12.4, 40), (-18.2, 31)], [2, 2, 3, 7, 7, 3], 5); ch = loft([[(x * k, y, 25 + (z - 25) * k2) for x, z in base] for y, k, k2 in ((-84, .84, .72), (-86.5, .93, .86), (-92, .97, .95), (-196, 1, 1), (-202, .95, .9), (-204.5, .86, .76))]); c = m.add(H, bevel(ch, .6, 2, 50, warn=False), 'rubber', wear=1.1, label='cheek'); c.pattern('stipple', None, 'z', depth=.25)
    m.add(H, gear((15, -144, 11), (1, 0, 0), 10, 6.4, 22, .9, .25), 'phosphate', wear=1.6, dens=1.1, label='wheel'); m.add(H, screw((21.2, -144, 11), (1, 0, 0), 4, 1.2, 'hex', 'button'), 'steel', wear=1.3, dens=1.2, tp=False)
    # shoulder plate on rods, stacked spacers, ribbed pad
    for z in (-54, -4): m.add(H, cyl(L + 2, L + 24, 4.8, 'y', (0, 0, z), 32, .3), 'steel', brush='ry', wear=1.0, label='rod')
    P = lambda k: rnd([(-20.5 + k, -90 + k), (20.5 - k, -90 + k), (20.5 - k, 28 - k), (-20.5 + k, 28 - k)], 9, 6)
    for i in range(2): m.add(H, bevel(prism(P(.7), 'y', L + 3 + i * 4.4, L + 7 + i * 4.4), .5, 2), 'aluminium' if i else 'anodised', wear=1.1, label='spacer')
    m.add(H, bevel(prism(P(0), 'y', L - 13, L + 3.4), 2.8, 4), 'rubber', wear=1.2, label='pad')
    for i in range(11): m.add(H, bevel(box((0, L - 13.2, -79 + i * 9.6), (31, 2.8, 4.6), 1), .8, 2), 'rubber', wear=1.3, tp=False, twin='padrib')
    # weight and bag rail
    m.add(H, bevel(prism(rnd([(L + 29, -76), (L + 78, -73), (L + 78, -84), (L + 72, -90), (L + 34, -90), (L + 29, -86)], 2.5), 'x', -11.5, 11.5), .9, 2), 'phosphate', wear=1.4, label='weight')
    for y in (L + 40, L + 66): m.add(H, screw((-11.4, y, -82.4), (-1, 0, 0), 3.2, 1.6, 'hex'), 'steel_dark', wear=1.3, dens=1.2, tp=False, twin='ws'); m.add(H, screw((11.4, y, -82.4), (1, 0, 0), 3.2, 1.6, 'hex'), 'steel_dark', wear=1.3, dens=1.2, tp=False, twin='ws')
    for s in (-1, 1): m.add(H, screw((s * 18.9, -5, -12), (s, 0, 0), 3.4, 1.6, 'torx'), 'steel_dark', wear=1.3, dens=1.2, tp=False, twin='es'); m.mark(marks.text('S-9 SCHWER', 5), (s * 13.6, -46, 1), (s, 0, 0), kind='engrave', color=IVORY, on=b); m.mark(marks.ticks(9, 4, 4, 2.5, 4), (s * 13.6, -145 if s < 0 else -180, 2.5), (s, 0, 0), kind='laser', on=b)
    m.node('butt', (0, L - 14, -30))
M = model('schwer', 4.2)
if __name__ == '__main__': M.run(build)
