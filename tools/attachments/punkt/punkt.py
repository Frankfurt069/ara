"""Punkt: tube red dot with a clear aperture of 27 mm on a quick clamp (fit_rail) and a small open reflex sight for pistols (fit_mini)."""
import sys; sys.path.insert(0, '/home/user/ara/tools/attachments')
from common import *
def build(m):
    m.node('fit_rail'); m.node('fit_mini')
    for s in ('_rail', '_mini'):
        for n in ('housing', 'lens_front', 'lens_rear', 'reticle'):
            if (n, s) != ('lens_rear', '_mini'): m.node(n + s, (0, 0, 0), 'fit' + s, moves=True)
    m.node('aim_rail', (0, -100, AX), 'fit_rail'); m.node('aim_mini', (0, -300, 17), 'fit_mini'); H = 'housing_rail'
    foot(m, H, -19, 19, 8.5, bolts=(0,), sfx='r')
    # saddle: waisted block between clamp and tube, with pockets
    side = rnd([(-17, 7), (-19, 11), (-14.5, 17), (-15, 24.4), (17, 24.4), (16.5, 17), (18, 11), (16, 7)], [0, 2, 4, 1, 1, 4, 2, 0]); b = prism(side, 'x', -9.2, 9.2); b = cut(b, join([prism(rnd([(-10, 11), (11, 11), (8.5, 17.8), (-8, 17.8)], 1.5), 'x', s * 7.0, s * 12) for s in (-1, 1)])); b = cut(b, cyl(-40, 40, 16.5, 'y', (0, 0, AX), 64)); sd = m.add(H, bevel(b, 0.5, 2, 50), 'anodised', wear=1.0, label='saddle')
    for s in (-1, 1): m.add(H, screw((s * 6.9, 7.4 * s, 14.2), (s, 0, 0), 2.2, 1.1, 'torx'), 'steel', dens=1.2, tp=False, twin='saddlescrew')
    # tube: opens slightly to the front so that its wall stays thin in the aimed view
    prof = [(-29, 14.7), (-29, 16.2), (-27.8, 17.0), (-20, 17.0), (-19, 16.6), (-17.6, 16.6), (-16.6, 17.0), (20.0, 17.6), (21, 17.0), (22.4, 17.0), (23.4, 18.2), (35, 18.4), (36, 17.6), (36, 16.0), (30, 16.0), (-18, 15.2), (-26, 14.9)]
    t = m.add(H, lathe(prof, 72, (0, 0, AX), 'y', closed=True, r=[.3, 0, .5, .4, 0, 0, .4, .4, 0, 0, .4, .5, 0, .3, 0, 0, 0], rn=2), 'anodised', wear=0.6, dens=1.15, label='tube')
    t.pattern('ribs', [(-27.2, 0), (-20.8, 0), (-20.8, 120), (-27.2, 120)], 'ry', pitch=1.8, depth=0.0) if False else None
    m.add(H, gear((0, -27.1, AX), (0, 1, 0), 17.45, 6.0, 44, 0.6, 0.16, bore=15.9), 'anodised', wear=1.1, dens=1.15, label='rear_ring')
    m.add(H, gear((0, 25.2, AX), (0, 1, 0), 18.9, 7.6, 30, 0.75, 0.2, duty=0.62, bore=16.6), 'anodised', wear=1.5, dens=1.1, label='front_ring')
    # adjusters under coin caps: top and right
    turret(m, H, (0, 3, AX + 16.0), (0, 0, 1), 6.6, 6.2, 8.4, base=3.6, label='elev'); turret(m, H, (16.0, 3, AX), (1, 0, 0), 6.6, 6.2, 8.4, base=3.6, label='wind')
    # rotary switch and battery on the left, tilted forward
    m.add(H, bevel(prism(rnd([(-9, AX - 10.5), (14, AX - 10.5), (17, AX - 6), (17, AX + 7), (12, AX + 10.5), (-7, AX + 10.5), (-11, AX + 5), (-11, AX - 6)], 3), 'x', -19.6, -15.7), 0.9, 3), 'anodised', wear=1.2, label='pod')
    dr = m.add(H, orient(lathe([(0, 0), (0, 9.4), (3.0, 9.4), (3.4, 9.0), (3.4, 0)], 72, axis='z', r=0.25), (-19.4, 3, AX), (-1, 0, 0)), 'anodised', wear=1.3, dens=1.4, brush=None, label='dial')
    m.add(H, knurl((-22.7, 3, AX), (-1, 0, 0), 8.7, 6.4, 1.5, 0.45, 0.8), 'anodised', wear=1.5, dens=1.3, label='dial_knurl'); cp = m.add(H, orient(lathe([(0, 0), (0, 6.9), (0.5, 6.6), (0.5, 0)], 56, axis='z'), (-29.0, 3, AX), (-1, 0, 0)), 'steel_dark', wear=1.3, dens=1.4, brush='rx', label='dial_cap')
    for i in range(10):
        a = math.radians(i * 36); v = Vector((0, math.cos(a), math.sin(a))); m.mark(marks.text(str(i) if i else 'O', 1.9), Vector((-20.95, 3, AX)) + v * 9.4, v, up=(-1, 0, 0), kind='engrave', color=IVORY if i else RED, on=dr, wrap=9.4)
    m.mark(marks.crystal(6.5), (-29.5, 3, AX), (-1, 0, 0), kind='laser', on=cp)
    m.mark(marks.text('PUNKT 27', 2.6), (0, -11.5, AX + 16.95), (0, 0, 1), up=(0, 1, 0), kind='engrave', color=IVORY, on=t, wrap=17); m.mark(marks.text('ARA OPTIK\nNR. 20719', 1.8), (-9.2, 0.5, 22.2), (-1, 0, 0), kind='laser', on=sd)
    m.add(H, lathe([(28, 0), (28, 1.2), (30, 1.2), (30, 0)], 20, (0, -4, AX - 15.4), 'y'), 'steel_dark', dens=0.4, tp=False, label='diode')
    m.add('lens_front_rail', lens((0, 28.5, AX), 16.1, 1.2, (0, 1, 0), 56, 4), 'glass'); m.add('lens_rear_rail', lens((0, -24.8, AX), 15.0, 0.5, (0, -1, 0), 56, 3), 'glass')
    m.add('reticle_rail', disc(15.8, 27.5), 'reticle')
    mini(m, '_mini')
M = Model('punkt', kind='attachment', size=2048, density=5.5)
if __name__ == '__main__': M.run(build)
