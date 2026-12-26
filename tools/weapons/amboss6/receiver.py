"""Receiver of pressed steel, front block, trigger housing with safety, bolt group, charging handle, folding rear sight."""
from kit import *
from dims import *
def shell_(m):
    o = prism(rnd(mirror([(0, 96.6), (19.6, 96.6), (19.6, 51.5), (14.6, 45.6), (0, 45.6)]), [0, 1.8, 5, 4, 0, 4, 5, 1.8], 4), 'y', *RECV)
    o = cut(o, box((0, 145, 85), (33.4, 174, 62)), box((0, 10, 73), (33.4, 112, 38)), cyl(226, 262, 15.2, 'y', (0, 0, B), 56), cyl(226, 262, 10.9, 'y', (0, 0, GZ), 48))
    # pressed fields: long and flat, as a die leaves them
    o = cut(o, prism(rnd([(-46, 61), (68, 61), (76, 68.5), (76, 80), (-38, 80), (-46, 73)], 4.5), 'x', -30, -18.5), join([prism(rect(104, 63.4 + i * 7, 40, 3.8, 1.8), 'x', -30, -18.5) for i in range(3)]), prism(rnd([(138, 58), (198, 58), (198, 84), (131, 84), (131, 66)], 4), 'x', -30, -18.5))
    o = cut(o, prism(rnd([(-46, 61), (80, 61), (88, 68), (88, 76), (-38, 76), (-46, 70)], 4.5), 'x', 18.5, 30), prism(rect(161, 84.6, 134, 5.8, 2.8), 'x', 10, 30), prism(rnd([(156, 56), (222, 56), (222, 75), (163, 75), (156, 68)], 3), 'x', 10, 30))
    bevel(o, .5, 2, 33); i = part(o, lambda c, n: abs(c.x) < 16.9 and 54.2 < c.z < 96.3 and -47 < c.y < 234 and (abs(n.x) > .5 and n.x * c.x < 0 or n.z > .5))
    r = m.add('body', o, 'phosphate', wear=1.0, dens=.92, label='receiver'); m.add('body', i, 'phosphate', dens=.4, wear=1.0, keep=True, tp=False, label='receiver_inside')
    for s in (-1, 1):                                                                     # folded seam the cover closes on
        m.add('body', bevel(prism(rnd([(s * 18, 91.6), (s * 21.9, 91.6), (s * 21.9, 95.8), (s * 18, 95.8)], .8), 'y', -57, 231), .45, 2), 'phosphate', wear=1.4, dens=.95, label='seam')
        for y in (-38, 40, 122): m.add('body', rivet((s * 19.6, y, 86.4), (s, 0, 0), 2.3, .8), 'phosphate', wear=1.3, twin='riv', tp=False, label='rivet')
        for y in (-48, 24, 88, 132): m.add('body', rivet((s * 19.4, y, 55), (s, 0, 0), 2.3, .8), 'phosphate', wear=1.3, twin='riv', tp=False, label='rivet')
    m.mark(marks.text('AMBOSS 6', 6.4, .10), (-18.5, 43, 70.8), (-1, 0, 0), depth=.2, color=CREAM, on=r); m.mark(marks.crystal(9), (-13.4, -28, 43.4), (-1, 0, 0), depth=.18)
    m.mark(marks.text('MG LEICHT  KAL. 5.56x45\nSALZWERK  NR 6-0071', 2.3), (-18.5, -11, 70.4), (-1, 0, 0), kind='laser', on=r); m.mark(marks.code(8, seed=66), (-18.5, 188, 77), (-1, 0, 0), kind='laser', on=r)
    m.mark(marks.text('NUR MIT\nOFFENEM\nVERSCHLUSS\nLADEN', 2.4), (-18.5, 156, 70), (-1, 0, 0), kind='print', color=CREAM, on=r); m.mark(marks.text('AMBOSS 6', 5, .10), (18.5, 14, 68.6), (1, 0, 0), depth=.2, on=r)
    # frame round the ejection port, lower lip throws the cases down and away
    f = plate([(152, 52.4), (226, 52.4), (226, 78.6), (161, 78.6), (152, 70)], 'x', 19.0, 21.2, 0, corner=4, holes=[rnd([(156, 56), (222, 56), (222, 75), (163, 75), (156, 68)], 3)]); m.add('body', bevel(f, .5, 2), 'phosphate', wear=1.3, dens=.9, label='port_frame')
    d = prism(rnd([(19.5, 56.6), (20.4, 57.2), (27.0, 51.4), (26.0, 50.2), (19.5, 53.6)], .5), 'y', 160, 218); m.add('body', bevel(d, .4, 2), 'steel_dark', wear=1.5, label='port_lip')
    # rear roof
    t = prism(rnd(mirror([(0, 101), (12, 101), (18.6, 97.4), (18.6, 95), (0, 95)]), [0, 3, 1.5, 0, 0, 0, 1.5, 3]), 'y', -57.4, 60.2); t = cut(t, prism([(63, 96.4), (57, 96.4), (54.5, 104), (63, 104)], 'x', -9, 9), join([box((0, -50 + i * 4.2, 101.2), (19, 2.0, 1.6)) for i in range(8)])); t = m.add('body', bevel(t, .5, 2), 'phosphate', wear=1.3, dens=1.15, label='roof')
    for s in (-1, 1): m.add('body', screw((s * 9, 46, 101), (0, 0, 1), 2.7, .9, 'torx', 'button', 28), 'steel_dark', wear=1.3, dens=1.2, tp=False, twin='roofscrew', label='roof_screw')
    m.mark(marks.text('6-0071', 3.0), (0, 38.5, 101), (0, 0, 1), (0, 1, 0), kind='engrave', depth=.14, on=t)
def trunnion(m):
    """Riveted front block, barrel lock, end plate, bracket for the box."""
    for s in (-1, 1):
        p = plate([(207, 51.6), (249, 51.6), (249, 90.2), (214, 90.2), (207, 83)], 'x', *sorted((s * 19.1, s * 21.6)), .5, 2, corner=3.5); m.add('body', p, 'phosphate', wear=1.2, dens=.95, label='trunnion_plate')
        for y, z in ((213.5, 57.5), (213.5, 79), (242.5, 57.5), (242.5, 84), (228, 56.4)): m.add('body', rivet((s * 21.6, y, z), (s, 0, 0), 2.9, 1.0, 16), 'phosphate', wear=1.4, dens=1.1, twin='rivbig', tp=False, label='rivet_big')
    # barrel lock: spring lever on the left, thumb pad with ribs
    lv = prism(rnd([(224, 66), (238, 64), (246, 70), (246, 80), (236, 82), (226, 76)], [3, 3, 3, 3, 3, 3]), 'x', -25.4, -21.2); lv = cut(lv, join([turn(box((-25.8, 229.5 + i * 2.7, 73), (1.8, 1.3, 11)), 'X', 0) for i in range(5)])); m.add('body', bevel(lv, .45, 2), 'steel_dark', wear=1.5, dens=1.3, label='barrel_lock'); m.add('body', stud((-21.6, 243, 75), (-1, 0, 0), 2.6, 4.4), 'steel', dens=1.1, label='lock_pin')
    # front face ring that takes the barrel
    m.add('body', lathe([(246, 15.3), (246, 18.4), (253.6, 18.4), (254.4, 17.6), (254.4, 15.3)], 56, (0, 0, B), closed=True, r=.4), 'phosphate', brush='ry', wear=1.2, label='barrel_ring')
    e = plate([(-21.4, 47), (-15, 42), (15, 42), (21.4, 47), (21.4, 95), (16, 100), (-16, 100), (-21.4, 95)], 'y', PLATE, RECV[0] + .4, .8, 2, corner=3); m.add('body', e, 'phosphate', wear=1.3, label='end_plate')
    m.add('body', rod([(-20, -62, 86), (-26, -62, 87), (-29.4, -62, 84), (-29.4, -62, 66), (-26, -62, 63), (-20, -62, 64)], 1.9, 16), 'steel_dark', wear=1.5, dens=.9, label='sling_loop')
    k = cut(prism(rnd(mirror([(0, 47), (13, 47), (13, 43.4), (16.6, 41.6), (16.6, 38.6), (0, 38.6)]), [0, 0, 1, 1, 1, 0, 1, 1, 1, 0]), 'y', 146, 236), join([box((0, 160 + i * 21, 38.6), (40, 9, 3)) for i in range(4)])); m.add('body', bevel(k, .4, 2), 'phosphate', wear=1.2, dens=.6, label='box_bracket')
    for y in (118, 131): m.add('body', screw((0, y, 42.6), (0, 0, -1), 2.6, 1.4, 'hex', 'cap', 24), 'steel_dark', tp=False, twin='floorscrew', label='floor_screw')
def frame(m):
    """Trigger housing, hung in with a pin at the back, safety lever on both sides."""
    p = [(-53, 53), (-53, 41.5), (-44, 36), (-33, 33), (24, 29.4), (36, 32.4), (80, 32.4), (100, 38.6), (112, 42.6), (141, 42.6), (141, 53)]; o = prism(rnd(p, [0, 4, 8, 8, 12, 5, 12, 12, 12, 2, 0], 5), 'x', -14.4, 14.4)
    o = cut(o, box((0, 54, 30), (8.4, 36, 24)), join([prism(rnd([(90, 42), (104, 45.6), (134, 45.6), (134, 50), (90, 50)], 1.6), 'x', s * 13.4, s * 22) for s in (-1, 1)]), join([prism(rnd([(-42, 41), (-14, 38), (-14, 49), (-42, 49)], 2.5), 'x', s * 13.4, s * 22) for s in (-1, 1)]), join([prism(rnd([(33, 37), (74, 37), (78, 41), (78, 49), (33, 49)], 2.5), 'x', s * 13.4, s * 22) for s in (-1, 1)]))
    f = m.add('body', bevel(o, .7, 2), 'polymer', color=BLK, wear=1.1, dens=.95, label='housing')
    for s in (-1, 1):
        m.add('body', stud((s * 14.4, -47, 46), (s, 0, 0), 3.0, 1.1), 'steel', wear=1.4, brush='rx', twin='framepin', label='frame_pin'); m.add('body', stud((s * 13.4, 70, 44.6), (s, 0, 0), 2.4, .8), 'steel', wear=1.3, brush='rx', twin='framepin2', label='frame_pin2')
        m.add('body', stud((s * 13.4, 50, 43), (s, 0, 0), 1.8, .5, 14), 'steel_dark', tp=False, twin='trigpin', label='trigger_pin')
    g = guard(smooth2([(82, 37), (82.5, 16), (77, 3), (64, -4.5), (44, -5.5), (28, -2), (18, 6)], 6), 11.5, 3.2, 1.0); m.add('body', g, 'phosphate', wear=1.3, dens=.75, label='guard'); m.add('body', bevel(box((0, 80, 33.4), (11.5, 9, 6)), .8, 2), 'phosphate', label='guard_foot')
    m.node('trigger', (0, 50, 43), 'body'); m.add('trigger', trigger((0, 50, 43), 7.6, 36, 7, 5.4), 'steel_dark', wear=1.2, dens=1.1, brush='x', label='blade')
    m.node('safety', (0, 4, 42.6), 'body', moves=True)
    for s in (-1, 1):
        lv = union(lathe([(0, 0), (0, 6.0), (3.2, 6.0), (3.2, 0)], 28, axis='z', r=.5), prism(rnd([(-3.8, -3), (-3.2, 21), (2.2, 22.6), (4.0, 19), (4.0, -3)], 1.5), 'z', 1.0, 4.4)); lv = cut(lv, join([box((0, 9.5 + i * 2.5, 4.9), (14, 1.2, 1.6)) for i in range(5)])); bevel(lv, .4, 2); lv = move(turn(lv, 'Z', -96 if s > 0 else 96), rot('Y', 90 * s)); lv = turn(lv, 'X', 180 if s < 0 else 180); move(lv, (s * 14.3, 4, 42.6)); m.add('safety', lv, 'phosphate', wear=1.5, dens=1.25, label='safety_lever'); m.add('safety', stud((s * 17.4, 4, 42.6), (s, 0, 0), 2.6, .5), 'steel', wear=1.3, tp=False, twin='safepin', label='safety_pin')
        m.mark(marks.symbol('safe', 5.2), (s * 14.4, -8, 36.6), (s, 0, 0), depth=.15, color=CREAM, on=f, reach=3); m.mark(marks.symbol('auto', 5.2), (s * 14.4, 21.5, 34.8), (s, 0, 0), depth=.15, color=RED, on=f, reach=3)
def bolt(m):
    """Carrier with cam track and feed roller, bolt head, operating rod to the gas piston. Rest: closed. Travel 105 back."""
    m.node('bolt', (0, 164, B), 'body')
    o = prism(rnd(mirror([(0, 90.6), (9, 90.6), (14.6, 84), (14.6, 64.6), (10, 61), (0, 61)]), [0, 2, 4, 3, 2, 0, 2, 3, 4, 2], 4), 'y', 98, 208); o = cut(o, prism([(94, 86), (112, 86), (128, 94), (94, 94)], 'x', -20, 20), prism(slant(172, 78, 40, 6.6, 12, 3.2), 'x', 9.6, 20), join([prism(rect(138, 72 + i * 7, 48, 2.6, 1.2), 'x', s * 13.6, s * 20) for s in (-1, 1) for i in range(2)]), prism(rnd([(-4, 180), (4, 180), (4, 212), (-4, 212)], 0), 'z', 86, 96))
    m.add('bolt', bevel(o, .5, 2), 'nitride', wear=1.7, brush='y', dens=.62, label='carrier')
    m.add('bolt', lathe([(200, 0), (200, 9.4), (222, 9.4), (222, 8.4), (231, 8.4), (231, 5.2), (229, 5.0), (229, 0)], 40, (0, 0, B), r=[0, 0, .4, .4, .4, .2, 0, 0]), 'steel', brush='ry', wear=1.2, dens=.6, label='bolt_head')
    lug = [prism([(x, B + z) for x, z in arc(0, 0, 13.0, 45 * k - 13, 45 * k + 13, 4) + arc(0, 0, 7, 45 * k + 13, 45 * k - 13, 3)], 'y', 222.6, 229.6) for k in range(8)]; m.add('bolt', bevel(join(lug), .4, 1), 'steel', wear=1.4, brush='ry', dens=.6, tp=False, label='lugs')
    m.add('bolt', cyl(88, 99.6, 3.6, 'z', (0, 121, 0), 28, .4), 'steel', wear=1.2, dens=.7, tp=False, label='roller_pin'); m.add('bolt', lathe([(92.4, 0), (92.4, 5.6), (98.6, 5.6), (98.6, 0)], 32, (0, 121, 0), 'z', r=.5), 'steel', wear=1.5, dens=.7, tp=False, label='roller')
    rd = prism(rnd(rect(0, 57.4, 13, 9.4), 2.6), 'y', 100, 236); m.add('bolt', bevel(rd, .5, 1), 'steel_dark', wear=1.4, brush='y', dens=.35, tp=False, label='op_rod')
def charge(m):
    """Handle on the right, folds up; it stays in front while firing."""
    m.node('charge', (19.6, 218, 84.6), 'body'); y = 218
    m.add('charge', bevel(prism(rect(y - 5, 84.6, 26, 9.2, 3), 'x', 19.7, 22.6), .5, 2), 'steel_dark', wear=1.5, dens=1.0, label='charge_slide')
    m.add('charge', bevel(box((17.4, y - 5, 84.6), (6, 22, 5.0)), .4, 1), 'steel_dark', tp=False, dens=.5, label='charge_tongue')
    h = prism(rnd([(22, y - 5), (22, y + 5.4), (29, y + 5.4), (34, y + 3.2), (52, y + 1.6), (58, y - 2.4), (58, y - 9), (52, y - 10.6), (31, y - 7.4)], [0, 1.5, 3, 10, 4, 4, 4, 12, 6]), 'z', 80.4, 89.2); h = cut(h, join([box((38.5 + i * 3.1, y + 3.0, 85), (1.4, 5, 12)) for i in range(6)])); m.add('charge', bevel(h, 1.0, 3), 'phosphate', wear=1.6, dens=1.0, label='charge_handle')
    m.add('charge', stud((28, y - .6, 89.2), (0, 0, 1), 2.8, .6), 'steel', wear=1.3, dens=1.2, label='charge_pin', brush='rz')
def rear_sight(m):
    o = prism(rnd([(-9, 99.6), (34, 99.6), (34, 103), (25, 109.6), (0, 109.6), (-9, 104)], [0, 0, 1.5, 3, 3, 1.5]), 'x', -13.6, 13.6)
    for s in (-1, 1): o = union(o, prism(rnd([(-3, 106), (28, 106), (23.6, 121), (19, 124.4), (9, 124.4), (3.4, 121)], [0, 0, 5, 3, 3, 5]), 'x', *sorted((s * 9.4, s * 13.6))))
    o = cut(o, box((0, 34.6, 101.4), (6, 9, 2.4))); b = m.add('body', bevel(o, .6, 2), 'nitride', wear=1.4, dens=1.35, label='sight_base')
    m.add('body', knurl((13.4, 17, 114.6), (1, 0, 0), 6.0, 5.4, 1.3, .42, .8, 'straight'), 'nitride', wear=1.5, dens=1.4, label='windage'); m.add('body', screw((18.8, 17, 114.6), (1, 0, 0), 2.6, .5, 'slot', n=28), 'steel', dens=1.3, tp=False, label='windage_screw'); m.add('body', screw((-13.6, 17, 114.6), (-1, 0, 0), 3.0, 1.1, 'slot', n=28), 'steel_dark', wear=1.2, dens=1.3, tp=False, label='sight_screw')
    m.mark(marks.ticks(9, 1.7, 2.4, 1.5, 4), (0, -9, 101.9), (0, -1, 0), kind='engrave', color=CREAM, on=b, depth=.12); m.mark(marks.text('L   R', 2.2), (0, -5.0, 106.8), (0, -.78, .62), (0, .62, .78), kind='engrave', color=CREAM, on=b, depth=.12)
    m.node('sight', (0, REAR[1], REAR[2]), 'body', moves=True); m.node('flip_rear', REAR, 'sight', moves=True); y0, y1 = 11.2, 15.0
    out = [(-6.6, 108.6), (6.6, 108.6), (6.6, 118), (4.6, 125), (4.6, AIM - 7.8)] + arc(0, AIM, 8.2, -56, 236, 26) + [(-4.6, AIM - 7.8), (-4.6, 125), (-6.6, 118)]; l = prism(rnd(out, [1, 1, 5, 6, 1] + [0] * 27 + [1, 6, 5]), 'y', y0, y1); l = cut(l, lathe([(y0 - 1, 0), (y0 - 1, 5.6), (y0 + 1.6, 4.0), (y1 - .5, 4.0), (y1 + 1, 5.4), (y1 + 1, 0)], 40, (0, 0, AIM)), prism(rect(0, 129, 3.4, 13, 1.6), 'y', 0, 30))
    m.add('flip_rear', bevel(l, .45, 2), 'nitride', wear=1.2, dens=1.6, label='sight_leaf'); m.add('flip_rear', cyl(-9.2, 9.2, 4.4, 'x', (0, REAR[1], REAR[2]), 32, .5), 'nitride', wear=1.3, brush='rx', dens=1.2, label='sight_knuckle')
