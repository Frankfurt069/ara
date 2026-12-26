"""Cylinder with flutes, ratchet star, ejector rod and six cartridges. The chamber at the top stands in line with the bore."""
from dims import *
def cylinder(m):
    o = lathe([(CY0, 0), (CY0, CR - 0.9), (CY0 + 0.9, CR), (CY1 - 4.2, CR), (CY1 - 0.5, CR - 1.7), (CY1, CR - 2.6), (CY1, 0)], 96, (0, 0, A), r=[0, .4, .4, 1.6, .6, .5, 0], rn=2)
    fl = []
    for i in range(6):                                                              # flutes between the chambers, ending in a ball
        c = lathe([(-26, 0)] + [(-26 + 7 * (1 - math.cos(math.radians(t))), 7 * math.sin(math.radians(t))) for t in (15, 30, 45, 60, 75, 90)] + [(14, 7), (14, 0)], 48); a = math.radians(60 * i); move(c, (25.2 * math.cos(a), CY1, A + 25.2 * math.sin(a))); fl.append(c)
    o = cut(o, join(fl)); o = tidy(o, 0.35, 2, 28, short=0.7)
    no = []
    for i in range(6):                                                              # stop notches with their lead-in
        n = prism(rnd([(-2.0, CY0 + 6.0), (2.0, CY0 + 6.0), (2.0, CY0 + 12.6), (-2.0, CY0 + 12.6)], .5, 2), 'z', CR - 1.05, CR + 3); l = loft([[(2.0, y, CR - 0.75), (6.2, y, CR - 0.75 + 0.55), (6.2, y, CR + 2), (2.0, y, CR + 2)] for y in (CY0 + 7.0, CY0 + 11.6)], strip=False); no.append(turn(union(n, l), 'Y', 60 * i + 8))
    o = cut(o, move(join(no), (0, 0, A)))
    P = [chamber(i) for i in range(6)]; o = cut(o, join([cyl(CY0 - 2, CY0 + 34, 5.9, 'y', (x, 0, z), 44) for x, z in P]), join([cyl(CY0 + 30, CY1 + 2, 5.5, 'y', (x, 0, z), 44) for x, z in P]))
    o = cut(o, join([lathe([(CY1 - 0.7, 0), (CY1 - 0.7, 5.5), (CY1 + 0.3, 6.1), (CY1 + 0.3, 0)], 44, (x, 0, z)) for x, z in P]), join([lathe([(CY0 - 0.3, 0), (CY0 - 0.3, 7.0), (CY0 + 0.35, 7.0), (CY0 + 0.35, 6.2), (CY0 + 0.9, 5.9), (CY0 + 0.9, 0)], 44, (x, 0, z)) for x, z in P]))
    o = cut(o, prism([(x * 1.012, A + (z - A) * 1.012) for x, z in star()], 'y', CY0 - 2, CY0 + 2.6), cyl(CY0 - 2, CY1 + 4, 5.15, 'y', (0, 0, A), 48))
    c = m.add('cylinder', o, 'steel', wear=0.8, brush='ry', rough=0.03, dens=1.1, label='cylinder')
    m.add('cylinder', lathe([(CY1 - 1, 5.3), (CY1 - 1, 6.35), (CY1 + 2.4, 6.35), (CY1 + 2.4, 5.3)], 64, (0, 0, A), closed=True, r=.35), 'steel_dark', brush='ry', label='gas_ring')
    for i in range(6): t = math.radians(90 + 60 * i); m.mark(marks.text(str(i + 1), 2.0), (CR * math.cos(t - .19), CY0 + 3.3, A + CR * math.sin(t - .19)), (math.cos(t - .19), 0, math.sin(t - .19)), (0, 1, 0), kind='engrave', depth=0.16, on=c, color=INK)
def star(n=9):
    """Ejector star: a disc that leaves room for the chambers."""
    p = [];
    for i in range(6):
        a = math.radians(60 * i); b0 = [(10.6 * math.cos(a + t), 10.6 * math.sin(a + t)) for t in (-0.10, 0.10)]; p += [(x, A + z) for x, z in b0]
        c = (R * math.cos(math.radians(60 * i + 30)), R * math.sin(math.radians(60 * i + 30))); d = math.degrees(math.atan2(b0[1][1] - c[1], b0[1][0] - c[0])); w = 60 * i + 30 + 180; k = (d - w + 180) % 360 - 180
        p += [(c[0] + 6.0 * math.cos(math.radians(w + k * f)), A + c[1] + 6.0 * math.sin(math.radians(w + k * f))) for f in np.linspace(0.97, -0.97, n)]
    return p
def ejector(m):
    o = prism(star(), 'y', CY0 + 0.1, CY0 + 2.55); o = bevel(o, 0.18, 1, 40, warn=False); m.add('ejector', o, 'steel', wear=0.7, brush='z', dens=1.2, tp=False, label='star')
    p = []
    for i in range(6):                                                              # ratchet: six saw teeth
        for t, q in ((0.0, 6.2), (0.30, 6.4), (0.62, 6.0), (0.70, 4.3), (0.97, 4.1)): a = 2 * PI * (i + t) / 6; p.append((q * math.cos(a), A + q * math.sin(a)))
    r = prism(p, 'y', CY0 - 1.5, CY0 + 0.6); r = cut(r, cyl(CY0 - 3, CY0 + 0.2, 1.75, 'y', (0, 0, A), 32)); m.add('ejector', tidy(r, 0.22, 2, 40, warn=False), 'steel_dark', wear=1.1, dens=1.3, tp=False, label='ratchet')
    m.add('ejector', lathe([(CY0 - 0.9, 0), (CY0 - 0.9, 1.2), (CY0 - 0.4, 1.5), (CY0 + 0.4, 1.5)], 28, (0, 0, A)), 'steel', brush='ry', tp=False, dens=1.3, label='centre_pin')
    m.add('ejector', lathe([(CY0 + 2, 0), (CY0 + 2, 2.7), (122.5, 2.7), (122.5, 0)], 40, (0, 0, A)), 'steel', brush='ry', wear=0.9, dens=0.8, label='rod')
    m.add('ejector', knurl((0, 121.6, A), (0, 1, 0), 3.7, 9.6, 1.05, 0.32, 0.9), DARK, wear=1.2, dens=1.2, label='rod_head'); m.add('ejector', lathe([(131, 0), (131, 1.9), (132.4, 1.9), (133.0, 1.2), (133.0, 0)], 24, (0, 0, A)), 'steel', tp=False, label='rod_tip')
def round44(at, n=28):
    """The kit's .44 cartridge with fewer triangles: case, bullet, primer."""
    L, rr, rb, rs, rn, zn, zs, r, oal = parts.ROUNDS['44']; o = L + (oal - L) * .1; t = lambda p, k=n: orient(lathe(p, k, axis='z'), at, (0, 1, 0))
    return t([(.35, 0), (.35, 2.3), (0, 2.45), (0, rr - .25), (.25, rr), (1.0, rr), (1.3, rb), (L, rb - .1), (L, rn - .45), (L - 3, rn - .45), (L - 3, 0)]), t([(L - 2, 0), (L - 2, r)] + [(o + (oal - o) * k, r * (.45 + .55 * (1 - k ** 2.4))) for k in (0, .4, .65, .85, 1)] + [(oal + .02, 0)]), t([(.32, 0), (.12, 1.5), (.1, 1.95), (.4, 2.2)], 20)
def rounds(m):
    for i in range(6):
        x, z = chamber(i); case, bullet, primer = round44((x, CY0 - 1.05, z))
        k = m.add('rounds', case, 'brass', twin='case', brush='ry', wear=0.6, dens=1.25, tp=False, label=f'case{i}'); m.add('rounds', primer, 'brass', twin='primer', wear=0.6, dens=1.25, color=(.62, .50, .30), tp=False, label=f'primer{i}'); m.add('bullets', bullet, 'copper', twin='bullet', brush='ry', wear=0.7, tp=False, label=f'bullet{i}')
        if not i: m.mark(marks.text('.44 ARA', 1.15, 0.12), (x, CY0 - 1.05, z + 4.4), (0, -1, 0), kind='engrave', depth=0.1, on=k)
