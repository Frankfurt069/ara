"""Frag grenade SG-4 and smoke canister RG-2, both in one texture set. Output: public/models/equipment/grenades/{frag,smoke}[.tp].glb and tex/main.
Run: tools/weapons/kit/run.sh tools/equipment/grenades.py mesh clay       then: ... uv bake paint glb --tp 1800
Space: millimetres, z up along the grenade, y forward, origin = centre of the body. The lever lies at the back (-y, against the web of the hand), the ring on the right (+x):
the game throws with the left hand, palm at -x, while the other hand pulls the ring.
Outer shapes, names and markings are our own."""
import sys, math, bisect; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
from kit.geo import hints, new_hint, obj
import bmesh
OUT = '/home/user/ara/public/models/equipment/grenades'
OLIVE, OLIVE2, GREY = (.044, .050, .022), (.030, .034, .017), (.082, .094, .084)
AMBER, TEAL, WHITE = (.62, .225, .012), (.006, .120, .118), (.52, .52, .47)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))

# ---------------------------------------------------------------- sheet metal
def strip(path, width, flange, rib, th=1.2, ribw=3.4, R=1.6):
    """Pressed steel strip along a (y, z) line, side edges turned towards the inside. width, flange, rib: functions of the length along the line in mm."""
    P = [Vector(p) for p in path]; L = [0]; rings = []
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); n = Vector((t.y, -t.x)); s = L[i]; w, f, h = width(s) / 2, flange(s), rib(s)          # n points outwards
        rw = min(ribw, w - R - .3); half = [(0, h)] + [(rw * k, h * (1 - sm(0.25, 1, k))) for k in (.25, .45, .65, .85, 1)] + [(w - R, 0)] + [(w - R + R * math.sin(a), -R + R * math.cos(a)) for a in (.39, .79, 1.18, 1.5708)] + [(w, -R - f)]
        half = [(a, b + .45 * (1 - (a / w) ** 2)) if b > -R * .5 else (a, b) for a, b in half]                                              # slightly domed across
        o = [(-a, b) for a, b in half[:0:-1]] + half; k = len(o); q = []
        for j, (a, b) in enumerate(o):
            d = Vector(o[min(j + 1, k - 1)]) - Vector(o[max(j - 1, 0)]); d.normalize(); q.append((a + d.y * th, b - d.x * th))
        rings.append([(a, p.x + n.x * b, p.y + n.y * b) for a, b in o + q[::-1]])
    return loft(rings, strip=False)
def path_len(p): return sum(math.dist(a, b) for a, b in zip(p, p[1:]))

# ---------------------------------------------------------------- igniter, the same on both; z0 = mouth of the body
Hinge, PinAt = (12.6, 20.2), (-3.5, 18.6)          # (y, z above z0)
def igniter(m, z0, tilt):
    at = lambda o: move(o, (0, 0, z0)); T = lambda n: dict(twin='ig_' + n)
    m.add('body', at(lathe([(-5, 0), (-5, 11.6), (0.6, 11.6), (0.6, 0)], 64, axis='z', r=.3)), 'rubber', label='gasket', dens=.7, **T('gasket'))
    fl = cut(lathe([(0.5, 0), (0.5, 13.4), (4.4, 13.4), (5.4, 11.2), (11, 10.6), (11, 0)], 72, axis='z', r=[0, .5, .5, .8, 0, 0]), join([turn(box((0, 14.2, 2.4), (4.6, 4.2, 9)), 'Z', 60 * i + 30) for i in range(6)]))
    m.add('body', at(bevel(fl, .35, 2, 40)), 'phosphate', wear=1.4, label='flange', **T('flange'))
    h = prism(rnd([(-10.2, 5), (-10.2, 17.6), (-6.6, 22.6), (3.8, 22.6), (7.0, 20.8), (9.6, 23.4), (15.4, 23.4), (16.2, 17.2), (11.2, 11.6), (11.2, 5)], [2, 2, 2.4, 1.6, 1.4, 2.4, 2.4, 2, 2.5, 2], 5), 'x', -7.2, 7.2)
    h = cut(h, box((0, -.6, 21.4), (7.2, 15.6, 11)), box((0, 14, 20), (8.6, 8.6, 11.2)), join([prism(rect(2.6, 10.2, 11.5, 4.4, 1.6), 'x', s * 6.2, s * 9) for s in (-1, 1)]))
    m.add('body', at(bevel(h, .55, 2)), 'phosphate', wear=1.5, label='head', **T('head'))
    for s in (-1, 1): m.mark(marks.text('Z-3', 2.9, .1), (s * 6.2, 2.6, z0 + 10.2), (s, 0, 0), kind='emboss', depth=.22, reach=.8)
    m.add('body', at(cyl(-8.0, 8.0, 1.35, 'x', (0, *Hinge), 28, .3)), 'steel', brush='rx', wear=1.2, label='hinge_rod', **T('rod'))
    # striker with its torsion spring, seen when the lever is gone
    st = prism(band(smooth2([(3.6, 17.8), (1.4, 21.4), (-2.2, 22.3), (-6.6, 21.6)], 6), 1.5), 'x', -2.6, 2.6)
    m.add('body', at(bevel(st, .3, 2)), 'steel', brush='y', label='striker', **T('striker')); m.add('body', at(cyl(-4.6, 4.6, 1.1, 'x', (0, 3.6, 18.4), 20)), 'steel_dark', label='striker_rod', tp=False, **T('strod'))
    for s in (-1, 1): m.add('body', at(spring((s * 1.2, 3.6, 18.4), (s * 3.5, 3.6, 18.4), 1.9, .33, 3, 8, 14)), 'steel_dark', label='spring', tp=False, **T(f'spring{s}'))
    m.add('body', at(orient(lathe([(-1, 0), (-1, 1.9), (.35, 1.9), (.35, 1.3), (.1, 1.2), (.1, 0)], 28, axis='z', r=.08), (0, -4.6, 15.7), (0, 0, 1))), 'brass', label='cap', tp=False, **T('cap'))
    # cotter pin: doubled wire with an eye; ends spread
    y, z = PinAt; zz = z0 + z; m.node('pin', (8.6, y, zz)); e = -13.2; r = .82; X = -1                       # drawn for the left side, X = -1 mirrors it
    eye = [(X * (e + 2.35 * math.cos(a)), y, zz + 2.35 * math.sin(a)) for a in [math.radians(28 + 304 * i / 26) for i in range(27)]]
    legs = lambda s, d: [(-9.9, y, zz + s * .86), (-7, y, zz + s * .84), (0, y, zz + s * .84), (8.6, y, zz + s * .84), (9.6, y, zz + s * (.95)), (10.7, y, zz + s * (1.0 + d * .35)), (11.9 - .2 * d, y, zz + s * (1.0 + d)), (12.6 - .5 * d, y, zz + s * (1.0 + d * 2.1))]
    line = [(X * a, b, c) for a, b, c in legs(1, 1.7)[::-1]] + eye + [(X * a, b, c) for a, b, c in legs(-1, 2.6)]; m.add('pin', rod([tuple(q) for q in smooth3(line, 3)], r, 14), 'steel', wear=1.1, rough=-.04, label='cotter', twin='ig_cotter')
    # pull ring: 1.3 turns of wire, hangs in the eye
    R, w = 13.2, 1.02; e *= X; m.node('ring', (e, y, zz), 'pin'); tl = rot('Y', tilt * X); a0 = math.radians(-60)
    turns = [(.05 + 1.12 * (t - .65) * sm(0.0, 1, abs(t - .65) / .35) * 1.0, R * math.sin(a0 + 2 * PI * t), -R + 1.3 + R * math.cos(a0 + 2 * PI * t)) for t in [i * 1.3 / 104 for i in range(105)]]
    o = rod(turns, w, 16); move(o, tl); move(o, (e, y, zz)); m.add('ring', o, 'steel', wear=1.1, rough=-.06, label='ring', twin=f'ig_ring')
    c = tl @ Vector((0, 0, -R)); m.sock('pull', (e + c.x, y, zz + c.z), 'ring')
def smooth3(pts, n):
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]; k = max(1, min(n, round((c - b).length / .5)))
        for j in range(k): t = j / k; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]
def lever(m, z0, down, mat, **k):
    """down: rest of the line in body space (y, z), from behind the head to the tip."""
    H = (Hinge[0], Hinge[1] + z0); m.node('lever', (0, *H)); top = 25.2 + z0
    line = [(H[0] - 1.2, H[1] - 3.6), (H[0] + 2.1, H[1] - 3.5), (H[0] + 3.9, H[1] - 1.0), (H[0] + 3.7, H[1] + 2.0), (H[0] + 1.8, H[1] + 4.3), (H[0] - 1.4, top), (4, top + .1), (-5, top), (-9.5, top - .8)] + down
    path = smooth2(line, 9); path = resample(path, 1.5); path = path[:-4] + resample(path[-5:], .4)[4:]; L = path_len(path); tip = lambda s: 0 if s < L - 4.2 else 4.2 - math.sqrt(max(0, 4.2 ** 2 - (s - L + 4.2) ** 2)); s0 = 13.5; s1 = s0 + 17.5
    fl = lambda s: .5 + 6.6 * sm(s0 - 3, s0 + .5, s) * (1 - sm(s1 - .5, s1 + 4, s)); wd = lambda s: 17.0 - 2.6 * sm(s1 + 2, s1 + 14, s) + 1.6 * sm(L - 26, L - 6, s) - 1.7 * tip(s) - 5.2 * (1 - sm(5.5, 11.5, s))
    rb = lambda s: 1.0 * sm(s1 + 5, s1 + 10, s) * (1 - sm(L - 15, L - 10, s)); o = strip(path, wd, fl, rb); o = cut(o, cyl(-12, 12, 1.9, 'x', (0, PinAt[0], PinAt[1] + z0), 32))
    p = m.add('lever', bevel(o, .28, 2, 50), mat, label='lever', dens=1.1, **k); return p, path, L
def resample(p, step):
    n = round(path_len(p) / step); out = [p[0]]; d = path_len(p) / n; acc = 0; k = 1
    for a, b in zip(p, p[1:]):
        l = math.dist(a, b)
        while k < n and acc + l >= k * d: t = (k * d - acc) / l; out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)); k += 1
        acc += l
    return out + [p[-1]]

def worn(m, piece, rad_, z0, z1, near, seed, reach, edge=.30, amount=1.0):
    """Knocks and scratches of a painted body, wrapped round it: chips to the dark primer and, inside them, to bare metal. near(u, z) = distance in mm to the edges that get hit first."""
    import numpy as np; from scipy.ndimage import gaussian_filter as G
    q = 10; rng = np.random.default_rng(seed); W, H = int(2 * PI * rad_ * q), int((z1 - z0) * q); u = (np.arange(W) + .5) / q - W / q / 2; z = z1 - (np.arange(H) + .5) / q; U, Z = np.meshgrid(u, z)
    n = lambda a: (lambda x: (x - x.mean()) / x.std())(G(rng.random((H, W)).astype('f'), a, mode='wrap')); big, mid, fine = n(38), n(5), n(1.3)
    k = 2.1 * np.exp(-(near(U, Z) / edge) ** 1.4) + .62 * mid + .40 * fine + .60 * big; prim = np.clip((k - 3.05 + .35 * amount) * 5, 0, 1); bare = np.clip((k - 3.65 + .35 * amount) * 5, 0, 1); lines = np.zeros((H, W), 'f')
    for _ in range(int(70 * amount)):
        L = rng.exponential(5) + 1.5; a = rng.normal(0, .55) + (PI / 2 if rng.random() < .25 else 0); c = rng.random(2) * (W, H); t = np.arange(0, L * q * 2) / 2; b = rng.normal(0, .004); x = (c[0] + t * np.cos(a + b * t)).astype(int) % W; y = (c[1] + t * np.sin(a + b * t)).astype(int); ok = (y >= 0) & (y < H); lines[y[ok], x[ok]] = (np.sin(np.linspace(0, PI, len(t)))[ok] ** .5) * rng.uniform(.4, 1)
    lines = np.clip(G(lines, .75) * 2.2, 0, 1); prim = np.maximum(prim, lines * .75); bare = np.maximum(bare, np.clip(lines * 1.4 - .75, 0, 1))
    for im, kind, col, ro in ((prim, 'print', (.016, .017, .016), .52), (bare, 'laser', (.33, .32, .30), .36)): m.mark(marks.Mark(im, W / q, H / q), (rad_, 0, (z0 + z1) / 2), (1, 0, 0), kind=kind, color=col, rough=ro, on=piece, wrap=rad_, reach=reach, wear=0)
# ---------------------------------------------------------------- frag grenade
RB, HB = 30.6, 37.0
def rad(z): return RB * max(0, 1 - abs(z / HB) ** 2.25) ** (1 / 2.1)
def frag(m):
    m.file('frag'); m.node('body'); N = 18; ZT = 33.2
    # meridian by length; s = 0 at the seam, negative below
    zs = [-34.6 + i * .05 for i in range(int((ZT + 34.6) / .05) + 1)]; S = [0]
    for a, b in zip(zs, zs[1:]): S.append(S[-1] + math.hypot(b - a, rad(b) - rad(a)))
    k0 = min(range(len(zs)), key=lambda i: abs(zs[i])); S = [s - S[k0] for s in S]; zat = lambda s: zs[min(len(zs) - 1, bisect.bisect_left(S, s))]
    G = [-3.9, -13.6, -23.3, -33.0]; rows = {S[0], S[-1], 3.9}                                   # pressed rows below the seam
    for g in G: rows |= {g + d for d in (-1.4, -1.08, -.8, -.5, .5, .8, 1.08, 1.4)}
    rows |= {(a + b) / 2 + d for a, b in zip(G, G[1:]) for d in (-1.6, 1.6)} | {-2.0, -1.62, -1.45, -1.28, -1.08, 1.08, 1.28, 1.45, 1.62, 2.0} | {3.9 + i * 2.1 for i in range(1, 60) if 3.9 + i * 2.1 < S[-1] - .6} | {-36.2, -38.4, -40.4}
    rows = sorted(r for r in rows if S[0] <= r <= S[-1]); an = []
    for i in range(N):
        a = 2 * PI * i / N; w = 2 * PI / N; an += [a + d / RB for d in (-1.4, -1.08, -.8, -.5, .5, .8, 1.08, 1.4)] + [a + w * f for f in (.36, .5, .64)]
    an.sort(); prof = lambda d: 1 - sm(.45, 1.35, abs(d)); bm = bmesh.new(); lay = hints(bm); V = []
    for s in rows:
        z = zat(s); r = rad(z); nz = (rad(z - .05) - rad(z + .05)) / .1; q = 1 / math.hypot(1, nz); V.append([])
        hz = max([prof(s - g) for g in G]) if s < -2 else 0; seam = .75 * (1 - sm(1.1, 1.6, abs(s))); fade = sm(-34.6, -32.2, s) * (1 - sm(-4.6, -3.4, s))
        for a in an:
            d = ((a * N / (2 * PI) + .5) % 1 - .5) * 2 * PI / N * r; v = prof(d * RB / max(r, 20)) * fade; h = seam - .95 * max(hz, v, .75 * (hz + v) - .1 if hz and v else 0)
            V[-1].append(bm.verts.new((math.cos(a) * (r + h * q), math.sin(a) * (r + h * q), z + h * nz * q)))
    n = len(an); hh = 0
    for j, (A, B) in enumerate(zip(V, V[1:])):
        if j == 0 or any(rows[j - 1] < c <= rows[j] for c in (-23.5, -2.0, 1.99, 24.0)): hh = new_hint()
        for i in range(n): f = bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])); f[lay] = hh + i * 4 // n
    bm.faces.new(V[0]); bm.faces.new(V[-1]); b = m.add('body', obj(bm), 'coat', color=OLIVE, wear=1.9, dirt=1.6, dens=1.12, label='shell', smooth=60)
    # base plug with spanner holes, neck ring
    zb = -34.6; pl = lathe([(zb + 3, 0), (zb + 3, 13.0), (zb - 1.0, 13.0), (zb - 1.8, 12.0), (zb - 1.8, 8.4), (zb - .9, 7.8), (zb - .9, 0)], 72, axis='z', r=[0, 0, .4, .3, .3, .3, 0]); pl = cut(pl, join([cyl(zb - 4, zb + 1, 1.35, 'z', (s * 10.2, 0, 0), 24) for s in (-1, 1)]))
    p = m.add('body', bevel(pl, .18, 1, 50), 'phosphate', brush='rz', wear=1.5, label='plug'); m.mark(marks.text('SG-4\nLOS 0417', 2.0, 0.09), (0, 0, zb - .9), (0, 0, -1), up=(0, 1, 0), kind='engrave', depth=.14, on=p)
    m.add('body', lathe([(ZT - 2.5, 0), (ZT - 2.5, 16.6), (ZT + .5, 15.7), (ZT + 1.6, 14.7), (ZT + 1.6, 0)], 72, axis='z', r=[0, .3, .7, .4, 0]), 'coat', color=OLIVE, wear=1.3, label='neck', dirt=1.5); z0 = ZT + 1.6
    igniter(m, z0, 34)
    hug = lambda z, g: (-(rad(z) + g), z); lv, path, L = lever(m, z0, [(-14.4, z0 + 20.6), (-19.4, z0 + 12.6), hug(28, 6.4), hug(17, 4.6), hug(6, 4.4), hug(-6, 4.6), hug(-15, 6.0), hug(-21.5, 9.6)], 'coat', color=OLIVE2, wear=1.0)
    # paint: amber band, stencils, sign
    rb = rad(21.6); m.mark(marks.stripe(2 * PI * rb + 4, 3.6, .1), (rb, 0, 21.6), (1, 0, 0), kind='print', color=AMBER, on=b, wrap=rb, reach=4, wear=.8)
    def on(txt, deg, z, h, col=AMBER, w=.105, **k): a = math.radians(deg); q = rad(z); m.mark(marks.text(txt, h, w) if isinstance(txt, str) else txt, (math.cos(a) * q, math.sin(a) * q, z), (math.cos(a), math.sin(a), 0), kind='print', color=col, on=b, wrap=q, reach=5, wear=.9, **k)
    on('SPLITTER', 160, 13.6, 5.0); on('SG-4   LOS 0417', 160, 6.6, 2.5); on('SPLITTER', -26, 13.6, 5.0); on('ZUENDER 3.6 S', -26, 6.6, 2.5); on(marks.crystal(11), 68, 11.8, 0); on(marks.symbol('warn', 6), 28, 11.4, 0)
    import numpy as np; gz = [zat(g + d) for g in G for d in (-1.3, 1.3)]; pitch = 2 * PI * RB / N
    def near(U, Z):
        low = np.where((Z < zat(-2.6)) & (Z > gz[-1] - 1), 0, 9); v = np.abs(np.abs((U / pitch + .5) % 1 - .5) * pitch - 1.35); h = np.min([np.abs(Z - g) for g in gz], 0); return np.minimum(np.minimum(v, h) + low, np.minimum(np.abs(Z - zat(1.2)), np.abs(Z - zat(-1.2))))
    worn(m, b, RB, -33, 33, near, 5, 20, amount=2.1)
    levermarks(m, lv, z0, 'ARA\nSG-4', AMBER); m.sock('hand_l', (-rad(0), 0, 0), 'body', rot('Y', -90)); m.sock('hand_r', (rad(0), 0, 0), 'body', rot('Y', 90)); m.sock('fuse', (0, 0, z0 + 24), 'body')
def levermarks(m, lv, z0, txt, col):
    m.mark(marks.text(txt, 2.6, .1), (0, 1.0, 25.3 + z0), (0, 0, 1), up=(0, 1, 0), kind='engrave', depth=.16, on=lv, reach=1.2)

# ---------------------------------------------------------------- smoke canister
RC, ZC = 30.4, 55.0
def smoke(m):
    m.file('smoke'); m.node('body'); b = lambda z, h, w: [(z - w, RC), (z - w * .45, RC + h * .75), (z, RC + h), (z + w * .45, RC + h * .75), (z + w, RC)]
    prof = [(-ZC + 3.4, 0), (-ZC + 3.4, 25.6), (-ZC + 2.6, 28.0), (-ZC + .5, 28.9), (-ZC, 30.0), (-ZC, 31.0), (-ZC + .7, 31.9), (-ZC + 2.7, 31.9), (-ZC + 3.5, 31.1), (-ZC + 4.0, RC)] + b(-ZC + 11, .8, 2.0) + b(-6, -.55, 1.5) + b(25, .8, 2.0) + [(ZC - 12.6, RC), (ZC - 11.8, RC - .9), (ZC - 4.8, RC - .9), (ZC - 4.0, RC)] + [(ZC - 3.4, 31.1), (ZC - 2.7, 31.9), (ZC - .7, 31.9), (ZC, 31.0), (ZC, 30.0), (ZC - .5, 28.9), (ZC - 2.4, 28.2), (ZC - 2.9, 27.2), (ZC - 2.6, 25.8), (ZC - 1.8, 15.6), (ZC - .2, 14.2), (ZC - .2, 0)]
    o = lathe(prof, 112, axis='z', r=[0, .6] + [.3] * (len(prof) - 3) + [0], rn=2); side = [turn(prism(rnd([(-2.6, ZC - 10.4), (2.6, ZC - 10.4), (2.6, ZC - 6.2), (-2.6, ZC - 6.2)], 2.05, 5), 'y', 24.5, 36), 'Z', 20 * i + 10) for i in range(18)]
    top = [cyl(ZC - 9, ZC + 3, 3.1, 'z', (20.8 * math.cos(a), 20.8 * math.sin(a), 0), 32) for a in [math.radians(60 * i) for i in range(6)]]; bot = [cyl(-ZC - 2, -ZC + 9, 4.2, 'z', (0, 0, 0), 40)] + [cyl(-ZC - 2, -ZC + 9, 2.0, 'z', (14 * math.cos(a), 14 * math.sin(a), 0), 28) for a in [math.radians(60 * i) for i in range(6)]]
    o = cut(o, join(side), join(top), join(bot)); hole = lambda e: all((math.hypot(v.co.x, v.co.y) < 29.9 and v.co.z > ZC - 11 and v.co.z < ZC - 5.5) or (v.co.z > ZC - 3.2 and v.co.z < ZC - 1.9 and 16.5 < math.hypot(v.co.x, v.co.y) < 25) or (v.co.z < -ZC + 3.6 and math.hypot(v.co.x, v.co.y) < 17) for v in e.verts)
    c = m.add('body', bevel(o, .3, 2, 50, only=hole), 'coat', color=GREY, wear=1.5, dirt=1.5, dens=.94, label='can', smooth=45); z0 = ZC - .2
    m.add('body', lathe([(ZC - 11.4, 22), (ZC - 11.4, 28.1), (ZC - 5.2, 28.1), (ZC - 5.2, 22)], 72, axis='z', closed=True), 'rubber', color=(.007, .007, .007), dirt=.3, label='filter', dens=.5, tp=False)
    m.add('body', lathe([(ZC - 8, 16.4), (ZC - 4.0, 16.4), (ZC - 4.0, 25.2), (ZC - 8, 25.2)], 72, axis='z', closed=True), 'rubber', color=(.007, .007, .007), dirt=.3, label='filter_top', dens=.6, tp=False)
    m.add('body', cyl(-ZC + 5.0, -ZC + 8, 17.5, 'z', n=64), 'rubber', color=(.007, .007, .007), dirt=.3, label='filter_base', dens=.5, tp=False)
    igniter(m, z0, 57)
    lv, path, L = lever(m, z0, [(-15, z0 + 21.8), (-24, z0 + 14.5), (-32.4, z0 + 5.4), (-36.2, z0 - 4), (-36.5, z0 - 14), (-36.4, z0 - 30), (-36.4, z0 - 48), (-37.6, z0 - 60), (-41.0, z0 - 68)], 'steel_dark', wear=1.3, rough=.10)
    wrap = lambda art, deg, z, col, **k: m.mark(art, (math.cos(math.radians(deg)) * RC, math.sin(math.radians(deg)) * RC, z), (math.cos(math.radians(deg)), math.sin(math.radians(deg)), 0), kind='print', color=col, on=c, wrap=RC, reach=2.4, wear=k.pop('wear', .9), **k)
    wrap(marks.stripe(2 * PI * RC + 4, 13.0, .1), 0, 33.6, TEAL, wear=.7); wrap(marks.stripe(2 * PI * RC + 4, 2.4, .1), 0, -40.6, TEAL, wear=.7)
    for d in (146, -30): wrap(marks.text('RAUCH', 11.0, .10), d, 12.4, WHITE); wrap(marks.text('RG-2   NEBELTOPF', 3.4, .10), d, 1.6, WHITE); wrap(marks.text('WEISS', 5.4, .11), d, 33.6, WHITE)
    for d in (146, -30): wrap(marks.text('BRENNZEIT 18 S\nLOS 0226  SALZWERK\nNICHT IN RAEUMEN ZUENDEN', 2.3, .10), d, -17.5, WHITE); wrap(marks.symbol('warn', 7), d + 59, -17.5, AMBER)
    wrap(marks.crystal(17), 58, 8, WHITE); wrap(marks.code(8.5, seed=26), 72, -17.5, WHITE); wrap(marks.symbol('up', 7), 94, 33.6, WHITE)
    import numpy as np; E = (-ZC + 1.6, -ZC + 11, 25, ZC - 12.4, ZC - 4.0, ZC - 1.6)
    worn(m, c, RC, -ZC + .3, ZC - .3, lambda U, Z: np.min([np.abs(Z - e) for e in E], 0), 11, 3.5, edge=.45, amount=1.9)
    levermarks(m, lv, z0, 'ARA\nRG-2', None); m.sock('hand_l', (-RC, 0, 2), 'body', rot('Y', -90)); m.sock('hand_r', (RC, 0, 2), 'body', rot('Y', 90)); m.sock('vent', (0, 0, ZC + 1), 'body'); m.sock('vent_base', (0, 0, -ZC), 'body'); m.sock('fuse', (0, 0, z0 + 24), 'body')
def build(m): m.file('frag'); frag(m); smoke(m)
M = Model('frag', kind='attachment', set='main', size=4096, density=12, out=OUT, work='/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/equipment/grenades')
if __name__ == '__main__': M.run(build)
