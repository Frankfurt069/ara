"""Clear magazines, flat on top of the gun: rounds lie across, a turret at the back turns them into line with the barrel, follower and springs in front.
magazine: 40 rounds in two layers. gross: 50 rounds, a third layer in a hump between turret and bridge. schnell: carrying strap clamped round the turret of the standard magazine.
The clear shell is material `glass`; src/weapons/arms/natter57/index.js gives it its smoky colour and hides rounds as they are fired."""
from kit import *
from dims import *
from chassis import px
STEP, HUMP = ROWS[1] - ROWS[0], (-72.0, -61.0)     # height of a layer; the hump slopes down between these
A, E = -170, 53                                    # rear and front end of the clear shell
def round57(at, n=18):
    """5.7x28, light: rim, groove, body, shoulder, neck; bullet to the left, as they lie in the magazine. Without the underside, which nobody can see."""
    c = lathe([(.25, 0), (.25, 1.9), (0, 2.2), (.15, 3.8), (1.2, 3.95), (1.5, 3.4), (2.6, 3.4), (3.1, 3.95), (22.8, 3.95), (25, 3.2), (28.8, 3.2)], n, axis='z'); b = lathe([(28, 0), (28, 2.85), (31, 2.85), (34, 2.45), (37.2, 1.6), (39.6, .7), (40.5, 0)], n, axis='z'); out = []
    for q in (c, b):
        q = orient(q, (20.2 + at[0], at[1], at[2]), (-1, 0, 0)); q, down = split(q, lambda _, k: k.z < -.55); bpy.data.objects.remove(down); out.append(q)
    return out
def profile(y, g, hump):
    """Section (x, z) of the shell at y, g = how much larger."""
    t = 0 if not hump or y >= HUMP[1] else STEP if y <= HUMP[0] else STEP * (1 - (lambda u: u * u * (3 - 2 * u))((y - HUMP[0]) / (HUMP[1] - HUMP[0]))); return rnd([(-23 - g, 87.8), (23 + g, 87.8), (23 + g, 104 + g + t), (18.6 + g * .6, 108.2 + g + t), (-18.6 - g * .6, 108.2 + g + t), (-23 - g, 104 + g + t)], [1, 1, 3, 3, 3, 3], 4)
class Local:
    """Model in the frame of a socket: what is drawn in gun space comes out relative to `at`."""
    def __init__(s, m, at): s.m, s.at = m, Vector(at)
    def add(s, n, o, *a, **k): return s.m.add(n, move(o, tuple(-s.at)), *a, **k)
    def mark(s, art, at, *a, **k): return s.m.mark(art, tuple(Vector(at) - s.at), *a, **k)
    def node(s, n, at=None, parent=None, **k): return s.m.node(n, tuple(Vector(at) - s.at) if at else (0, 0, 0), parent, **k)
def turret(m, N, up=0.0, w=23.4):
    """Drum housing, cap ring, feed mouth underneath, lug of the latch. The housing stands 0.4 proud of the clear shell."""
    y1 = MAGY[0]; t = prism(rnd([(-w, A + 3), (w, A + 3), (w, -196), (12, y1), (-12, y1), (-w, -196)], [1, 1, 6, 5, 5, 6]), 'z', 85.2, 108.8 + up); t = bevel(t, 1.3, 3); t = cut(t, cyl(107.0 + up, 125, 17.6, 'z', (0, -188, 0), 48)); t = cut(t, join([px(stad(-178 - i * 5.4, 98 + up / 2, 2.6, 10 + up, 0, 3), s, 21.8, 40) for i in range(3) for s in (-1, 1)]))
    bevel_at(t, .4, lambda x, y, z: z > 106.5 + up and math.hypot(x, y + 188) < 18.2 or (abs(x) > 21 and 92 < z < 104 + up), 2, 50); t = m.add(N, t, 'polymer', color=BLK, wear=1.2, dens=1.15 if not up else .8, label='turret')
    d = lathe([(104, 0), (104, 16.9), (108.6, 16.9), (109.4, 16.1), (109.4, 12.4), (108.2, 11.6), (108.2, 4.6), (109.0, 4.0), (109.0, 0)], 52, (0, -188, up + .2), axis='z', r=[0, 0, .3, .3, .3, .3, .3, .3, 0], rn=2); d = cut(d, join([move(turn(prism(rnd([(6.4, -1.5), (10.4, -2.4), (10.4, 2.4), (6.4, 1.5)], .9, 3), 'z', 107.2, 112), 'Z', 60 * i), (0, -188, up + .2)) for i in range(6)])); m.add(N, bevel(d, .3, 1, 45, warn=False), 'polymer', color=(.034, .035, .036), wear=1.3, dens=1.2, twin='drumcap', label='drumcap')
    m.add(N, screw((0, -188, 109.0 + up), (0, 0, 1), 2.8, .7, 'cross', 'button', 24), 'steel', dens=1.2, tp=False, twin='drumscrew', label='drumscrew'); m.add(N, cut(cyl(80.5, 90, 13.5, 'z', (0, -190, 0), 36, .8), box((0, -190, 80), (9, 60, 10))), 'polymer', color=BLK, dens=.5, twin='mouth', label='mouth')
    m.add(N, bevel(cut(box((0, y1 - 1.0, 101), (17, 8, 8)), box((0, y1 - 5, 104.4), (30, 5, 5))), .7, 2), 'polymer', color=BLK, wear=1.6, twin='maglug', label='maglug')
def body(m, N, hump=False):
    """Clear shell with flat cross ribs, lower frame with the count, floor, front cap, rounds, follower, springs."""
    sec = lambda g, y: [(x, y, z) for x, z in profile(y, g, hump)]; R = [sec(-.6, A), sec(-.3, A + .6)]; end = lambda y: E
    ribs = [y for y in (-134, -91, -48, -5, 38)]; ramp = list(np.linspace(*HUMP, 7)) if hump else []
    for y in sorted(ribs + ramp): R += [sec(0, y - 2.6), sec(.75, y - 1.7), sec(.75, y + 1.7), sec(0, y + 2.6)] if y in ribs else [sec(0, y)]
    R += [sec(0, E - .6), sec(-.6, E)]; inn = [[(x * .905, y, 98 + (z - 98) * .83) for x, z in profile(y, 0, hump)] for y in [E] + ramp[::-1] + [A]]; m.add(N, loft(R + inn, closed=True), 'glass', smooth=40, tp=False, label='shell')
    left = lambda n: FIRST + (n / 2 - .5 if not hump else (n / 3 if n <= 30 else n / 2 - 5) - .4) * PITCH_R       # place of the last round when n are left
    for s in (-1, 1):
        f = px(rnd([(A - 2, 84.5), (E + 2, 84.5), (E + 2, 92.2), (A - 2, 92.2)], .8), s, 20.6, 23.9); f = m.add(N, bevel(f, .5, 2), 'polymer', color=BLK, wear=1.2, dens=1.1 if not hump else .8, label='runner'); top = 50 if hump else 40
        for n in range(10, top + 1, 10): m.mark(marks.text(str(n).replace('0', 'O'), 3.7, .125), (s * 23.9, left(n), 88.5), (s, 0, 0), kind='print', color=(.66, .64, .56), on=f, wear=.5)
        for n in range(5, top, 10): m.mark(marks.stripe(.8, 2.6), (s * 23.9, left(n), 88.5), (s, 0, 0), kind='print', color=(.66, .64, .56), on=f, wear=.5)
    m.add(N, bevel(prism(rnd([(-20.4, 86.6), (20.4, 86.6), (20.4, 88.6), (-20.4, 88.6)], .3), 'y', A + 1, E - 1), .2, 1), 'polymer', color=BLK, dens=.2, twin='floor', label='floor')
    c = loft([[(x * k, y, 98 + (z - 98) * k - (.4 if z < 90 else 0)) for x, z in profile(E, .5, False)] for y, k in ((E - 2, 1), (MAGY[1] - 2.5, 1), (MAGY[1], .93))]); m.add(N, bevel(c, .6, 2, 25), 'polymer', color=BLK, wear=1.3, dens=.8, twin='frontcap', label='frontcap')
    m.node('rounds', MAG, N, moves=True)
    for i in range(PER_ROW):
        for r in range(3 if hump and i < 10 else 2): ca, bu = round57((0, FIRST + (i + .5 * (r % 2)) * PITCH_R, ROWS[0] + r * STEP)); m.add('rounds', ca, 'brass', tp=False, dens=.75, twin='rc', label='round'); m.add('rounds', bu, 'copper', tp=False, dens=.75, twin='rb', label='bullet')
    fy = FIRST + (PER_ROW + .5) * PITCH_R - 3.6; m.node('follower', (0, fy, 98), N, moves=True); f = box((0, fy + 6, 97.7), (39, 11, 13.6), 1.5); f = cut(f, join([cyl(fy + 8, fy + 20, 5.6, 'y', (s * 10.5, 0, 97.7), 32) for s in (-1, 1)]), box((0, fy + 3, 105), (8, 4, 4))); m.add('follower', bevel(f, .7, 2), 'polymer', color=(.42, .085, .018), wear=.7, dens=.8, tp=False, twin='follower', label='follower')
    m.node('mag_spring', (0, E, 98), N, moves=True); m.add('mag_spring', join([spring((s * 10.5, E - .4, 97.7), (s * 10.5, fy + 8, 97.7), 5.0, .5, 9, 5, 12) for s in (-1, 1)]), 'steel', tp=False, dens=.6, twin='magspring', label='magspring')
def magazine(m):
    m.node('magazine', MAG, 'body'); N = m.node('std_magazine', MAG, 'magazine'); m.sock('sock_mag', MAG, 'magazine'); body(m, N); turret(m, N)
    # soldiers see a closed magazine instead of the clear one (natter57.py keeps it out of the first-person file)
    m.node('tp_mag', MAG, N, moves=True); m.add('tp_mag', prism(profile(0, .2, False), 'y', A - 1, E + 1), 'polymer', color=(.085, .060, .030), rough=-.3, wear=.4, dens=.18, label='mag_tp')
def gross(m):
    m.file('parts/gross', tp=False); q = Local(m, MAG); N = q.node('housing'); body(q, N, True); turret(q, N, STEP); m.file('natter57')
def schnell(m):
    """Clamp round the foot of the turret and a wide strap over it: one pull lifts the magazine out."""
    m.file('parts/schnell', tp=False); q = Local(m, MAG); N = q.node('housing'); o = lambda g: rnd([(-23.4 - g, -175.5), (-23.4 - g, -196.3 - g * .4), (-12.2 - g * .4, -211 - g), (12.2 + g * .4, -211 - g), (23.4 + g, -196.3 - g * .4), (23.4 + g, -175.5)], [0, 6 + g, 5 + g, 5 + g, 6 + g, 0])
    b = prism(o(1.7) + o(-.5)[::-1], 'z', 85.8, 92.2); b = q.add(N, bevel(b, .55, 2), 'polymer', color=(.42, .085, .018), wear=1.0, dens=1.1, label='clamp')
    for s in (-1, 1): q.add(N, screw((s * 24.9, -179.6, 89), (s, 0, 0), 1.9, .7, 'torx', 'button'), 'steel', twin='clampscrew', tp=False, label='clampscrew')
    P = smooth2([(-24.7, 87.5), (-24.9, 97), (-24.4, 107), (-20.2, 114.6), (-11, 118.6), (0, 119.8), (11, 118.6), (20.2, 114.6), (24.4, 107), (24.9, 97), (24.7, 87.5)], 4); st = prism(band(P, [2.4 + 1.6 * max(0, 1 - abs(i / (len(P) - 1) - .5) / .2) for i in range(len(P))]), 'y', -195, -181); q.add(N, bevel(st, .7, 2, 50), 'rubber', color=(.030, .031, .032), wear=.8, dens=1.0, label='strap').pattern('ribs', rect(0, -188, 27, 11), 'z', 2.4, .4, side=1)
    m.mark(marks.symbol('arrow', 5), tuple(Vector((-25.1, -188, 89)) - Vector(MAG)), (-1, 0, 0), kind='engrave', depth=.2, on=b, color=(.6, .58, .5)); m.file('natter57')
