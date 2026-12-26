"""Shared shapes of all ARA sights (millimetres, x right, y to the muzzle, z up, origin on the rail top, line of sight z = 38). Kit: docs/WEAPON-KIT.md."""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
AX = 38.0; RED = (.55, .03, .015); IVORY = (.72, .70, .64)
def gear(at, axis, r, h, teeth, depth=0.8, bev=0.25, duty=0.5, bore=0):
    """The ribbed ring of the kit with a third of its triangles."""
    p = []
    for i in range(teeth):
        for t, q in ((0.5 - duty / 2 - 0.08, r - depth), (0.5 - duty / 2 + 0.06, r), (0.5 + duty / 2 - 0.06, r), (0.5 + duty / 2 + 0.08, r - depth)): a = 2 * PI * (i + t) / teeth; p.append((q * math.cos(a), q * math.sin(a)))
    o = prism(p, 'z', 0, h); o = cut(o, cyl(-1, h + 1, bore, 'z', n=64)) if bore else o; return orient(bevel(o, bev, 1, 60), at, axis)
def disc(r, y, z=AX, n=64, x=0): return lathe([(0, r), (0, 0)], n, (x, y, z), 'y')
def glasspane(outline, y): return prism(outline, 'y', y, y + 0.6)
def foot(m, node, y0, y1, h=8.0, w=14.2, waist=None, lever=True, bolts=(0,), mat='anodised', sfx=''):
    """Clamp around a 21.2 mm rail: fixed left half with hook, loose jaw on the right, cross bolts, throw lever or hex nuts."""
    t = waist or w - 1.6
    body = [(-w, -1.0), (-w, -4.4), (-w + 1.4, -6.4), (-9.0, -6.4), (-8.6, -5.6), (-11.0, -2.9), (-8.0, 0.12), (8.0, 0.12), (8.9, 0.9), (8.9, h - 1.8), (t, h - 1.6), (t, h), (-t, h), (-w, h - 2.2)]
    o = prism(body, 'y', y0, y1); L = y1 - y0
    if L > 26: o = cut(o, join([prism(rnd([(y0 + L * f - 4.5, -7), (y0 + L * f + 4.5, -7), (y0 + L * f + 3, -1.6), (y0 + L * f - 3, -1.6)], 1), 'x', -20, -11.4) for f in (0.3, 0.7)]))
    p = m.add(node, bevel(o, 0.45, 2), mat, wear=1.15, label='foot')
    jaw = [(9.2, 0.6), (9.2, h - 2.1), (w - 0.4, h - 2.1), (w, h - 3.4), (w, -4.4), (w - 1.4, -6.4), (9.0, -6.4), (8.6, -5.6), (11.0, -2.9), (8.6, -0.3)]
    m.add(node, bevel(prism(jaw, 'y', y0 + 1.2, y1 - 1.2), 0.4, 2), mat, wear=1.4, label='jaw')
    m.add(node, box((0, (y0 + y1) / 2 // 10.01 * 10.01 + 0.0, -0.9), (14, 4.7, 2.6)), 'steel', dens=0.4, tp=False, label='lug')
    for y in bolts:
        z = 2.6; m.add(node, screw((-w + 0.05, y, z), (-1, 0, 0), 2.9, 1.7, 'torx'), 'steel_dark', wear=1.2, dens=1.2, tp=False, twin='footbolt' + sfx)
        if lever:
            m.add(node, lathe([(0, 0), (0, 5.4), (3.4, 5.4), (4.2, 4.6), (4.2, 0)], 40, (w - 0.2, y, z), 'x', r=0.3), 'phosphate', wear=1.4, label='cam')
            a = rnd([(-4.6, -3.6), (3.6, -4.4), (13, -3.2), (24, -2.5), (27, -0.6), (26, 2.0), (12, 2.4), (3, 4.4), (-3.4, 4.0)], 1.6); a = [(y - u, z + v) for u, v in a]
            l = prism(a, 'x', w + 1.1, w + 4.3); l = cut(l, join([box((w + 4.6, y - 17 - i * 2.2, z), (1.5, 0.9, 12)) for i in range(4)])); m.add(node, bevel(l, 0.45, 2), 'phosphate', wear=1.6, brush='y', label='lever')
            m.add(node, screw((w + 4.0, y, z), (1, 0, 0), 2.5, 0.9, 'hex', 'button'), 'steel', wear=1.2, dens=1.2, tp=False)
        else: m.add(node, nut((w - 0.1, y, z), (1, 0, 0), 4.2, 3.0), 'steel_dark', wear=1.3, dens=1.1)
    return p
def turret(m, node, at, axis, r=8.5, h=9, boss=10, cap='coin', ticks=40, base=4.0, label='turret', wear=1.3, up=(0, 0, 1)):
    """Adjuster on a boss: skirt with scale, knurled drum, coin slot or plain top. `at` = where it leaves the tube."""
    A = Vector(axis).normalized(); P = Vector(at)
    m.add(node, orient(lathe([(-0.4 if boss < 11 else -3, 0), (-0.4 if boss < 11 else -3, boss), (base * 0.5, boss), (base * 0.75, boss - 0.7), (base, boss - 0.9), (base, 0)], 48, axis='z', r=0.35, rn=1), P, A), 'anodised', wear=0.9, label=label + '_boss')
    m.add(node, orient(lathe([(0, 0), (0, r + 0.25), (h * 0.24, r + 0.25), (h * 0.27, r - 0.6), (h * 0.33, r - 0.6), (h * 0.33, 0)], 48, axis='z', r=[0,.18,.18,0,0,0], rn=1), P + A * (base + 0.15), A), 'anodised', wear=wear, brush=None, dens=1.3, label=label + '_skirt')
    m.add(node, knurl(P + A * (base + 0.1 + h * 0.3), A, r, h * 0.7, 2.0, 0.5, 0.75), 'anodised', wear=wear + 0.2, dens=1.3, label=label + '_knurl')
    if cap == 'coin':
        t = lathe([(0, 0), (0, r - 1.4), (0.7, r - 1.9), (0.7, 0)], 48, axis='z'); t = cut(t, box((0, 0, 0.8), (r * 1.9, 1.5, 1.0))); m.add(node, orient(turn(t, 'Z', 28), P + A * (base + h - 0.05), A), 'steel_dark', wear=1.3, dens=1.2, tp=False, label=label + '_top')
    return P + A * (base + h + 0.65)
def eyecup(m, node, y, r, ri, rub=True): m.add(node, lathe([(y - 1.5, ri), (y - 1.5, r - 0.4), (y - 0.4, r + 0.3), (y + 2.4, r + 0.3), (y + 2.4, ri)], 72, (0, 0, AX), 'y', closed=True, r=0.35), 'rubber', label='eyecup')
def mini(m, sfx='', o=(0, 0, 0), M=None, base='screws'):
    """Open reflex sight for pistols and the canted mount: window 22 x 17, axis 17 mm above its seat. M turns everything (canted)."""
    N = lambda n: n + sfx; MM = M or Matrix.Translation(o); D = lambda v: (MM.to_3x3() @ Vector(v)); at = lambda v: MM @ Vector(v)
    def add(n, ob, mat, **k): return m.add(N(n), move(ob, MM), mat, **k)
    Z = 17.0
    low = rnd([(-23, 0.05), (-23, 5.2), (-20.5, 7.4), (-6, 7.4), (4, 6.8), (17, 6.8), (21, 5.6), (22, 3.6), (22, 0.05)], [0.4, 1.2, 1.4, 2, 2, 2, 1.4, 1, 0.4]); b = prism(low, 'x', -13.6, 13.6)
    b = cut(b, join([prism(rnd([(s * 14.2, -24), (s * 11.6, -24), (s * 12.7, -13), (s * 14.2, -9)], 0.4), 'z', -1, 9) for s in (-1, 1)])); p = add('housing', bevel(b, 0.55, 2), 'anodised', wear=1.2, dens=1.2, label='deck' + sfx)
    # Frame around the window: outer shape with sloped shoulders, sides run down to the deck
    out = rnd([(-14.0, 4), (-14.0, Z + 6.2), (-10.4, Z + 11.2), (10.4, Z + 11.2), (14.0, Z + 6.2), (14.0, 4)], [0, 2.4, 2.6, 2.6, 2.4, 0], 5); inn = rnd([(-11.1, Z - 8.7), (-11.1, Z + 5.2), (-8.3, Z + 8.7), (8.3, Z + 8.7), (11.1, Z + 5.2), (11.1, Z - 8.7)], [1, 1.6, 1.9, 1.9, 1.6, 1], 5)
    f = prism(out, 'y', 3.5, 14.0); f = cut(f, prism(inn, 'y', 2, 16)); f = cut(f, join([prism([(2, Z + 12), (2, Z + 1.5), (5.4, Z + 12)], 'x', s * 11.8, s * 15) for s in (-1, 1)] )) if False else f
    add('housing', bevel(f, 0.5, 2), 'anodised', wear=1.4, dens=1.3, label='frame' + sfx)
    for s in (-1, 1):                                                                    # buttresses from the frame to the deck
        add('housing', bevel(prism(rnd([(4.2, 6), (4.2, Z + 5), (1.5, Z + 1), (-7, 6.6), (-7, 6)], [0, 1.5, 3, 1.5, 0]), 'x', s * 11.5, s * 13.7), 0.4, 2), 'anodised', wear=1.4, dens=1.2, label='rib' + sfx)
        for i in range(5): add('housing', bevel(box((s * 13.75, -11.5 + i * 1.9, 3.6), (0.9, 1.0, 4.6)), 0.2, 1, warn=False), 'anodised', wear=1.6, tp=False, twin='grip' + sfx)
        add('housing', screw((s * 9.2, -17.2, 7.35), (0, 0, 1), 2.5, 0.5, 'torx', 'button'), 'steel_dark', wear=0.8, dens=1.3, tp=False, twin='deck' + sfx)
        add('housing', orient(knurl((0, 0, 0), (0, 0, 1), 3.4, 1.3, 1.1, 0.25, 0.35), (s * 13.5, 9, 4.4), (s, 0, 0)), 'rubber', dens=1.2, tp=False, label='button' + sfx)
    add('housing', bevel(box((0, -9.4, 7.9), (7.5, 6.5, 2.2), 1.2), 0.35, 2), 'phosphate', dens=1.2, label='emitter' + sfx); add('housing', orient(lathe([(0, 1.0), (0, 1.9), (0.5, 1.9), (0.5, 1.0)], 24, axis='z', closed=True), (0, -6.3, 8.1), (0, 1, 0.55)), 'steel', dens=0.8, tp=False)
    add('housing', screw((0, -19.6, 7.3), (0, 0, 1), 1.7, 0.4, 'slot', 'button'), 'steel', dens=1.3, tp=False); add('housing', screw((13.5, -1.5, 4.0), (1, 0, 0), 1.9, 0.4, 'slot', 'button'), 'steel', dens=1.3, tp=False)
    pane = lambda k: rnd([(-11.3 + k, Z - 9 + k), (-11.3 + k, Z + 5.3), (-8.4, Z + 8.9 - k), (8.4, Z + 8.9 - k), (11.3 - k, Z + 5.3), (11.3 - k, Z - 9 + k)], [1, 1.6, 1.9, 1.9, 1.6, 1], 4)
    add('lens_front', prism(pane(0), 'y', 8.2, 9.8), 'glass'); add('reticle', loft([[(x, 8.0, z) for x, z in pane(0.2)], [(x, 7.9, z) for x, z in pane(0.25)]], cap=True), 'reticle')
    m.mark(marks.text('P-17', 2.3), at((-13.65, 13.6, 4.0)), D((-1, 0, 0)), up=D((0, 0, 1)), kind='engrave', color=IVORY, on=p); m.mark(marks.crystal(4), at((0, -14.6, 7.4)), D((0, 0, 1)), up=D((0, 1, 0)), kind='laser', on=p)
    return p
def scopering(m, node, y, w, r, h0, col=11.0, ears=5.6, mat='anodised', sfx=''):
    """Split ring around the tube with screws on its ears and a waisted column down to the foot."""
    R = r + 3.3; o = cyl(y - w / 2, y + w / 2, R, 'y', (0, 0, AX), 56); o = union(o, prism(rect(0, AX, 2 * (R + ears) - 2, 10.0, 1.2), 'y', y - w / 2 + 0.7, y + w / 2 - 0.7)); c = prism(rnd([(-col, h0 - 1), (-col, h0 + 2), (-col + 2.2, h0 + 6), (-col + 1.2, AX - r * 0.45), (col - 1.2, AX - r * 0.45), (col - 2.2, h0 + 6), (col, h0 + 2), (col, h0 - 1)], [0, 1, 4, 0, 0, 4, 1, 0]), 'y', y - w / 2 + 1.5, y + w / 2 - 1.5); o = union(o, c)
    o = cut(o, cyl(y - w, y + w, r + 0.06, 'y', (0, 0, AX), 56), box((0, y, AX), (4 * R, w * 2, 0.9))); p = m.add(node, bevel(o, 0.35, 1), mat, wear=1.2, label='ring' + sfx)
    for s in (-1, 1):
        for d in (-1, 1): m.add(node, screw((s * (R + ears - 5.0), y + d * w * 0.26, AX + 4.95), (0, 0, 1), 2.0, 1.5, 'torx', n=18), 'steel', wear=1.3, dens=1.2, tp=False, twin='ringscrew')
    return p
def objective(m, y, r, ri, depth=16):
    """Front lens deep in the bell, stepped black bore behind it."""
    m.node('lens_front', (0, 0, 0), 'tube', moves=True); m.add('lens_front', lens((0, y, AX), ri, ri * 0.16, (0, 1, 0), 48, 3), 'glass')
def ocular(m, yb, eye, r, relief, n=64):
    """Everything that stays in the picture while aiming: the eyepiece ring, the reticle in it and the eye point."""
    m.node('ocular', moves=True); m.node('reticle', moves=True); m.node('aim', (0, yb - relief, AX))
    m.add('ocular', lathe([(yb, eye + 1.0), (yb, r - 0.6), (yb + 1.0, r + 0.2), (yb + 5, r + 0.2), (yb + 6, r - 0.5), (yb + 8, r - 0.5), (yb + 8, eye + 0.9), (yb + 5.6, eye + 0.4), (yb + 5.4, eye - 0.25), (yb + 4.2, eye - 0.25), (yb + 3.9, eye + 0.4)], n, (0, 0, AX), 'y', closed=True, r=[.3, .4, .5, .4, .2, 0, 0, 0, 0, 0, 0], rn=2), 'rubber', wear=0.8, dens=1.3, label='eyecup')
    m.add('tube', lathe([(yb + 7.7, r - 2.4), (yb + 7.7, r - 0.5), (yb + 14.5, r - 0.5), (yb + 14.5, r - 2.4)], n, (0, 0, AX), 'y', closed=True), 'rubber', wear=0.8, label='eyecup_sleeve')
    m.add('reticle', disc(eye, yb + 4.9, n=96), 'reticle')
def numbers(m, piece, y, r, items, h=2.0, start=90, step=24, up=(0, 1, 0), color=IVORY):
    """Row of figures around the tube axis."""
    for i, t in enumerate(items): a = math.radians(start - i * step); v = Vector((math.cos(a), 0, math.sin(a))); m.mark(marks.text(t, h), Vector((0, y, AX)) + v * r, v, up=up, kind='engrave', color=color, on=piece, wrap=r)
def drum(m, node, at, axis, r, h, label, text, up, rows=30):
    """Tall target turret: scale with ticks and figures below, knurled grip above, lock ring at the foot."""
    A = Vector(axis).normalized(); P = Vector(at); u = Vector(up)
    m.add(node, orient(lathe([(-4, 0), (-4, r + 1.6), (2.2, r + 1.6), (3.0, r + 0.9), (3.0, 0)], 48, axis='z', r=[0, 0, .4, .3, 0], rn=1), P, A), 'anodised', label=label + '_seat')
    s = m.add(node, orient(lathe([(0, 0), (0, r), (h * 0.42, r), (h * 0.46, r - 0.7), (h * 0.5, r - 0.7), (h * 0.5, 0)], 56, axis='z', r=[0, .2, .2, 0, 0, 0], rn=1), P + A * 3.2, A), 'anodised', wear=1.1, dens=1.5, label=label + '_scale')
    m.add(node, knurl(P + A * (3.2 + h * 0.47), A, r + 0.2, h * 0.53, 2.0, 0.5, 0.8), 'anodised', wear=1.6, dens=1.2, label=label + '_grip'); c = m.add(node, orient(lathe([(0, 0), (0, r - 1.2), (0.7, r - 1.8), (0.7, 0)], 36, axis='z'), P + A * (3.15 + h), A), 'steel_dark', wear=1.3, brush=None, dens=1.4, label=label + '_top')
    w = u.cross(A)
    for i in range(12):
        a = 2 * PI * i / 12; v = u * math.cos(a) + w * math.sin(a); m.mark(marks.text(str(i), 1.7), P + A * (3.2 + h * 0.29) + v * r, v, up=A, kind='engrave', color=IVORY, on=s, wrap=r)
    for i in range(60 if r > 9 else 36):
        k = 60 if r > 9 else 36; a = 2 * PI * i / k; v = u * math.cos(a) + w * math.sin(a); l = 1.5 if i % 5 == 0 else 0.9; m.mark(marks.lines([[(0.2, 0), (0.2, l)]], 0.4, l, 0.2), P + A * (3.5 + l / 2) + v * r, v, up=A, kind='engrave', color=IVORY, on=s, wrap=r)
    m.mark(marks.text(text, 1.8), P + A * (3.85 + h), A, up=u, kind='engrave', color=IVORY, on=c); return P + A * (3.9 + h)
