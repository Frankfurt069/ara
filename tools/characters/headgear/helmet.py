"""Combat helmet of the Salzwacht: shell, fabric cover, liner pads, side rails, front mount, chin strap, small things on top."""
from lib import *
OLIVE, FOLIAGE, BLACK, DARK = (.128, .134, .094), (.098, .098, .070), (.020, .021, .022), (.034, .036, .034)

class Helmet:
    def __init__(s, m, H, face, cover=True, col=OLIVE, spine=2.2, seed=1):
        s.m, s.H, s.face, s.cover, s.col, s.seed = m, H, face, cover, col, seed; s.sh = Shell(0 if cover else spine); P, pole, az = s.sh.rows(180, 60); V, F, _ = grid(P, True); V = np.vstack([V, pole]); z = len(V) - 1; F = [(q[0], q[1], q[2]) for q in F] + [(q[0], q[2], q[3]) for q in F] + [(59 * 180 + j, 59 * 180 + (j + 1) % 180, z) for j in range(180)]; s.hard = (V, F); s.skin = Skin(V, F)
        s.shell(); s.liner()
    def rimpath(s, n=96, dz=0.0, off=0.0): az = np.arange(n) * 360 / n - 180; P = s.sh.at(az, s.sh.rim(az) + dz); N = np.array([s.skin.near(p)[1] for p in P]); return P + N * off, N
    def shell(s):
        nu, nv = (240, 80) if s.cover else (288, 100); P, pole, az = s.sh.rows(nu, nv, off=2.0 if s.cover else 0.0)
        side = lambda c: 4 + 1 if c[0] < -46 else 8 + 1 if c[0] > 46 else 12 + 1 if c[1] > 0 else 16 + 1
        if s.cover:
            N = s.sh.normals(P)[0]; r = s.sh.rim(az); B = s.sh.at(az, r); under = [s.sh.at(az, r + dz) + N * o for dz, o in ((16, -11.5), (7, -11.2), (-1.5, -10), (-3.4, -5), (-2.4, .6))]; A = np.concatenate([np.array(under), P]); V, F, _ = grid(A); V = np.vstack([V, pole]); F = F + [((len(A) - 1) * nu + j, (len(A) - 1) * nu + (j + 1) % nu, len(V) - 1) for j in range(nu)]; row = np.arange(len(A)).repeat(nu)
            pin = np.r_[np.where(row < 6, 1.0, 0.0) + ss(11, 6, row) * .5, 0]; rail = np.array([s.skin.near(p)[0] for p in V[:-1:7]]); az3 = np.degrees(np.arctan2(V[:, 0], V[:, 1] - 6)); band = np.exp(-(((V[:, 2] - 93) / 9) ** 4)) * ss(25, 35, np.abs(az3)) * ss(125, 112, np.abs(az3)); pin = np.clip(np.maximum(pin, band * .7), 0, 1)
            X = drape(V, F, 1.030, pin, s.hard, frames=22, seed=s.seed, bend=.30, noise_mm=1.3); hi = dense(X, F, 1); G = X[:-1].reshape(len(A), nu, 3); keep = [0, 1, 2, 3, 4] + list(range(5, len(A) - 1, 4)); Q = G[keep][:, ::3]; n = len(keep); steps = [1] * (n - 9) + [2] * 4 + [4] * 3 + [8] + [16]
            s.top = s.m.put(dome(Q, X[-1], steps, hint=side), 'cloth', hi=hi, color=s.col, dens=1.0, wear=1.0); s.skin = Skin(X, [(q[0], q[1], q[2]) for q in F] + [(q[0], q[2], q[3]) for q in F if len(q) == 4])
            for x in (-46, 46): pts = [(x, 118, 78), (x, 100, 130), (x, 60, 165), (x, 0, 174), (x, -60, 158), (x, -100, 110), (x, -112, 60), (x, -110, 8)]; p, _ = s.skin.path(pts, 260); s.m.sew(s.top, p, 'double')
            p, _ = s.skin.path([(-46, 0, 174), (0, 0, 180), (46, 0, 174)], 70); s.m.sew(s.top, p, 'double'); e, _ = s.rimpath(360, 9, 2); s.m.sew(s.top, np.array([s.skin.near(q)[0] for q in e]), 'stitch', closed=True)
        else:
            V, F, _ = grid(P); V = np.vstack([V, pole]); F = F + [((nv - 1) * nu + j, (nv - 1) * nu + (j + 1) % nu, len(V) - 1) for j in range(nu)]; hi = dense(V, F, 0); Q = P[list(range(0, nv - 1, 4))][:, ::3]; n = len(Q); steps = [1] * (n - 9) + [2] * 4 + [4] * 3 + [8, 16]
            s.top = s.m.put(dome(Q, pole, steps, hint=side), 'shell', hi=hi, color=s.col, wear=1.2); s.skin = Skin(V, [(q[0], q[1], q[2]) for q in F] + [(q[0], q[2], q[3]) for q in F if len(q) == 4])
            p, N = s.rimpath(96); s.m.put(ribbon(p, N, [(-3.6, -9.6), (3.4, -9.6), (3.4, 1.2), (2.2, 2.2), (-2.6, 2.2), (-3.6, 1.2)], closed=True), 'rubber', wear=1.2, dens=.8)
    def liner(s):
        P, pole, _ = s.sh.rows(48, 11, off=-9.5); s.m.put(dome(P, pole - [0, 0, 9.5], [1] * 7 + [2, 2, 4, 8], flip=True), 'foam', color=(.018, .019, .018), dens=.3, tp=False)
        sec = lambda h, t: [(-h / 2, 0), (-h / 2 + 1, -t + 3), (-h / 2 + 5, -t), (h / 2 - 5, -t), (h / 2 - 1, -t + 3), (h / 2, 0)]
        for a0, a1, z0, z1, h in ((-40, -4, 92, 92, 30), (4, 40, 92, 92, 30), (52, 96, 97, 100, 30), (-96, -52, 100, 97, 30), (140, 220, 34, 34, 44)):
            az = np.linspace(a0, a1, 9); p = s.sh.at(az, np.linspace(z0, z1, 9)); N = np.array([s.skin.near(q)[1] for q in p]); s.m.put(ribbon(p - N * 9, N, sec(h, 13), scale=lambda t: .8 + .2 * min(1, 6 * min(t, 1 - t))), 'foam', color=(.03, .031, .028), dens=.5, tp=False)
    # ------------------------------------------------------------ side rails
    def rails(s, col=BLACK):
        """T-slot rail along the ear cut, three bolts, cross notches at the front, a strap clip at the end. Returns the right-hand rail's anchor points."""
        pts = [s.skin.azz(a, z)[0] for a, z in ((30, 92), (45, 90), (62, 90), (80, 95), (96, 96), (108, 88), (118, 74))]; p, N = s.skin.path(pts, 26, lift=-.8)
        q = [(-12.5, -2.5), (-12.5, 5.2), (-11, 6.8), (-5.4, 6.8), (-4.2, 5.8), (-4.2, 3.4), (-6.2, 2.9), (-6.2, 1.2), (6.2, 1.2), (6.2, 2.9), (4.2, 3.4), (4.2, 5.8), (5.4, 6.8), (11, 6.8), (12.5, 5.2), (12.5, -2.5)]
        s.rail = s.m.pair(ribbon(p, N, q, scale=lambda t: (.72 + .28 * min(1, 9 * t, 9 * (1 - t)), .55 + .45 * min(1, 9 * t, 9 * (1 - t)))), 'polymer', color=col, wear=1.4, dens=1.25); s.rp, s.rn = p, N
        for i in (4, 13, 21):
            T = unit(p[i + 1] - p[i - 1]); b = prism(rect(0, 0, 13, 11.5, 2.5, 3), 'z', 0, 3.6); M = np.column_stack([T, np.cross(N[i], T), N[i]]); b = bevel(b, .7, 1, 40); setco(b, co(b) @ M.T + p[i] + N[i] * 1.0); s.m.pair(b, 'polymer', color=col, wear=1.3)
        s.m.screws(s.skin, [p[i] * [k, 1, 1] for i in (4, 13, 21) for k in (1, -1)], r=3.6, h=1.6, lift=4.0)
        for i in np.linspace(5.6, 11.6, 5):                                                       # notches: small cross ribs over the slot
            k = int(i); f = i - k; c = p[k] * (1 - f) + p[k + 1] * f; n = unit(N[k]); T = unit(p[k + 1] - p[k]); b = prism([(-1.6, 6), (-1.1, 8.3), (1.1, 8.3), (1.6, 6)], 'y', -11, 11, strip=False); M = np.column_stack([T, np.cross(n, T), n]); setco(b, co(b) @ M.T + c); s.m.pair(b, 'polymer', color=col, wear=1.6, tp=False)
    # ------------------------------------------------------------ front mount
    def shroud(s, col=BLACK, z=121):
        o = plate([(-31, -26), (31, -26), (33, -20), (26, 14), (17, 27), (-17, 27), (-26, 14), (-33, -20)], 'z', -3, 4.0, 1.1, 2, corner=6); o = cut(o, prism(rnd([(-13, -14), (13, -14), (11, 17), (-11, 17)], 3), 'z', 1.6, 9)); o = bevel(o, .5, 1, 60, warn=False); s.shr = s.m.put(s.skin.lay(o, (0, 150, z), n=(0, .93, .36), du=8, dv=10, stiff=.35), 'polymer', color=col, wear=1.5, dens=1.4)
        r = plate([(-9.5, -11), (9.5, -11), (8, 14), (-8, 14)], 'z', 0, 3.6, .5, 1, corner=2, holes=[rect(0, 3, 7, 10, 2, 3)]); s.m.put(s.skin.lay(r, (0, 150, z), n=(0, .93, .36), du=0, dv=12, stiff=.35), 'anodised', wear=1.5, dens=1.4)
        s.m.screws(s.skin, [(0, 140, z + 21), (-23, 140, z - 18), (23, 140, z - 18)], r=3.4, h=1.4, lift=3.6, mat='steel_dark')
        for k in (1, -1):                                                                         # elastic cords from the mount to the rails
            a = s.skin.near((k * 25, 125, z - 4))[0]; b = s.rp[3] * [k, 1, 1]
            for dz in (3, -4): p, N = s.skin.path([a + [0, 0, dz], (a + b) / 2 + [k * 4, 8, dz - 1], b + [0, 0, dz * .8]], 9, lift=2.2); s.m.put(rod([tuple(q) for q in p], 1.7, 6), 'webbing', color=(.03, .031, .028), dens=.8)
            hk = plate(rnd([(-5, -8), (5, -8), (6, 6), (-6, 6)], 2), 'z', 0, 5.5, 1, 1); s.m.put(s.skin.lay(hk, tuple(b), du=0, dv=0, lift=4), 'polymer', color=col, wear=1.4)
    # ------------------------------------------------------------ soft things on top
    def velcro(s, at, w, h, up=(0, 0, 1), n=None, mark=None, col=(.105, .108, .078), corner=5, mcol=(.33, .31, .26)):
        o = plate(rect(0, 0, w, h, corner, 4), 'z', -1.2, 1.5, .5, 1); p = s.m.put(s.skin.lay(o, at, n=n, up=up, du=14, dv=14), 'velcro', color=col, dens=1.15); s._edge(p, at, n, up, w, h, corner)
        if mark:
            o = plate(rect(0, 0, mark.w + 5, mark.h + 5, 2.5, 3), 'z', .8, 3.0, .5, 1); q = s.m.put(s.skin.lay(o, at, n=n, up=up, du=14, dv=14), 'webbing', color=(.045, .047, .040), dens=1.5); c, nn = s.skin.near(at) if n is None else s.skin.ray(np.array(at) + unit(n) * 80, -unit(n)); s.m.mark(mark, c + nn * 3, nn, up, kind='emboss', depth=.35, on=q, reach=4); s.m.mark(mark, c + nn * 3, nn, up, kind='print', color=mcol, rough=.85, on=q, reach=4, wear=.5)
        return p
    def _edge(s, piece, at, n, up, w, h, r):
        o = [(x, y) for x, y in rect(0, 0, w - 4, h - 4, max(.5, r - 2), 4)]; o = [tuple(np.array(a) + (np.array(b) - a) * t) for a, b in zip(o, o[1:] + o[:1]) for t in np.linspace(0, 1, max(1, int(math.dist(a, b) / 2)), endpoint=False)]; k = raw([(x, y, 0) for x, y in o], [tuple(range(len(o)))]); Q = co(s.skin.lay(k, at, n=n, up=up, du=0, dv=0, lift=1.5)); bpy.data.objects.remove(k); s.m.sew(piece, Q, 'stitch', closed=True)
    def strobe(s, at=(0, -70, 160), up=(0, 1, .3), col=(.055, .058, .045)):
        """Marker lamp on the crown: moulded body, clear dome, switch."""
        o = bevel(prism(rnd([(-17, -24), (17, -24), (17, 24), (-17, 24)], 9, 5), 'z', 0, 11), 2.6, 3, 50); s.m.put(s.skin.lay(o, at, up=up, du=0, dv=0, stiff=.92), 'polymer', color=col, wear=1.2); d = loft([[(u * k, v * k + 7, z) for u, v in superellipse(0, 0, 21, 21, 2.4, 20)] for k, z in ((1, 9), (1, 12.4), (.93, 14.6), (.76, 16), (.4, 16.8), (.1, 17))]); s.m.put(s.skin.lay(d, at, up=up, du=0, dv=0, stiff=.92), 'lens', color=(.26, .27, .25), dens=1.2)
        k = lathe([(10, 0), (10, 5.2), (12.4, 5), (13, 4.2), (13, 0)], 16, (0, -13, 0), 'z'); s.m.put(s.skin.lay(k, at, up=up, du=0, dv=0, stiff=.92), 'rubber', wear=1.2)
    def battery(s, at=(0, -112, 62), n=(0, -1, .12)):
        """Counterweight pouch at the back: folded fabric with a flap, elastic sides."""
        o = bevel(prism(rnd([(-39, -22), (39, -22), (39, 22), (-39, 22)], 8, 4), 'z', -3, 17), 5, 3, 50); s.pou = s.m.put(s.skin.lay(o, at, n=n, du=9, dv=9, stiff=.35), 'cordura', color=s.col, wear=1.0); f = bevel(prism(rnd([(-40.5, -4), (40.5, -4), (40.5, 23.5), (-40.5, 23.5)], [4, 4, 9, 9], 4), 'z', 15, 18.6), 1.2, 2, 50); fl = s.m.put(s.skin.lay(f, at, n=n, du=9, dv=9, stiff=.35), 'cordura', color=s.col)
        g = plate(rect(0, -4, 17, 18, 2, 3), 'z', 18, 20.2, .6, 1); s.m.put(s.skin.lay(g, at, n=n, du=0, dv=0, stiff=.35), 'webbing', color=FOLIAGE); return s.pou
    # ------------------------------------------------------------ chin strap
    def chin(s, face, col=FOLIAGE, cup=True):
        W = strap(17, 1.7); J = {}
        for k in (1, -1):
            j = face.azz(k * 79, -36)[0]; a = s.sh.at(k * 62, 86) - s.skin.near(s.sh.at(k * 62, 86))[1] * 10.5; b = s.sh.at(k * 122, 44) - s.skin.near(s.sh.at(k * 122, 44))[1] * 10.5
            p, N = face.path([face.azz(k * 71, 66)[0], face.azz(k * 72, 30)[0], face.azz(k * 75, -5)[0], j], 14, lift=.8); p[0] = a * .7 + p[0] * .3; q = s.m.put(ribbon(p, N, W), 'webbing', color=col, dens=1.1); s.m.sew(q, p[-4:] + N[-4:] * 1.7, 'bar')
            p, N = face.path([b, face.azz(k * 122, 14)[0], face.azz(k * 104, -22)[0], j], 14, lift=.8); p[0] = b; s.m.put(ribbon(p, N, W), 'webbing', color=col, dens=1.1)
            c = plate(rnd([(-13, -9), (13, -9), (13, 9), (-13, 9)], 4), 'z', 0, 5.2, 1.2, 2, holes=[rect(-7, 0, 3.4, 12, 1, 2), rect(7, 0, 3.4, 12, 1, 2)]); d = unit(face.azz(k * 60, -52)[0] - j); s.m.put(face.lay(c, tuple(j), up=np.cross(face.near(j)[1], d), du=7, dv=0, lift=1.6), 'polymer', color=BLACK, wear=1.4, dens=1.2)
        L = [face.azz(a, z)[0] for a, z in ((79, -38), (62, -49), (45, -57), (28, -62), (0, -65), (-28, -62), (-45, -57), (-62, -49), (-79, -38))]; p, N = face.path(L, 34, lift=1.4); s.m.put(ribbon(p, N, W), 'webbing', color=col, dens=1.1)
        if cup:                                                                                   # padded cup with a rib in the middle
            p, N = face.path([face.azz(a, z)[0] for a, z in ((36, -61), (18, -64), (0, -65.5), (-18, -64), (-36, -61))], 17, lift=.6); f = lambda t: [(-13, -.6), (-13.4, 1.8), (-11.5, 4), (-5, 5), (0, 4.4), (5, 5), (11.5, 4), (13.4, 1.8), (13, -.6)]; q = s.m.put(ribbon(p, N, f, scale=lambda t: (.62 + .38 * math.sin(math.pi * min(1, max(0, t))) ** .5, .7 + .3 * math.sin(math.pi * t) ** .5)), 'foam', color=(.035, .036, .032), wear=1.3, dens=1.2)
        # buckle on his left cheek
        j = face.azz(-52, -54)[0]; d = unit(face.azz(-40, -59)[0] - face.azz(-62, -49)[0]); b = plate(rnd([(-17, -9.5), (6, -11), (17, -7), (17, 7), (6, 11), (-17, 9.5)], 3), 'z', 0, 6, 1.6, 2, holes=[rnd([(-2, 5), (9, 4.2), (9, 7.6), (-2, 8.4)], .8, 2), rnd([(-2, -5), (9, -4.2), (9, -7.6), (-2, -8.4)], .8, 2)]); s.m.put(face.lay(b, tuple(j), up=np.cross(face.near(j)[1], d), du=8, dv=0, lift=2.4), 'polymer', color=BLACK, wear=1.4, dens=1.2)
