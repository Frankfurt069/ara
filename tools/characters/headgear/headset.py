"""Hearing protection with radio: padded cups, arms to the helmet rails or a headband, boom microphone, down lead."""
from lib import *
SHELLCOL = (.060, .063, .048)
def cup(m, face, col=SHELLCOL, arm=None, knob=True):
    """Right and left cup. The cup is built upright round the ear and leans with the head. arm: point (right side) the holding arm runs to."""
    n = 32; ring = lambda x, w, h, p=2.7, dy=0, dz=0: [(x, 1 + dy + u, 20 + dz + v) for u, v in superellipse(0, 0, w, h, p, n)]
    lean = lambda o: turn(turn(o, 'Y', 7, (90, 0, 20)), 'Z', -4, (90, 0, 20))
    pad = loft([ring(80, 34, 48), ring(71, 40, 54), ring(68, 48, 63), ring(70, 57, 73), ring(77, 62, 78), ring(86, 62, 78), ring(92, 57, 73), ring(93, 40, 50)]); m.pair(lean(pad), 'foam', color=(.022, .022, .022), wear=1.2, dens=.9)
    body = loft([ring(89, 50, 66), ring(90, 62, 78), ring(91.5, 65, 81), ring(95, 65.5, 81.5), ring(97, 63.6, 79.6), ring(97.8, 60.5, 76), ring(104, 57, 73), ring(110, 52, 68, 2.9), ring(113.5, 46.5, 62.5, 3), ring(115, 41, 57, 3), ring(115.2, 22, 34, 3)]); b = m.pair(lean(body), 'coat', color=col, wear=1.3, dens=1.25)
    # raised badge plate with grip ribs, battery cap, microphone openings
    pl = bevel(prism([(1 + u, 23 + v) for u, v in rnd([(-15, -13), (15, -13), (13, 22), (-13, 22)], 5)], 'x', 113, 117.2), 1.1, 2, 50); q = m.pair(lean(pl), 'polymer', color=(.03, .031, .03), wear=1.4, dens=1.3)
    for s_, c in zip((1, -1), q): c.pattern('ribs', [(-10, 14), (12, 14), (12, 30), (-10, 30)], 'x', pitch=3.4, depth=.55, side=s_)
    k = lathe([(108, 0), (108, 8.6), (118.2, 8.2), (119.4, 7), (119.4, 0)], 24, (0, -2, -5), 'x', wob=lambda i, n_, al: -.7 * (i % 3 == 0) if 110 < al < 119 else 0); m.pair(lean(k), 'polymer', color=(.024, .025, .024), wear=1.6, dens=1.3)
    fo = loft([[(x, 24 + u, 41 + v) for u, v in superellipse(0, 0, w, h, 2.4, 14)] for x, w, h in ((100, 15, 21), (107.5, 14.5, 20.5), (110.5, 11.5, 17), (111.4, 6, 9))]); m.pair(lean(fo), 'foam', color=(.016, .016, .016), dens=1.2)
    if knob: k = lathe([(-46, 0), (-46, 5.4), (-39, 5.6), (-37, 6.2), (-34, 6.2)], 14, (103, 6, 24), 'z', wob=lambda i, n_, al: -.6 * (i % 2) if al < -38 else 0); m.put(lean(k), 'polymer', color=(.02, .02, .02), wear=1.6)
    if arm is not None:                                                                            # flat spring arm: rail block, bow, pivot fork
        a = np.array(arm); p = np.array([a + [3, 2, 0], a + [9, 4, -8], [121, 14, 66], [121.5, 9, 48], [119.5, 5, 38]]); P = np.array(smooth2([tuple(x) for x in p], 4)); N = np.tile([1., 0, .12], (len(P), 1)); m.pair(ribbon(P, N, [(-5.5, -1.6), (-5.5, 1.2), (-4.6, 2), (4.6, 2), (5.5, 1.2), (5.5, -1.6)]), 'polymer', color=(.022, .023, .023), wear=1.5)
        bl = bevel(prism(rnd([(-13, -10), (13, -10), (13, 10), (-13, 10)], 3), 'x', -1, 8), 1.4, 2, 50); m.pair(move(bl, Vector(a + [2, 2, 2])), 'polymer', color=(.022, .023, .023), wear=1.4); pv = lathe([(114, 0), (114, 8), (121, 8), (123, 7), (123.4, 5), (123.4, 0)], 20, (0, 4, 37), 'x'); m.pair(pv, 'polymer', color=(.022, .023, .023), wear=1.5)
    return b, lean
def mic(m, face, lean, side=-1):
    """Gooseneck boom from the left cup to the corner of the mouth, foam ball."""
    s = np.array([side, 1, 1]); tip = face.azz(24, -40)[0] + unit([.35, 1, 0]) * 13; p = [np.array(q) for q in ((101, 30, -4), (101, 48, -18), (88, 74, -34), (62, 104, -43))] + [tip + [6, -3, 0]]; P = [tuple(q * s) for q in np.array(smooth2([tuple(x) for x in p], 6))]
    m.put(sweep(circle(0, 0, 2.5, 8), P), 'rubber', dens=1.2); m.put(rod([tuple(np.array(q) * s) for q in ((96, 20, 2), (99, 27, -1), (101, 32, -5), (101.5, 38, -10))], 5.0, 12), 'polymer', color=(.02, .02, .02), wear=1.4)
    d = unit(tip - P[-1] * s) if False else unit([-.8, .55, .1]); o = loft([[(u, v, z) for u, v in circle(0, 0, r, 16)] for z, r in ((-13, 2.5), (-11.5, 7), (-6, 9.2), (0, 9.8), (6, 8.8), (10, 5.6), (11.6, 1.5))]); o = orient(o, tuple(tip), tuple(d)); m.put(flipx(o) if side < 0 else o, 'foam', color=(.014, .014, .014), dens=1.3)
def lead(m, H, k=1):
    """Cable from the cup down behind the shoulder; the lower end follows the neck and the back."""
    P = np.array(smooth2([(100 * k, -4, -20), (103 * k, -14, -38), (92 * k, -36, -62), (76 * k, -62, -92), (62 * k, -84, -124), (52 * k, -98, -150)], 6)); m.put(rod([tuple(p) for p in P], 2.3, 8), 'rubber', skin='body', dens=.8); m.put(rod([tuple(p) for p in P[:4]], 3.8, 8), 'rubber', dens=.8)
def band(m, H, face, sk, col=(.05, .052, .042)):
    """Headband over the cap, sk = surface it lies on."""
    p, N = sk.path([(97, 1, 58), (93, 2, 95), (60, 4, 160), (0, 6, 180), (-60, 4, 160), (-93, 2, 95), (-97, 1, 58)], 38, lift=1.5); f = [(-15, 0), (-15, 4), (-12.5, 7), (0, 8.2), (12.5, 7), (15, 4), (15, 0)]; b = m.put(ribbon(p, N, f, scale=lambda t: (.55 + .45 * min(1, 5 * t, 5 * (1 - t)), .6 + .4 * min(1, 5 * t, 5 * (1 - t)))), 'cordura', color=col, wear=1.1)
    for s in (-1, 1): m.sew(b, [p[i] + N[i] * 7 + unit(np.cross(p[min(i + 1, 37)] - p[max(i - 1, 0)], N[i])) * 11 * s for i in range(4, 34)], 'stitch')
    for k in (1, -1):
        w = [np.array(q) * [k, 1, 1] for q in ((96, 6, 74), (113, 6, 62), (121, 5, 44), (118, 4, 34))]; m.put(rod([tuple(x) for x in smooth2([tuple(q) for q in w], 5)], 1.7, 8), 'steel_dark', wear=1.2); w2 = [q + [0, -11, 0] for q in w]; m.put(rod([tuple(x) for x in smooth2([tuple(q) for q in w2], 5)], 1.7, 8), 'steel_dark', wear=1.2)
        sl = bevel(prism(rnd([(-13, 60), (13, 60), (10, 84), (-10, 84)], 4), 'x', 93, 102), 1.6, 2, 50); m.put(sl if k > 0 else flipx(sl), 'polymer', color=(.022, .023, .023), wear=1.4); pv = lathe([(112, 0), (112, 8), (120, 8), (122, 6.5), (122.3, 0)], 18, (0, 0, 35), 'x'); m.put(pv if k > 0 else flipx(pv), 'polymer', color=(.022, .023, .023), wear=1.5)
