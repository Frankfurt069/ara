"""Aluminium chassis, trigger, magazine catch, pistol grip."""
from kit import *
from dims import *
W = 22.0
def body(m):
    top = 67.0
    a = prism(rnd(mirror([(0, top), (18.4, top), (W, top - 4), (W, 46), (16.5, 36), (0, 36)]), [0, 1.5, 3, 5, 5, 0, 5, 5, 3, 1.5], 5), 'y', -57, 247.6)
    # behind the receiver the body gets slimmer and lower, so that the bolt can slide over it
    a = cut(a, join([prism([(s * 40, -70), (s * 40, 4), (s * W, 4), (s * 15.6, -17), (s * 14.6, -28), (s * 14.6, -70)], 'z', 20, 80) for s in (-1, 1)]), prism(rnd([(-70, 64), (-11, 64), (-6.5, 70), (-6.5, 80), (-70, 80)], [0, 6, 1, 0, 0]), 'x', -40, 40))
    w = prism(rnd([(94.8, 50), (100.5, 3), (102, 1), (209.5, 6), (212.5, 9), (219.7, 50)], [0, 2, 2, 2, 2, 0]), 'x', -20.6, 20.6); a = union(a, w)
    g = prism(rnd([(108, 40), (103, 1.5), (98, -9.5), (90, -14.5), (52, -15.5), (40.5, -9), (35, 8), (27, 39)], [0, 4, 8, 5, 9, 9, 10, 0], 6), 'x', -8.6, 8.6); a = union(a, g)
    a = cut(a, prism(rnd([(44, 33.5), (39, 26), (42.5, 2), (50.5, -10.8), (88, -10.2), (93, -4), (94.5, 33.5)], [4, 5, 7, 7, 6, 8, 5], 6), 'x', -30, 30))                      # room for the finger
    a = cut(a, prism(rect(0, 155, 31.4, 101.4, 3), 'z', -20, 90), prism(rect(0, 67, 11, 38, 3), 'z', 28, 55), prism(rnd([(-3.5, 57), (17.5, 57), (17.5, 90), (-3.5, 90)], [4, 4, 0, 0]), 'x', 13.5, 40))         # magazine well, trigger, notch for the handle
    # flared mouth of the well
    a = cut(a, loft([[(x, y, z) for x, y in rect(0, 155, sx, sy, 3)] for z, sx, sy in ((-6, 41.0, 111), (6.2, 31.0, 101))], strip=False))
    # weight cuts: slanted pockets in the well, long recess above it, cuts in the slim part
    a = cut(a, join([prism(slant(122 + i * 20, 29, 11.5, 27, 5, 2.6, 3), 'x', s * 19.1, s * 26) for s in (-1, 1) for i in range(4)]), join([prism(rnd([(106, 52.4), (197, 52.4), (203, 58), (203, 61.6), (106, 61.6)], 1.8, 3), 'x', s * 20.7, s * 26) for s in (-1, 1)]), join([prism(rnd([(-49, 41), (-23, 41), (-20, 45), (-20, 56), (-49, 56)], 3, 3), 'x', s * 12.6, s * 26) for s in (-1, 1)]))
    a = cut(a, cyl(5, 30, 5.4, 'x', (0, -40, 48.5), 28), cyl(-30, -4, 5.4, 'x', (0, -34.5, 48.5), 28))
    a = cut(a, prism(rnd([(-9.5, -53), (9.5, -53), (9.5, -22), (-9.5, -22)], 2.2, 3), 'z', 62.9, 70)); bevel(a, .6, 2); i = part(a, lambda c, n: abs(c.x) < 15.8 and 104 < c.y < 206 and c.z < 66 or abs(c.x) < 6 and 47 < c.y < 87 and c.z > 34 or n.z > .95 and abs(c.x) < 18 and c.y > -4); m.add('body', i, 'coat', color=OLIVE, dens=.35, wear=.8, keep=True, tp=False, label='chassis_inside'); c = m.add('body', a, 'coat', color=OLIVE, wear=1.05, label='chassis')
    for s in (-1, 1):
        m.add('body', screw((s * W, 232, 56), (s, 0, 0), 4.0, 2.2, 'torx', 'cap', 30), 'steel_dark', wear=1.2, dens=1.2, twin='bigscrew', label='chassis_screw'); m.add('body', screw((s * W, 90, 54), (s, 0, 0), 4.0, 2.2, 'torx', 'cap', 30), 'steel_dark', wear=1.2, dens=1.2, twin='bigscrew', label='chassis_screw')
        for y in (54, 78): m.add('body', pin((s * W, y, 52), (s, 0, 0), 2.5, .4, False, n=24), 'steel_dark', wear=1.3, dens=1.2, brush='rx', twin='trigpin', label='trigger_pin')
        m.add('body', cup((s * 14.6, -40, 48.5) if s > 0 else (-12.6, -34.5, 48.5), (s, 0, 0)), 'phosphate', wear=.9, dirt=1.5, label='qd_rear')
    m.add('body', bevel(prism(rnd([(24, 46), (44, 46), (47, 49), (47, 59), (24, 59)], 1.5), 'x', -22.6, -21), .35, 2), 'anodised', wear=1.2, label='plate'); m.mark(marks.crystal(9), (-22.6, 35, 52.5), (-1, 0, 0), depth=.2)
    m.mark(marks.text('SALZWERK LS-9', 2.4, .1), (-20.7, 154, 57), (-1, 0, 0), kind='engrave', depth=.14, color=(.42, .40, .33), on=c); m.mark(marks.text('FAHRGESTELL 6061', 1.9, .1), (20.7, 154, 57), (1, 0, 0), kind='laser', on=c)
    m.mark(marks.symbol('warn', 4), (22, 216, 56.4), (1, 0, 0), kind='print', color=(.55, .30, .02), on=c)
    for y in (-26.5, -48.5): m.add('body', screw((0, y, 62.8), (0, 0, 1), 2.7, .9, 'torx', 'cap', 24), 'steel_dark', wear=1.2, dens=1.3, tp=False, twin='tailscrew', label='tail_screw')
    m.mark(marks.crystal(8.5), (0, -37.5, 62.9), (0, 0, 1), (0, 1, 0), depth=.16, on=c)
    # hinge: two knuckles on the chassis, pin with a turned head
    for z0, z1 in ((36.6, 43.2), (55.0, 62.4)):
        m.add('body', bevel(cyl(z0, z1, 6.0, 'z', (SX, HINGE - .5, 0), 36), .5, 2), 'coat', color=OLIVE, wear=1.3, label='knuckle')
        m.add('body', bevel(prism([(SX - 5.4, HINGE + 1), (SX - 3, HINGE + 12), (SX + 10, HINGE + 12), (SX + 5, HINGE + .6)], 'z', z0 + .3, z1 - .3), .4, 2), 'coat', color=OLIVE, wear=1.3, label='knuckle_web')
    m.add('body', lathe([(35.4, 0), (35.4, 3.4), (36.2, 4.0), (63, 4.0), (63.9, 3.3), (63.9, 1.6), (63.2, 1.4), (63.2, 0)], 36, (SX, HINGE - .5, 0), 'z', r=.2, rn=2), 'steel', wear=1.3, brush='rz', dens=1.2, label='hinge_pin')
    rl = m.add('body', bevel(box((9.5, HINGE + 6, 50), (12, 13, 13), 2), .5, 2), 'steel_dark', label='latch_block')
def controls(m):
    m.node('trigger', (0, 66, 40), 'body')
    t = prism(rnd([(61.5, 42), (70.5, 42), (70, 33), (66.5, 25), (65.2, 10), (66.6, 3.2), (63.4, 1.8), (60.8, 9), (61.0, 26)], [1.5, 1.5, 4, 6, 8, 1.2, 1.2, 8, 8], 5), 'x', -3.8, 3.8); t = cut(bevel(t, .8, 2, 40), join([cyl(-9, 9, 1.0, 'x', (0, 63.1 + i * .12, 10.4 + i * 4.6), 18) for i in range(3)])); m.add('trigger', t, 'steel_dark', wear=1.0, dens=1.3, brush='x', label='trigger')
    m.add('trigger', screw((0, 65.8, 6.4), (0, .97, -.1), 1.3, .3, 'hex', 'cap', 20), 'steel_dark', tp=False, label='trigger_screw')
    # paddle behind the magazine, reachable from both sides
    m.node('release', (0, 100, 13), 'body', moves=True)
    side = lambda k: rnd([(95.6 + k, 16), (103, 16), (103, 8), (101, -4), (98.2, -11), (94.4, -10.4), (95.4, 0)], [2, 1, 2, 5, 1.2, 1.2, 6])
    for s in (-1, 1): m.add('release', bevel(prism(side(0), 'x', s * 8.8, s * 11.0), .5, 2), 'phosphate', wear=.95, dens=1.2, label='release_arm')
    m.add('release', bevel(prism(rnd([(101.2, -4.6), (98.4, -11.6), (93.6, -11.0), (95.2, -4)], 1.0), 'x', -10.4, 10.4), .45, 2), 'phosphate', wear=1.0, dens=1.2, label='release_bar')
    for s in (-1, 1): m.add('release', pin((s * 11.0, 99.6, 12.6), (s, 0, 0), 1.8, .4, False, n=16), 'steel', tp=False, twin='relpin', label='release_pin')
def grip_(m):
    S = [((0, 3.5, 40.5), 27.0, 60, 0), ((0, 5.0, 33), 27.6, 52, -4), ((0, 5.6, 23), 28.6, 44, -9), ((0, 4.0, 8), 30.4, 40.0, -13), ((0, 0.4, -10), 31.0, 39.4, -14), ((0, -4.4, -30), 30.0, 38.2, -14), ((0, -9.0, -50), 29.8, 39.4, -13), ((0, -12.6, -66), 31.4, 43.0, -9), ((0, -13.4, -74), 31.6, 44.4, -4)]
    g = m.add('body', grip(S, 56), 'polymer', color=BLK, wear=.95, dens=.9, label='grip')
    side = [(-4, 22), (15, 22), (19, 10), (15, -12), (9, -34), (4, -56), (-14, -62), (-28, -57), (-22, -34), (-15, -12), (-9, 6)]
    for s in (-1, 1): g.pattern('cubes', rnd(side, 4), 'x', pitch=3.4, depth=.34, border=1.0, side=s)
    # back strap with a seam, finger ribs in front, shelf for the thumb
    big = [((0, c[1] - .8, c[2]), w + 1.0, d + 1.4, t) for (c, w, d, t) in S]; line = [(-70, 28), (-17, 28), (-12.5, 10), (-15, -8), (-20, -28), (-25, -48), (-29, -62), (-70, -62)]
    b = bevel(cut(grip(big, 56), prism(rnd(line, [0, 3, 14, 20, 20, 10, 3, 0]), 'x', -30, 30), op='INTERSECT'), .6, 3, 40); b = m.add('body', b, 'rubber', color=BLK, wear=.7, label='backstrap'); b.pattern('ribs', None, 'x', pitch=2.6, depth=.3, angle=90)
    m.add('body', bevel(prism(superellipse(0, -14.0, 29.6, 42.4, 2.6, 44), 'z', -78.6, -73.4), .8, 2), 'rubber', color=BLK, wear=.8, label='grip_floor'); m.mark(marks.crystal(10), (0, -14, -78.6), (0, 0, -1), (0, 1, 0), kind='emboss', depth=.35)
    for s in (-1, 1): m.add('body', screw((s * 14.6, 6, 26), (s, 0, -.12), 2.6, .9, 'hex', 'button', 24), 'steel_dark', tp=False, twin='gripscrew', label='grip_screw')
