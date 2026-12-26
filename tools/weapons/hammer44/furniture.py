"""Grip, hammer, trigger, sights at the rear."""
from dims import *
from frame import profile, BACK
GRIP = [((0, -9.6, 48), 24, 48.4, 0), ((0, -6.9, 30), 28.5, 48.4, 0), ((0, -4.9, 15), 31.6, 49, 0), ((0, -3.9, 3), 32.4, 51.6, 0), ((0, -5.9, -8), 33, 52.0, 0), ((0, -10.3, -20), 33.4, 49.4, 0), ((0, -14.6, -32), 32.4, 48.2, 0), ((0, -18.3, -44), 32.2, 48.6, 0), ((0, -20.9, -55), 34.4, 51.4, 0), ((0, -22.0, -62), 34.2, 51, 0)]
def grips(m):
    o = grip(GRIP, 72, 0.6, 2.35)
    def shape(x, y, z):                                                             # soft finger grooves in front, waist for the thumb on the left
        front = GRIP_F(z); k = max(0, min(1, (y - front + 15) / 15)); g = 1.25 * math.sin((z + 5.0) / 19.5 * 2 * PI) if -46 < z < 0 else 0; return x, y + k * k * g, z
    bend(o, shape); cutters = [prism([(-60, 37.1), (-36, 37.1)] + smooth2([(-32, 38.6), (-22, 43.3), (-14, 44.0), (-6, 42.7), (6.8, 34.3), (13.1, 22), (13.1, 6.4)], 5) + smooth2([(16.3, 1.5), (23, -1.9), (34, -3.0), (60, -3.2)], 4) + [(60, 90), (-60, 90)], 'x', -40, 40), prism([(-3.5, 95), (-90, 95), (-90, -50)] + profile()[len(BACK) - 1:], 'x', -6.1, 6.1)]      # nothing of the wood lies behind the steel
    o = cut(o, *cutters); half = cut(copy(o), box((-39.86, 0, 0), (80, 200, 300))); bpy.data.objects.remove(o)
    half = cut(half, orient(cyl(0, 20, 4.3, 'z', n=40), (13.4, -9.5, -14.5), (1, 0, 0)), orient(cyl(0, 20, 6.4, 'z', n=56), (12.0, -10.5, 29.5), (1, 0, 0))); half = tidy(half, 0.5, 3, 42, warn=False)
    area = rnd([(-26.5, 21.5), (9.0, 21.5), (9.8, 3), (12.5, -7), (5.5, -20), (-0.5, -34), (-3.4, -47), (-39.6, -47), (-34.2, -31), (-29.0, -14), (-26.2, 2)], [3, 3, 4, 5, 8, 8, 3, 3, 14, 14, 10], 5)
    for s in (1, -1):
        h = copy(half) if s > 0 else flipx(half); g = m.add('body', h, 'wood', color=(.50, .25, .13), rough=-0.09, wear=0.7, dirt=0.7, dens=1.0, label='grip_' + 'lr'[s > 0]); g.pattern('checker', area, 'x', 1.3, 0.42, border=1.1, side=s)
        x = 13.35; m.add('body', orient(lathe([(-0.2, 2.6), (-0.2, 4.25), (1.55, 4.25), (1.95, 3.9), (1.95, 3.0), (1.3, 2.6)], 40, axis='z', closed=True, r=.2), (s * x, -9.5, -14.5), (s, 0, 0)), 'steel', brush='rx', wear=1.0, dens=1.2, tp=False, label='escutcheon'); m.add('body', screw((s * (x + 0.1), -9.5, -14.5), (s, 0, 0), 2.65, 1.1, 'slot', turned=35), 'steel_dark', brush='rx', wear=1.1, dens=1.3, tp=False)
        x = 12.0; d = m.add('body', orient(lathe([(-0.4, 0), (-0.4, 6.35), (2.0, 6.35), (2.45, 5.9), (2.3, 5.2), (2.55, 0)], 56, axis='z', r=[0, 0, .2, .2, .2, 0]), (s * x, -10.5, 29.5), (s, 0, 0)), 'steel', brush='rx', wear=0.8, dens=1.5, tp=False, label='medallion'); [m.mark(marks.crystal(9.4, 0.055), (s * (x + 2.5), -10.5, 29.5), (s, 0, 0), kind=kd, depth=0.3, on=d, color=co, wear=0) for kd, co in (('engrave', None), ('print', INK))]
    bpy.data.objects.remove(half)
def GRIP_F(z): return float(np.interp(z, [g[0][2] for g in GRIP][::-1], [g[0][1] + g[2] / 2 for g in GRIP][::-1]))
def hammer(m):
    side = rnd([(8.6, 45), (9.3, 58), (9.3, 83.0), (5, 87.4), (-4, 88.0), (-12, 86.8), (-15.2, 80), (-15.4, 73), (-19.8, 65.6), (-19.2, 57.8), (-13, 49), (-5, 44.6), (2, 43.6)], [3, 2, 1.2, 4, 6, 3, 5, 8, 4, 4, 6, 4, 4], 5); o = prism(side, 'x', -3.3, 3.3)
    o = cut(o, prism(rnd([(4.6, 63), (4.6, 79), (-3, 82), (-7.0, 78), (-5.6, 63)], 2.4), 'x', 2.7, 10), prism(rnd([(4.6, 63), (4.6, 79), (-3, 82), (-7.0, 78), (-5.6, 63)], 2.4), 'x', -10, -2.7)); m.add('hammer', tidy(o, 0.4, 2, 35), 'steel_dark', wear=1.0, brush='z', rough=0.02, dens=1.1, label='hammer')
    top = smooth2([(-3, 87.4), (-9, 86.9), (-16, 88.0), (-23, 90.2), (-29.5, 91.4)], 5); low = smooth2([(-31.6, 89.6), (-26, 86.6), (-19.5, 82.6), (-14.5, 76), (-10, 76)], 5); t2 = [p for p in top if p[0] > -11]
    for i in range(11): y = -11.8 - i * 1.5; zt = lambda y: float(np.interp(y, [p[0] for p in top][::-1], [p[1] for p in top][::-1])); t2 += [(y, zt(y)), (y - .55, zt(y) - .62), (y - .95, zt(y - 1) - .62)]
    s = prism(t2 + [top[-1]] + low, 'x', -5.6, 5.6)
    s = cut(s, join([prism([(k * 3.25, 0), (k * 3.25, -10), (k * 5.75, -17.5), (k * 5.75, -25), (k * 3.0, -34), (k * 20, -34), (k * 20, 0)], 'z', 60, 100) for k in (1, -1)])); s = bevel(s, 0.7, 3, 38, only=lambda e: not (abs(e.verts[0].co.y - e.verts[1].co.y) < .02 and abs(e.verts[0].co.z - e.verts[1].co.z) < .02), warn=False)
    m.add('hammer', s, 'steel_dark', wear=1.3, dens=1.5, rough=0.02, label='spur'); m.add('hammer', lathe([(8, 0), (8, 2.4), (10.2, 2.4), (10.6, 1.9), (10.6, 0)], 28, (0, 0, B)), 'steel', tp=False, label='nose')
def trigger_(m):
    y, z = TRIG; path = smooth2([(y - 1, z + 2), (y + 3.4, z - 5.5), (y + 6.4, z - 12), (y + 7.2, z - 19), (y + 9.0, z - 26), (y + 12.4, z - 30.4)], 6); n = len(path); o = prism(band(path, [8.6 - 5.0 * i / (n - 1) for i in range(n)]), 'x', -4.0, 4.0); m.add('trigger', bevel(o, 1.5, 4, 50, warn=False), 'steel_dark', wear=1.2, brush='z', dens=1.2, label='trigger')
def sights(m):
    leaf = prism(rnd([(-3.4, TOP - 2.6), (-3.4, 97.0), (15, 96.8), (21.9, 95.7), (21.9, TOP - 2.6)], [0, .4, 2, .6, 0]), 'x', -5.55, 5.55); leaf = tidy(leaf, 0.35, 2); leaf = cut(leaf, cyl(94, 99, 2.7, 'z', (0, 9.4, 0), 36), cyl(94, 99, 2.55, 'z', (0, 18, 0), 36)); m.add('sight', leaf, DARK, wear=0.8, dens=1.6, label='leaf').pattern('ribs', rect(0, 13.8, 9.2, 2.6), 'z', 0.9, 0.3, side=1)
    m.add('sight', screw((0, 9.4, 95.6), (0, 0, 1), 2.4, 1.0, 'slot', turned=62), 'steel_dark', wear=1.2, dens=1.6, tp=False); m.add('sight', screw((0, 18, 95.0), (0, 0, 1), 2.3, 0.9, 'slot', turned=8), 'steel_dark', wear=1.2, dens=1.5, tp=False)
    y0 = -4.2; b = prism(rnd([(y0, 96.0), (y0 - 0.0, AIM), (y0 + 2.2, AIM), (4.6, 98.6), (4.6, 96.0)], [.3, .25, 1.6, 1.0, .3]), 'x', -7.6, 7.6)
    b = cut(b, prism(rnd([(-1.75, AIM + 3), (-1.75, AIM - 3.6), (1.75, AIM - 3.6), (1.75, AIM + 3)], [0, .2, .2, 0], 2), 'y', y0 - 3, 9), join([prism([(k * 7.7, AIM - 3.4), (k * 5.6, AIM + .1), (k * 14, AIM + .1), (k * 14, AIM - 3.4)], 'y', y0 - 3, 9) for k in (1, -1)])); b = tidy(b, 0.24, 2, 32)
    ln = [prism([(y0 - 1, z - .3), (y0 - 1, z + .3), (y0 + .26, z)], 'x', -12, 12) for z in (96.9, 97.6, 98.3)]; b = cut(b, join(ln)); q = m.add('sight', b, 'phosphate', wear=0.5, dens=1.8, label='blade')
    m.mark(marks.lines([[(1, 4.6), (1, 1), (5.5, 1), (5.5, 4.6)]], 6.5, 5.2, 0.26), (0, y0, AIM - 2.05), (0, -1, 0), kind='print', color=(.75, .76, .72), on=q, wear=0.3)
    m.add('sight', screw((7.55, 1.2, 97.6), (1, 0, 0), 1.35, 0.5, 'slot', turned=25), 'steel_dark', dens=1.5, tp=False)
def strap(m):
    """Filler screws in the strap; they come out when a red dot is mounted."""
    for y in (30.5, 48, 65.5): m.add('std_optic', screw((0, y, TOP - 0.02), (0, 0, 1), 2.2, 0.12, 'slot', 'flat', turned=int(y * 31) % 180), 'steel_dark', wear=1.0, dens=1.3, tp=False)
