"""Clear magazine, flat on top of the gun: two layers of rounds lying across, a turret at the back that turns them into line with the barrel, follower and springs in front.
The clear shell is material `glass`; src/weapons/arms/natter57/index.js gives it its smoky colour and hides rounds as they are fired."""
from kit import *
from dims import *
from chassis import px
def round57(at, n=16):
    """5.7x28, light: rim, body, shoulder, neck; bullet to the left, as they lie in the magazine."""
    c = lathe([(.2, 0), (0, 3.7), (.3, 3.95), (1.1, 3.95), (1.4, 3.4), (2.2, 3.4), (2.9, 3.95), (22.8, 3.95), (25, 3.2), (28.8, 3.2), (28.8, 2.6)], n, axis='z'); b = lathe([(28, 0), (28, 2.85), (31, 2.85), (34, 2.5), (37, 1.75), (39.4, .85), (40.4, .25), (40.4, 0)], n, axis='z'); return [orient(q, (20.2 + at[0], at[1], at[2]), (-1, 0, 0)) for q in (c, b)]
def magazine(m):
    y0, y1 = MAGY; m.node('magazine', MAG, 'body'); m.node('std_magazine', MAG, 'magazine'); m.sock('sock_mag', MAG, 'magazine'); N = 'std_magazine'
    # clear shell with flat cross ribs and rolled lower edge
    sec = lambda g, y: [(x, y, z) for x, z in rnd([(-23 - g, 87.8), (23 + g, 87.8), (23 + g, 104 + g), (18.6 + g * .6, 108.2 + g), (-18.6 - g * .6, 108.2 + g), (-23 - g, 104 + g)], [1, 1, 3, 3, 3, 3], 4)]
    a, b = -170, 53; R = [sec(-.6, a), sec(0, a + .6)]
    for y in (-134, -91, -48, -5, 38): R += [sec(0, y - 2.6), sec(.75, y - 1.7), sec(.75, y + 1.7), sec(0, y + 2.6)]
    R += [sec(0, b - .6), sec(-.6, b)]; inn = [[(x * .905, y, 98 + (z - 98) * .83) for x, _, z in sec(0, 0)] for y in (b, a)]; m.add(N, loft(R + inn, closed=True), 'glass', smooth=40, tp=False, label='shell')
    # turret at the back: drum, cap ring, feed mouth underneath
    t = prism(rnd([(-23, a + 3), (23, a + 3), (23, -196), (12, y0), (-12, y0), (-23, -196)], [1, 1, 6, 5, 5, 6]), 'z', 87.6, 108.4); t = bevel(t, 1.3, 3); t = cut(t, cyl(107.0, 120, 17.6, 'z', (0, -188, 0), 72)); t = cut(t, join([px(slant(-178 - i * 5.4, 98, 2.6, 10, 0, 1.25, 3), s, 21.8, 40) for i in range(3) for s in (-1, 1)])); bevel_at(t, .4, lambda x, y, z: z > 106.5 and math.hypot(x, y + 188) < 18.2 or (abs(x) > 21 and 92 < z < 104), 2, 50); t = m.add(N, t, 'polymer', color=BLK, wear=1.2, dens=1.15, label='turret')
    d = lathe([(100, 0), (100, 16.9), (108.6, 16.9), (109.4, 16.1), (109.4, 12.4), (108.2, 11.6), (108.2, 4.6), (109.0, 4.0), (109.0, 0)], 72, (0, -188, 0), axis='z', r=[0, 0, .3, .3, .3, .3, .3, .3, 0]); d = cut(d, join([turn(move(prism(slant(0, 0, 3.4, 5.4, 0, 1.2, 3), 'z', 107.4, 112), (0, 8.1, 0)), 'Z', 45 * i) for i in range(1)]) if False else join([move(turn(prism(rnd([(6.4, -1.5), (10.4, -2.4), (10.4, 2.4), (6.4, 1.5)], .9, 3), 'z', 107.2, 112), 'Z', 60 * i), (0, -188, 0)) for i in range(6)])); m.add(N, bevel(d, .3, 2, 45, warn=False), 'polymer', color=(.030, .031, .032), wear=1.3, dens=1.2, label='drumcap')
    m.add(N, screw((0, -188, 108.8), (0, 0, 1), 2.8, .7, 'cross', 'button', 32), 'steel', dens=1.2, tp=False, label='drumscrew'); m.add(N, cut(cyl(80.5, 90, 13.5, 'z', (0, -190, 0), 48, .8), box((0, -190, 80), (9, 60, 10))), 'polymer', color=BLK, dens=.5, label='mouth')
    m.add(N, bevel(cut(box((0, y0 - 1.0, 101), (17, 8, 8)), box((0, y0 - 5, 104.4), (30, 5, 5))), .7, 2), 'polymer', color=BLK, wear=1.6, label='maglug')
    # lower frame with the count, front cap
    for s in (-1, 1):
        f = px(rnd([(a - 2, 86.4), (b + 2, 86.4), (b + 2, 92.2), (a - 2, 92.2)], .8), s, 20.6, 23.7); f = m.add(N, bevel(f, .5, 2), 'polymer', color=BLK, wear=1.2, dens=1.1, label='runner')
        for n in (40, 30, 20, 10): m.mark(marks.text(str(n), 3.5, .12), (s * 23.7, FIRST + (n / 2 - .5) * PITCH_R, 89.4), (s, 0, 0), kind='print', color=(.62, .60, .52), on=f)
        for n in (35, 25, 15, 5): m.mark(marks.stripe(.8, 2.6), (s * 23.7, FIRST + (n / 2 - .5) * PITCH_R, 89.4), (s, 0, 0), kind='print', color=(.62, .60, .52), on=f)
    m.add(N, bevel(prism(rnd([(-20.4, 86.8), (20.4, 86.8), (20.4, 88.6), (-20.4, 88.6)], .3), 'y', a, b), .2, 1), 'polymer', color=BLK, dens=.35, label='floor')
    c = loft([[(x * k, y, 98 + (z - 98) * k) for x, _, z in sec(.5, 0)] for y, k in ((b - 2, 1), (y1 - 2.5, 1), (y1, .93))]); m.add(N, bevel(c, .6, 2, 25), 'polymer', color=BLK, wear=1.3, dens=.8, label='frontcap')
    # rounds, two layers; follower and springs move back as the magazine empties
    m.node('rounds', MAG, N, moves=True)
    for i in range(PER_ROW):
        for r in (0, 1):
            ca, bu = round57((0, FIRST + (i + .5 * r) * PITCH_R, ROWS[r])); m.add('rounds', ca, 'brass', tp=False, dens=.75, twin='rc', label='round'); m.add('rounds', bu, 'copper', tp=False, dens=.75, twin='rb', label='bullet')
    fy = FIRST + (PER_ROW + .5) * PITCH_R - 3.6; m.node('follower', (0, fy, 98), N, moves=True); f = box((0, fy + 6, 97.7), (39, 11, 13.6), 1.5); f = cut(f, join([cyl(fy + 8, fy + 20, 5.6, 'y', (s * 10.5, 0, 97.7), 32) for s in (-1, 1)]), box((0, fy + 3, 105), (8, 4, 4))); m.add('follower', bevel(f, .7, 2), 'polymer', color=(.42, .085, .018), wear=.7, dens=.8, tp=False, label='follower')
    m.node('mag_spring', (0, b, 98), N, moves=True); m.add('mag_spring', join([spring((s * 10.5, b, 97.7), (s * 10.5, fy + 8, 97.7), 5.0, .5, 9, 7, 14) for s in (-1, 1)]), 'steel', tp=False, dens=.6, label='magspring')
    # soldiers see a closed magazine instead of the clear one (natter57.py keeps it out of the first-person file)
    m.node('tp_mag', MAG, N, moves=True); m.add('tp_mag', prism([(x, z) for x, _, z in sec(.2, 0)], 'y', a - 1, b + 1), 'polymer', color=(.085, .060, .030), rough=-.3, wear=.4, dens=.25, label='mag_tp')
