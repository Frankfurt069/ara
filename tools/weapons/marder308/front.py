"""Free-float tube, gas system, stainless barrel, muzzle device."""
from kit import *
from dims import *
TAU = 2 * math.pi
def ring_line(r, flat, low, n=60):
    """Tube section: circle with flats at both sides and below."""
    return [(max(-flat, min(flat, r * math.cos(TAU * i / n))), max(low, B + r * math.sin(TAU * i / n))) for i in range(n)]
def on_tube(o, a, r=TR): return move(turn(o, 'Y', a), (r * math.sin(math.radians(a)), 0, B + r * math.cos(math.radians(a))))      # a = degrees from the top towards +x
def handguard(m):
    y0, y1 = HG; out = ring_line(TR, FLAT, 60.2); inn = ring_line(TR - 2.6, FLAT - 2.4, 62.6); f = lambda pts, y: [(u, y, v) for u, v in pts]
    g = loft([f(out, y0), f(out, y1), f(inn, y1), f(inn, y0)], closed=True, breaks=(1, 2, 3))
    slot_ = lambda ys, w, l: join([prism(rect(0, y, w, l, w / 2 - .01, 2), 'z', -9, 7) for y in ys]); lean = lambda ys, w, l, k: join([prism([(u, y + v) for v, u in slant(0, 0, l, w, k, w * .42, 2)], 'z', -9, 7) for y in ys])
    side = [245 + 40 * i for i in range(7)]; c = [join([on_tube(slot_(side, 7, 32), s * 90, FLAT) for s in (-1, 1)]), on_tube(slot_([225, 265, 305], 7, 32), 180, 23.8)]
    c += [join([on_tube(lean([214 + 40 * i for i in range(8)], 9.5, 27, s * 5), s * 47) for s in (-1, 1)]), join([on_tube(slot_([225 + 40 * i for i in range(8)], 6.6, 27), s * 130) for s in (-1, 1)])]
    g = cut(g, *c); g = cut(g, prism([(531, 40), (560, 40), (560, 74), (541, 74)], 'x', -40, 40))
    vis = lambda x, y, z: y > 541 - .034 * (z - 40) - 9.5 and (y > 539 or z < 74) or y < 185     # both ends; the painted rounding does the windows
    bevel_at(g, .5, vis, 1, 38); g = cut(g, *[cyl(min(s * 16, s * 30), max(s * 16, s * 30), 5.6, 'x', (0, 207, B), 28) for s in (-1, 1)])
    inn = part(g, lambda c, n: n.x * c.x + n.z * (c.z - B) < -.45 * math.hypot(c.x, c.z - B)); low = part(g, lambda c, n: c.z < 71 or c.x > 21.5)
    h = m.add('body', g, 'anodised_grey', wear=.8, dens=0.75, label='tube'); m.add('body', inn, 'anodised', wear=.3, tp=False, dens=0.2, label='tube_in'); h2 = m.add('body', low, 'anodised_grey', wear=.85, dens=0.55, label='tube_low'); h = [h, h2]
    # clamp band at the rear and slim ring at the front, both slightly proud
    b = loft([f(ring_line(TR + 1.5, FLAT + 1.3, 58.8), y0 + .1), f(ring_line(TR + 1.5, FLAT + 1.3, 58.8), y0 + 13), f(ring_line(TR - 1, FLAT - 1, 61.4), y0 + 13), f(ring_line(TR - 1, FLAT - 1, 61.4), y0 + .1)], closed=True, breaks=(1, 2, 3)); b = cut(b, box((0, 190, 112), (15, 40, 14)), box((0, 190, 58), (3.0, 40, 9))); m.add('body', bevel(b, .5, 1), 'anodised_grey', wear=1.1, dens=0.8, label='clamp_band')
    lug = bevel(prism(rnd([(185.4, 52.6), (195.6, 52.6), (196.6, 60.3), (184.8, 60.3)], [2.4, 2.4, 0, 0]), 'x', -9.4, 9.4), .7, 2); lug = cut(lug, box((0, 190, 55), (2.2, 40, 11))); m.add('body', lug, 'anodised_grey', wear=1.1, label='clamp_lug')
    for s in (-1, 1): m.add('body', screw((s * 9.2, 190.6, 56.6), (s, 0, 0), 2.9, 1.7, 'torx', n=24), 'steel_dark', wear=1.2, twin='clampscrew', dens=1.2, label='clampscrew'); m.add('body', screw((s * (FLAT + 1.2), 190.9, B), (s, 0, 0), 3.0, 1.1, 'torx', 'button', 24), 'phosphate', wear=1.3, twin='bandscrew', dens=1.3, label='bandscrew'); m.add('body', cup((s * (FLAT - .3), 207, B), (s, 0, 0), 6.6), 'steel_dark', wear=1.1, twin='qdh', dens=1.2, label='qd_hg')
    r = split_y(prism(mirror([(5.6, 107.6), (5.6, 111.4), (10.6, 115.7), (10.6, 116.4), (8.5, TOP)]), 'y', y0 + .5, y1 - .8, strip=False), [slot(k + .5) for k in range(15, 47, 3)]); r = cut(r, join([box((0, y, TOP), (28, 5.23, 6)) for y in slots_y(y0, y1 - .8, slot(13))]), join([prism(slant(208 + 40 * i, 109.4, 22, 3.6, 2, 1.0, 1), 'x', -9, 9) for i in range(8)])); bevel_at(r, .35, lambda x, y, z: z > TOP - 1, 1); m.add('body', r, 'anodised_grey', wear=.8, dirt=.5, dens=0.95, smooth=30, label='hg_rail')
    # dovetail for bipod and hand stop
    d = prism(mirror([(0, 61.6), (7, 61.6), (12.4, 64.2), (12.4, 58.6), (19.0, 55.2), (19.0, 52.9), (17.7, ARCA), (0, ARCA)]), 'y', 322, 526, strip=False); d = cut(bevel(split_y(d, [364, 404, 444, 484]), .5, 1), join([prism(rect(0, 344 + 40 * i, 8, 26, 3.99, 2), 'z', 40, 58.2) for i in range(5)]), join([box((s * 19.6, 332 + 10 * i, 52), (3.6, 4.4, 8)) for i in range(1, 20, 3) for s in (-1, 1)])); m.add('body', d, 'anodised', wear=1.4, dens=0.5, label='dovetail')
    for y in (364, 484): m.add('body', screw((0, y, 58.0), (0, 0, -1), 3.0, 2.4, 'hex', n=22), 'steel_dark', twin='dovescrew', tp=False, label='dovescrew')
    for y in (328.5, 519.5): m.add('body', pin((0, y, ARCA + .1), (0, 0, -1), 2.4, .5, False, n=16), 'steel', twin='dovestop', brush='rz', label='dovestop')
    # marks
    for i, k_ in enumerate(range(14, 46, 4)): m.mark(marks.text(f'H{i + 1}', 2.5, .12), (0, slot(k_) + P / 2, TOP), (0, 0, 1), (0, 1, 0), kind='laser')
    m.mark(marks.text('SLZ 15', 3.4, .1), (-FLAT, 517.5, B), (-1, 0, 0), kind='laser', on=h); m.mark(marks.crystal(7.5), (-FLAT, 221, B), (-1, 0, 0), kind='laser', on=h); m.mark(marks.crystal(7.5), (FLAT, 221, B), (1, 0, 0), kind='laser', on=h)
def gas(m):
    a, b = GAS; m.add('body', gear((0, 184, B), (0, 1, 0), 18.6, 26, 9, 1.7, .4), 'phosphate', brush='ry', tp=False, dens=0.4, label='barrelnut')
    m.add('body', bevel(prism(ring_line(TR - .7, FLAT - .7, 61.0, 48), 'y', 182.4, 187), .5, 1), 'phosphate', dens=.5, tp=False, label='rear_plate')
    g = union(cyl(a, b, 15.8, 'y', (0, 0, B), 56, .8), prism(rnd(mirror([(0, 107), (4.4, 107), (6.4, 104), (6.4, 92), (0, 92)]), [0, 1, 2, 0, 0, 0, 0, 2, 1]), 'y', a + 1.2, b - 1.2)); g = cut(g, cyl(a - 3, b + 3, 11, 'y', (0, 0, B), 32)); m.add('body', g, 'nitride', brush='ry', dens=0.5, label='gasblock')
    m.add('body', rod([(0, 160, 102.4), (0, 200, 102.4), (0, 230, 101.4), (0, 330, 101.4), (0, a + 3, 101.4)], 2.5, 18), 'steel', brush='ry', dens=0.4, label='gastube'); m.add('body', screw((0, b - 1.4, 101.6), (0, 1, 0), 2.5, 1.4, 'slot', n=26), 'steel_dark', dens=.9, tp=False, label='gasscrew')
    for y in (459, 473): m.add('body', screw((15.4, y, B), (1, 0, 0), 2.4, .8, 'torx', n=22), 'steel_dark', twin='gbscrew', tp=False, label='gbscrew')
def barrel(m):
    m.node('std_barrel', (0, SEAT, B), 'body'); fl = lambda i, n, y: -1.7 * max(0, math.cos(6 * TAU * i / n)) ** .8 if 246 < y < 430 or 552 < y < 612 else 0
    run = lambda y0, y1, r0, r1, k: [(y0 + (y1 - y0) * i / k, r0 + (r1 - r0) * i / k) for i in range(k + 1)]; ends = lambda y0, y1, r0, r1, k: [(y0 - 1, r0)] + [(y0 + d, r0) for d in (1, 3, 6)] + run(y0 + 10, y1 - 10, r0, r1, k) + [(y1 - d, r1) for d in (6, 3, 1)] + [(y1 + 1, r1)]
    prof = [(SEAT - 6, 0), (SEAT - 6, 13.6), (214, 13.6), (219, 13.0)] + ends(246, 430, 13.0, 12.2, 3) + [(446, 12.0), (449, 11.1), (484, 11.1), (486, 11.0)] + ends(552, 612, 11.0, 11.0, 2) + [(SHOULDER - 5, 11.0), (SHOULDER - 4, 10.6), (SHOULDER - 1, 10.6), (SHOULDER, 10.2), (SHOULDER, 0)]
    b = lathe(prof, 60, (0, 0, B), wob=fl); bk = part(b, lambda c, n: c.y < 532); bb = m.add('std_barrel', b, 'steel', brush='ry', color=INOX, wear=.6, rough=.12, dens=0.85, label='barrel'); m.add('std_barrel', bk, 'steel', brush='ry', color=INOX, wear=.6, rough=.12, dens=0.28, label='barrel_back')
    m.add('std_barrel', geo.lathe([(SHOULDER - 1, 0)] + [(SHOULDER - 1 + i * 2, 7.9 if i % 2 else 6.8) for i in range(9)] + [(656, 0)], 14, (0, 0, B)), 'steel', dens=1.0, tp=False, label='thread')
    m.add('std_barrel', lathe([(653.4, 0), (653.4, 6.9), (656.8, 6.9), (656.8, 5.0), (655.4, 3.95), (630, 3.95), (630, 0)], 48, (0, 0, B), r=[0, 0, .8, .4, 0, 0, 0], rn=4), 'steel', brush='ry', label='crown'); m.mark(marks.text('7.62x51  1/10', 2.6), (-11.0, 624, B), (-1, 0, 0), kind='laser', wrap=11.0, on=bb)
def hider(m):
    m.node('std_muzzle', (0, SHOULDER, B), 'body'); Y = SHOULDER
    m.add('std_muzzle', lathe([(Y - .2, 7.4), (Y - .2, 11.6), (Y + 1.2, 12.0), (Y + 2.4, 11.4), (Y + 2.4, 7.4)], 40, (0, 0, B), closed=True), 'steel_dark', brush='ry', label='washer')
    # collar with fine teeth for a quick coupling, wrench flats, body with three long windows on a slant and a closed front ring
    m.add('std_muzzle', lathe([(Y + 2, 0), (Y + 2, 11.6), (Y + 2.8, 12.8), (Y + 6.6, 12.8), (Y + 7.4, 11.6), (Y + 7.4, 0)], 88, (0, 0, B), wob=lambda i, n, y: -.9 * (0, .9, 1, .1)[i % 4] if Y + 2.4 < y < Y + 7 else 0), 'nitride', wear=1.2, brush='ry', dens=1.2, label='teeth')
    o = lathe([(Y + 6.8, 0), (Y + 6.8, 11.0), (Y + 9.4, 11.0), (Y + 11.4, 12.2), (Y + 19, 12.2), (Y + 21, 11.6), (Y + 44, 11.6), (Y + 46, 12.3), (Y + 51.4, 12.3), (Y + 54, 10.6), (Y + 54, 6.6), (Y + 51, 5.6), (Y + 49, 8.4), (Y + 22, 8.4), (Y + 17, 5.4), (Y + 17, 0)], 48, (0, 0, B), r=[0, .5, 0, 0, 0, 0, 0, 0, 1.2, .5, 0, 0, 0, 0, 0, 0], wob=lambda i, n, y: 0)
    o = cut(o, join([box((s * 15.2, Y + 14.0, B), (8, 9.6, 30)) for s in (-1, 1)])); w = [prism(slant(0, Y + 33.4, 5.0, 23.4, 4.2, 2.3, 2), 'z', 3, 18) for _ in range(5)]; o = cut(o, join([move(turn(q, 'Y', a), (0, 0, B)) for q, a in zip(w, (0, 60, 120, 240, 300))]))
    m.add('std_muzzle', o, 'nitride', wear=1.0, edge=.7, brush='ry', dirt=1.4, dens=0.9, label='flashhider')
