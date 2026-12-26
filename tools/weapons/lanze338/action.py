"""Receiver, rail, bolt with handle, shroud with safety."""
from kit import *
from dims import *
def receiver(m):
    half = [(0, B + 19.5), (9.5, B + 19.5), (15, B + 16.4), (18.8, B + 8.5), (18.8, 58), (0, 58)]; o = prism(rnd(mirror(half), [0, 3, 6, 8, 1, 0, 1, 8, 6, 3], 5), 'y', *RECV)
    o = cut(o, cyl(-20, BREECH + 1.5, 11.5, 'y', (0, 0, B), 64), cyl(BREECH - 2, BREECH + 22, 7.6, 'y', (0, 0, B), 40))                                      # raceway, chamber
    o = cut(o, prism(rnd([(PORT[0], B - 7.5), (PORT[1], B - 7.5), (PORT[1], B + 10), (PORT[1] - 5, B + 15), (PORT[0] + 9, B + 15), (PORT[0], B + 6)], 4.5), 'x', 5, 30), box((0, 156, 62), (24, 103, 24)))       # port, feed opening
    o = cut(o, prism(rnd([(-14, 56), (15.5, 56), (15.5, B + 6), (11.5, B + 11.5), (-14, B + 11.5)], [0, 4, 4, 5, 0]), 'x', 7, 30))                             # way for the handle
    # flats and relief cuts in both sides
    o = cut(o, join([prism(rnd([(27, B - 6), (96, B - 6), (96, B + 2.5), (91, B + 7), (27, B + 7)], 2.4), 'x', s * 17.6, s * 26) for s in (-1, 1)]), prism(rnd([(112, B - 6), (200, B - 6), (204, B - 1), (204, B + 7), (112, B + 7)], 2.4), 'x', -26, -17.6))
    bevel(o, .5, 2); i = part(o, lambda c, n: (math.hypot(c.x, c.z - B) < 12.6 and n.x * c.x + n.z * (c.z - B) < .1 and c.y < 236) or (abs(c.x) < 12.4 and c.z < 74) or c.z < 59 or n.z > .95 and abs(c.x) < 9)
    r = m.add('body', o, 'nitride', wear=1.1, brush=None, dens=1.15, label='receiver'); m.add('body', i, 'nitride', dens=.4, wear=.8, keep=True, tp=False, label='receiver_inside')
    # gas port in the ring, bolt stop on the left, screws of the rail foot
    for s in (-1, 1): m.add('body', pin((s * 18.8, 231, B + 1), (s, 0, 0), 2.6, .3, False, n=20), 'steel_dark', twin='gasp', label='gas_port')
    m.node('catch', (-18.8, 14, B - 2), 'body', moves=True); c = prism(rnd([(-3, B - 9), (24, B - 9), (26, B - 6), (26, B + 2), (22, B + 5.5), (8, B + 5.5), (-3, B + 1)], 2), 'x', -21.6, -18.2); m.add('catch', bevel(c, .4, 2), 'phosphate', wear=1.4, dens=1.3, label='bolt_stop')
    for i in range(5): m.add('catch', bevel(prism(rnd([(9.6 + i * 2.7, B - 6), (11.1 + i * 2.7, B - 6), (11.1 + i * 2.7, B + 3), (9.6 + i * 2.7, B + 3)], .4, 2), 'x', -22.7, -21.2), .3, 2), 'phosphate', wear=1.6, dens=1.3, tp=False, twin='stoprib', label='stop_rib')
    m.add('catch', pin((-21.6, 1.6, B - 4), (-1, 0, 0), 1.9, .4, n=20), 'steel', label='stop_pin')
    m.mark(marks.text('LANZE 338', 5.0, .11), (-17.6, 158, B + 1.8), (-1, 0, 0), depth=.18, color=(.42, .40, .33), on=r); m.mark(marks.text('KAL. 8.6x70   NR. 0338-117', 2.2, .11), (-17.6, 158, B - 3.6), (-1, 0, 0), kind='laser', on=r); m.mark(marks.crystal(9.5), (-17.6, 118.8, B + .6), (-1, 0, 0), depth=.16, on=r)
    m.mark(marks.code(6, seed=338), (18.8, 220, B + 1), (1, 0, 0), kind='laser', on=r)
def foot(y0, y1, pockets, bev=.5):
    """Base between receiver or handguard and the rail, with slanted pockets in its flanks."""
    f = prism(rnd(mirror([(0, 109.4), (9.6, 109.4), (12.4, 105.5), (15.2, B + 14), (0, B + 14)]), [0, 1, 4, 0, 0, 0, 4, 1], 4), 'y', y0, y1); f = cut(f, join([prism(slant(y, 104.0, 15.4, 5.8, 3.0, 1.6, 2), 'x', s * 9.6, s * 30) for y in pockets for s in (-1, 1)])); return bevel(f, bev, 1)
def top_rail(m):
    m.add('body', foot(-4.5, 244.5, [slot(k) for k in range(-3, 19, 2)]), 'anodised', wear=.75, dens=.9, label='rail_foot')
    m.add('body', rail(-5.2, 245.4, TOP, 4.6, .4, first=slot(-5)), 'anodised', wear=.75, dens=1.25, label='rail')
    for k in (-4, 2, 12, 18): m.add('body', screw((0, slot(k), TOP - 3.1), (0, 0, 1), 2.35, 1.1, 'torx', 'cap', 24, 12 + 31 * k), 'steel_dark', wear=1.1, dens=1.3, tp=False, twin='railscrew', label='rail_screw')
    for k in range(-5, 20):
        if k % 2 == 0: m.mark(marks.text(f'{k // 2 + 3}', 2.1, .1), (-7.6, slot(k) + 5, TOP), (0, 0, 1), (0, 1, 0), kind='print', color=(.42, .41, .37))
def bolt(m):
    n = 60; a, b = 24, 184
    def flute(i, n, y):                                                                  # six spiral flutes that run out softly
        if not a < y < b: return 0
        t = 6 * (i / n + (y - a) / 520) % 1; u = abs(t - .5) / .27; f = min(1, (y - a) / 9, (b - y) / 9); return -1.35 * math.sqrt(max(0, 1 - u * u)) * math.sin(f * PI / 2) if u < 1 else 0
    prof = [(-7, 0), (-7, 10.95), (22, 10.95)] + [(a + (b - a) * i / 22, 10.95) for i in range(23)] + [(190, 10.95), (190, 8.3), (211, 8.3), (212, 7.6), (212, 6.2), (209.6, 6.0), (209.6, 0)]
    m.add('charge', lathe(prof, n, (0, 0, B), wob=flute), 'steel', wear=1.0, brush='ry', dens=.8, label='bolt_body')
    lug = []
    for k in range(3): c = 90 + 120 * k; lug.append(prism([(x, B + z) for x, z in arc(0, 0, 10.95, c - 27, c + 27, 9) + arc(0, 0, 6.5, c + 27, c - 27, 6)], 'y', 197.5, 211.2))
    m.add('charge', bevel(join(lug), .4, 2), 'steel', wear=1.4, brush='ry', label='lugs')
    m.add('charge', bevel(prism([(x, B + z) for x, z in arc(0, 0, 9.3, -6, 26, 6) + arc(0, 0, 7.6, 26, -6, 6)], 'y', 191.5, 212.6), .3, 2), 'steel_dark', tp=False, label='extractor')
    # handle: collar on the bolt, swept arm, turned knob
    m.add('charge', lathe([(-1.5, 9), (-1.5, 11.25), (13.2, 11.25), (13.2, 9)], 64, (0, 0, B), closed=True, r=.3), 'steel_dark', brush='ry', label='collar')
    w = math.radians(-30); ax = Vector((math.cos(w), 0, math.sin(w))); pt = lambda r, y, dz=0: Vector((0, y, B + dz)) + ax * r
    path = [Vector(q) for q in zip(*[[v[0] for v in smooth2([(pt(r, y, dz)[k], 0) for r, y, dz in ((8, 6.4, 0), (16, 6.4, 0), (25, 5.4, 0), (35, 1.2, -.6), (45, -5.5, -2.6), (53, -10.5, -5.0))], 5)] for k in range(3)])]
    arm = sweep(superellipse(0, 0, 9.4, 11.6, 3.0, 32), path, up=(0, 1, 0), scale=lambda t: 1.0 - .30 * min(1, t * 1.35)); m.add('charge', arm, 'steel_dark', wear=1.2, dens=1.25, brush='x', label='handle')
    end = path[-1]; d = (path[-1] - path[-3]).normalized(); K = lambda p, **k: orient(lathe(p, 48, axis='z', **k), end - d * 1.5, d)
    m.add('charge', K([(0, 0), (0, 5.4), (2.6, 5.6), (3.2, 7.4), (5.6, 8.8), (5.6, 0)], r=.5), 'anodised', brush=None, wear=1.4, dens=1.3, label='knob_neck'); m.add('charge', knurl(end + d * 3.6, d, 9.9, 17.5, 1.75, .5, 1.2), 'anodised', wear=1.15, dens=1.3, label='knob')
    m.add('charge', K([(21.5, 0), (21.5, 9.0), (24, 8.6), (26.4, 6.6), (27.0, 4.2), (26.4, 0)], r=1.2), 'anodised', wear=1.5, dens=1.3, brush=None, label='knob_end')
def shroud(m):
    """Rear cap of the bolt; it slides but does not turn. Cocking piece in the middle, safety lever on the right."""
    o = lathe([(-6.8, 0), (-6.8, 14.2), (-15, 14.6), (-27, 13.8), (-33.4, 10.6), (-34.2, 9.6), (-34.2, 0)][::-1], 72, (0, 0, B), r=[0, .5, 1.4, 6, 0, .5, 0], rn=4)
    o = cut(o, cyl(-60, -26, 6.3, 'y', (0, 0, B), 40), join([prism(rnd([(-10.5, B - 6), (-10.5, B + 6), (-23, B + 6), (-26.5, B + 2.5), (-26.5, B - 6)], 2), 'x', s * 12.6, s * 30) for s in (-1, 1)]))
    m.add('bolt', bevel(o, .45, 2), 'nitride', wear=1.3, dens=1.35, label='shroud')
    for i in range(4): m.add('bolt', bevel(prism([(x, B + z) for x, z in arc(0, 0, 15.5 - .12 * i, 62, 118, 10) + arc(0, 0, 12, 118, 62, 6)], 'y', -12.4 - i * 3, -10.8 - i * 3), .3, 2), 'nitride', wear=1.5, dens=1.2, tp=False, label='shroud_rib')
    m.add('bolt', lathe([(-39.4, 0), (-39.4, 3.2), (-38.8, 3.9), (-35.6, 3.9), (-35.4, 3.5), (-34.2, 3.5), (-34, 3.9), (-22, 3.9), (-22, 0)], 32, (0, 0, B), r=.15), 'steel', wear=1.2, brush='ry', dens=1.4, label='cocking_piece'); m.add('bolt', tube(-35.6, -34.2, 3.86, 3.0, 40, (0, 0, B), c=.05), 'paint', color=(.42, .018, .010), wear=.6, label='cocked_ring', tp=False)
    m.add('bolt', tube(-34.6, -30, 6.6, 4.2, 40, (0, 0, B), c=.3), 'steel_dark', brush='ry', dens=1.2, tp=False, label='bush')
    m.node('safety', (12.4, -16.5, B - 1), 'bolt', moves=True); m.add('safety', lathe([(12.0, 0), (12.0, 4.7), (15.6, 4.7), (15.6, 0)], 40, (0, -16.5, B - 1), 'x', r=.4), 'steel_dark', dens=1.4, brush='rx', label='safety_hub')
    l = prism(rnd([(-20.0, B - 4.6), (-13.0, B - 4.6), (-13.2, B + 6), (-15.2, B + 16.8), (-22.4, B + 16.8), (-21.6, B + 9)], [2.6, 2.6, 6, 1.4, 1.4, 6]), 'x', 14.4, 17.8); l = cut(l, join([box((18.2, -19, B + 9.4 + i * 2.1), (1.8, 14, 1.0)) for i in range(4)])); m.add('safety', bevel(l, .4, 2), 'steel_dark', wear=1.5, dens=1.4, label='safety_lever')
    m.add('safety', screw((17.8, -16.5, B - 1), (1, 0, 0), 2.2, .5, 'slot', n=28), 'steel', dens=1.3, tp=False, label='safety_screw')
    m.mark(marks.stripe(1.7, 1.7, .5), (12.2, -24.6, B + 7.4), (.86, 0, .51), kind='print', color=(.55, .02, .012)); m.mark(marks.stripe(1.7, 1.7, .5), (12.3, -10.2, B + 7.4), (.86, 0, .51), kind='print', color=(.62, .60, .54))
