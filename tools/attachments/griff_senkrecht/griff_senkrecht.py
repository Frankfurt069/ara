"""Senkrechtgriff: clamp, swelling polymer post with finger grooves, screwed cap with a storage lid."""
import sys; sys.path.insert(0, "/home/user/ara/tools/attachments")
from gear import *
def build(m):
    m.node('housing', moves=True); H = 'housing'; u = below(m); foot(u, H, -21, 21, 7.6, w=14.0, bolts=(-9, 9), lever=False, sfx='g')
    u.add(H, bevel(prism(rnd([(-20, 7), (-20, 10.5), (-15, 15), (15, 15), (20, 10.5), (20, 7)], [0, 1.5, 3, 3, 1.5, 0]), 'x', -12.6, 12.6), 1.0, 3), 'polymer', wear=.9, label='neck')
    S = [((0, 0, z), w, d, t) for z, w, d, t in [(-12, 25.6, 33, 0), (-20, 25.8, 31, 0), (-29, 27.6, 32.6, 0), (-38, 28.0, 31.2, 0), (-47, 29.0, 33.4, 0), (-56, 29.0, 31.8, 0), (-66, 29.6, 33.6, 0), (-78, 29.0, 32, 0), (-86, 29.6, 33, 0)]]
    g = m.add(H, grip(S, 64, 0), 'polymer', wear=1.25, dens=1.1, label='post')
    for s in (-1, 1): g.pattern('cubes', rnd([(-11, -80), (11, -80), (11, -26), (-11, -26)], 5), 'x', pitch=3.0, depth=.45, border=.8, side=s)
    for z in range(-76, -24, 6): m.add(H, bevel(box((0, -15.9 - (.4 if (z // 6) % 2 else 0), z), (15, 3.2, 2.8), 1.2), .6, 2), 'polymer', wear=1.4, tp=False, label='rib')
    m.add(H, orient(lathe([(0, 0), (0, 15.6), (2.2, 16.5), (9.5, 16.5), (12.4, 14), (12.4, 0)], 72, axis='z', r=[0, .6, .6, 1.4, 1.4, 0]), (0, 0, -85.5), (0, 0, -1)), 'polymer', wear=1.4, brush='rz', label='cap')
    m.add(H, gear((0, 0, -87.9), (0, 0, -1), 17.3, 5.6, 28, .8, .25, bore=14), 'polymer', wear=1.5, label='capring')
    lid = m.add(H, orient(lathe([(0, 0), (0, 10.2), (.9, 9.6), (.9, 0)], 48, axis='z'), (0, 0, -97.7), (0, 0, -1)), 'phosphate', wear=1.4, dens=1.2, label='lid'); m.mark(marks.crystal(9), (0, 0, -98.6), (0, 0, -1), up=(0, 1, 0), kind='engrave', color=IVORY, on=lid)
    m.node('hand_l', (0, 0, -50))
M = model('griff_senkrecht', 7)
if __name__ == '__main__': M.run(build)
