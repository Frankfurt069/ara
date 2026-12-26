"""Single pieces of kit. Everything is drawn flat (u across, v up, w outwards, mm) and laid onto a Shell, a Strap or a rigid frame."""
from fabric import *
from surf import *
from kit.geo import copy, move, cut, bevel, prism, rect, rnd, band, box, cyl, join, lathe, rod, circle, loft, smooth2, turn, flipx
G3 = lambda pts: [tuple(p) for p in pts]
def on(M, u=0, v=0, w=0, back=False, tilt=0):
    """Bends with the surface."""
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt)); return lambda P: M(np.stack([P[:, 0] * c - P[:, 1] * s + u, P[:, 0] * s + P[:, 1] * c + v, P[:, 2] + w], 1), back)
def stiff(M, u=0, v=0, w=0, back=False, tilt=0, lean=0, yaw=0):
    """Keeps its shape. lean: top tips outwards, yaw: turns round v."""
    F = np.array(frame(M, u, v, w, back, tilt) @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Rotation(math.radians(yaw), 4, 'Y')); return lambda P: P @ F[:3, :3].T + F[:3, 3]
def off(at, u=0, v=0, w=0): return lambda P: at(np.asarray(P) + [u, v, w])

class Kit:
    """Palette and shortcuts for one soldier."""
    def __init__(s, m, col): s.m, s.c, s._soft = m, col, {}
    def soft(s, key, make, at, skin, voxel, pin, press=1, extra=.03, tris=900, mat='cordura', color=None, twin=False, frames=26, bend=.6, sag=0, **k):
        """Simulated cloth. The same key is simulated once; twin = the copies also share the texture."""
        if key not in s._soft: o = make(); soft.fill(o, voxel, pin, press, extra, frames, bend, seed=len(s._soft) + 1, sag=sag); lo = soft.light(copy(o), tris); s._soft[key] = (o, lo)
        hi, lo = s._soft[key]; first = f'_{key}' not in s._soft; s._soft[f'_{key}'] = 1; return s.m.lay(copy(lo), mat, at, skin, high=copy(hi) if first or not twin else None, color=color or s.c['main'], twin=key if twin else None, smooth=80, edge=0, label=key, **k)
    def hard(s, o, at, skin, mat='polymer', color=None, **k): return s.m.lay(o, mat, at, skin, color=color, **k)
    # ---------------- webbing
    def tape(s, path, a, b, at, skin, th=1.7, axis='u', color=None, mat='webbing', **k):
        """Woven tape: path of (along, w) points, from a to b across. axis: the direction it runs in."""
        o = prism(band(path, th), 'y' if axis == 'u' else 'x', a, b, strip=False); return s.m.lay(o, mat, at, skin, color=color or s.c['web'], brush='y' if axis == 'v' else None, smooth=40, edge=.6, label='tape', **k)
    def molle(s, u0, u1, v, at, skin, w=0, twin=None, color=None, h=25, bump=2.6, **k):
        n = max(1, round((u1 - u0 - 8) / 38)); p = (u1 - u0 - 8) / n; x = [u0]; pts = [(u0, w + .9)]
        for i in range(n): a = u0 + 4 + i * p; pts += [(a + 1.5, w + .9), (a + p * .22, w + bump), (a + p * .5, w + bump + .6), (a + p * .78, w + bump)]
        pts += [(u1 - 5.5, w + .9), (u1, w + .9)]; q = s.tape(pts, v - h / 2, v + h / 2, at, skin, color=color, twin=twin, **k)
        for i in range(n + 1): a = u0 + 4 + i * p; s.m.sew(q, [(a, v - h / 2 + 2, w + 2), (a, v + h / 2 - 2, w + 2)], 'tack', width=3, color=s.c['thread'])
        return q
    def buckle(s, at, skin, size=25, metal=False, twin=None):
        """Side-release buckle, tape runs along v."""
        a = size / 2 + 4; o = prism(rnd([(-a, -14), (a, -14), (a, 6), (a - 3, 15), (-a + 3, 15), (-a, 6)], 3.5), 'z', 0, 8.5); o = cut(o, join([prism(rect(0, -9, size + 1, 4.2, 1.5), 'z', -2, 12), prism(rnd([(a - 3.5, -4), (a + 5, -4), (a + 5, 7), (a - 3.5, 5)], 1.2), 'z', -2, 12), prism(rnd([(-a + 3.5, -4), (-a - 5, -4), (-a - 5, 7), (-a + 3.5, 5)], 1.2), 'z', -2, 12), box((0, 4.5, 8.8), (size - 6, 9, 2.2))]))
        t = prism(rnd([(-a + 1, 13), (a - 1, 13), (a - 1, 24), (-a + 1, 24)], 3), 'z', .6, 7.4); t = cut(t, prism(rect(0, 18.5, size + 1, 4.2, 1.5), 'z', -2, 12)); arms = [prism(rnd([(x * (a - 5.5), 12), (x * (a - .6), 13), (x * (a - .1), 1), (x * (a - 5.5), -2)], 1.5), 'z', 1.8, 6.6) for x in (-1, 1)]
        return [s.hard(bevel(q, .9, 2, warn=False), at, skin, 'steel_dark' if metal else 'polymer', wear=1.2, twin=f'{twin or "bk"}{size}{i}', label='buckle', color=s.c['plastic']) for i, q in enumerate([o, t] + arms)]
    def slider(s, at, skin, size=25, twin='sl'):
        """Ladder-lock or tri-glide."""
        a = size / 2 + 3.5; o = prism(rect(0, 0, 2 * a, 21, 3), 'z', 0, 5); o = cut(o, join([prism(rect(0, y, size + .5, 4.5, 1.5), 'z', -2, 9) for y in (-4.8, 4.8)])); return s.hard(bevel(o, .9, 2, warn=False), at, skin, wear=1.2, twin=f'{twin}{size}', color=s.c['plastic'], label='slider')
    # ---------------- things to carry
    def magazine(s, at, skin, twin=True, up=48):
        """5.56 magazine standing upside down in its pouch."""
        o = prism(rect(0, 0, 62, 22.5, 4.5), 'y', up - 70, up - 11); g = [box((0, up - 20 - 9 * i, z), (80, 2.4, 2.4)) for i in range(4) for z in (11.7, -11.7)]; o = bevel(cut(o, join(g)), .7, 2, warn=False); k = 'mag' if twin else None
        s.hard(o, at, skin, wear=1.4, color=s.c['mag'], twin=k and k + 'a', label='mag'); b = prism(rect(0, 0, 67, 27, 6), 'y', up - 12, up); b = cut(b, join([box((0, up, 0), (30, 3, 9)), box((0, up - 6, 14), (52, 2, 2.6)), box((0, up - 6, -14), (52, 2, 2.6))])); s.hard(bevel(b, 1.6, 3, warn=False), at, skin, wear=1.6, color=s.c['mag'], twin=k and k + 'b', label='magbase')
        lp = smooth2([(-13, up - 3, 0), (-14, up + 9, 1), (-8, up + 19, 2), (0, up + 22, 2.5), (8, up + 19, 2), (14, up + 9, 1), (13, up - 3, 0)], 4); s.m.lay(rod(G3(lp), 2.0, 7), 'webbing', at, skin, color=s.c['cord'], twin=k and k + 'c', edge=0, label='pull')
    def magpouch(s, u, v, w, M, skin, n=0, W=80, H=122, D=33, back=False, mag=True, front_molle=True):
        """Open-top magazine pouch with bungee and pull tab."""
        at = on(M, u, v, w, back); fr = stiff(M, u, v, w, back)
        mk = lambda: bevel(prism(rnd([(-W / 2, -H / 2), (W / 2, -H / 2), (W / 2, H / 2 - 13), (W / 2 - 13, H / 2), (-W / 2 + 13, H / 2), (-W / 2, H / 2 - 13)], 6), 'z', 0, D), 6, 3); rim = lambda P: np.maximum((P[:, 2] < 4) * 1., np.maximum(.85 * np.exp(-((np.abs(P[:, 0]) - W / 2 + 1) / 3) ** 2), .9 * (P[:, 1] > H / 2 - 9)))
        p = s.soft('magpouch', mk, at, skin, 2.4, rim, 1.7, .045, 620, twin=True, color=s.c['pouch'], wear=1.2)
        if n == 0:
            for x in (-1, 1): s.m.sew(p, [(x * (W / 2 - 5), -H / 2 + 6, D), (x * (W / 2 - 5), H / 2 - 15, D)], 'seam', color=s.c['thread'])
            s.m.sew(p, [(-W / 2 + 10, H / 2 - 9, D), (W / 2 - 10, H / 2 - 9, D)], 'double', color=s.c['thread']); s.m.sew(p, [(-W / 2 + 6, -H / 2 + 8, D), (W / 2 - 6, -H / 2 + 8, D)], 'stitch', color=s.c['thread'])
        if mag: s.magazine(off(fr, 0, H / 2 + 2, D * .5), skin)
        if front_molle:
            for i, y in enumerate((-32, 6)): s.molle(-W / 2 + 4, W / 2 - 4, y, off(at, 0, 0, D + 2.4), skin, twin='mpm', tp=True)
        if mag:                                                                               # elastic cord over the magazine, tab in front
            r = [(-20, H / 2 - 22, D + 3), (-17, H / 2 + 5, D + 3.5), (-12, H / 2 + 38, D + 1.5), (-9, H / 2 + 53, D * .72), (-9, H / 2 + 55, D * .3), (-14, H / 2 + 38, -1), (-16, H / 2 - 8, 1)]
            for x in (-1, 1): s.m.lay(rod(G3(smooth2([(x * a, b, c) for a, b, c in r], 4)), 2.0, 7), 'webbing', fr, skin, color=s.c['cord'], twin=f'bung{x}', edge=0, label='bungee')
            s.tape([(H / 2 - 34, D + 3.0), (H / 2 - 8, D + 4.6), (H / 2 + 14, D + 5), (H / 2 + 22, D + 7)], -13, 13, fr, skin, axis='v', th=2.4, twin='tab', color=s.c['web'])
    def flap(s, key, W, H, D, at, skin, color=None, tris=800, flapH=.42, molle=True, zipped=False, press=1.6, extra=.05, voxel=3.0, dens=1):
        """Closed utility pouch: filled bag and a stiff lid with binding, or a zip round three sides."""
        mk = lambda: bevel(prism(rect(0, 0, W, H, 12, 5), 'z', 0, D), min(9, D * .3), 3); pin = lambda P: np.maximum((P[:, 2] < 4) * 1., .8 * np.exp(-((P[:, 2] - D + 7) / 3) ** 2) * (np.maximum(np.abs(P[:, 0]) - W / 2, np.abs(P[:, 1]) - H / 2) > -5)); p = s.soft(key, mk, at, skin, voxel, pin, press, extra, tris, color=color or s.c['pouch'], dens=dens)
        x, y = W / 2 - 4, H / 2 - 4; rim = lambda q: [(-x, -y, q), (x, -y, q), (x, y, q), (-x, y, q)]
        if zipped: s.m.sew(p, [(-W / 2, -H * .2, D * .5), (-W / 2, H / 2 - 8, D * .5), (-W / 2 + 8, H / 2, D * .5), (W / 2 - 8, H / 2, D * .5), (W / 2, H / 2 - 8, D * .5), (W / 2, -H * .2, D * .5)], 'zip'); s.puller(off(at, W / 2 + 1, -H * .16, D * .5), skin, side=1)
        s.m.sew(p, rim(D), 'seam', closed=True, color=s.c['thread'])
        if not zipped:
            h = H * flapH; F = lambda: bevel(prism(rnd([(-W / 2 - 2, H / 2 + 1), (W / 2 + 2, H / 2 + 1), (W / 2 + 2, H / 2 - h), (W / 2 - 12, H / 2 - h - 9), (-W / 2 + 12, H / 2 - h - 9), (-W / 2 - 2, H / 2 - h)], 6), 'z', D * .35, D + 5), 3.5, 2); q = s.soft(key + 'lid', F, at, skin, voxel, lambda P: (P[:, 2] < D - 1) * .9 + .5 * (np.abs(P[:, 0]) > W / 2 - 3), .9, .03, int(tris * .5), color=color or s.c['pouch'], wear=1.3, dens=dens)
            s.m.sew(q, [(-W / 2 + 3, H / 2 - 3, D + 5), (-W / 2 + 3, H / 2 - h, D + 5), (-W / 2 + 13, H / 2 - h - 4, D + 5), (W / 2 - 13, H / 2 - h - 4, D + 5), (W / 2 - 3, H / 2 - h, D + 5), (W / 2 - 3, H / 2 - 3, D + 5)], 'double', color=s.c['thread']); s.tape([(H / 2 - h - 26, D + 2), (H / 2 - h - 8, D + 6.4), (H / 2 - h + 14, D + 6.8)], -12.5, 12.5, at, skin, axis='v', th=2.2)
        if molle: [s.molle(-W / 2 + 6, W / 2 - 6, y0, off(at, 0, 0, D + (2.6 if zipped else 1.2)), skin) for y0 in ((-H * .28, H * .06) if zipped else (-H * .34,))]
        return p
    def puller(s, at, skin, side=0, twin='pul'):
        s.hard(bevel(prism(rect(0, 0, 6, 9, 1.5), 'z', 0, 4), .8, 2, warn=False), at, skin, 'steel_dark', twin=twin + 'a', label='zipslider'); c = smooth2([(0, -4, 3.5), (3, -13, 5), (4, -24, 4), (0, -30, 4), (-4, -24, 4), (-3, -13, 5), (0, -4, 3.5)], 3); s.m.lay(rod(G3(c[:-1]), 1.3, 6), 'webbing', at, skin, color=s.c['cord'], twin=twin + 'b', edge=0, label='zipcord')
    def radio(s, at, skin, antenna=330, bow=(0, 0)):
        o = prism(rect(0, 0, 62, 36, 6), 'y', -95, 62); o = cut(o, join([box((0, 20 + 5 * i, 18.5), (34, 2, 3)) for i in range(5)] + [box((0, 63, 0), (70, 5, 12))])); s.hard(bevel(o, 1.4, 2, warn=False), at, skin, wear=1.3, color=s.c['plastic'], label='radio')
        knob = lambda r, h, n: lathe([(0, r), (h - 1, r), (h, r - 1), (h, 0)], 28, axis='y', wob=lambda i, n_, a: .45 * (1 if i % 4 < 2 else -1) if a < h - .5 else 0)
        for x, r, h in ((-18, 8.5, 17), (1, 6.5, 13)): s.hard(move(knob(r, h, 0), (x, 61, 0)), at, skin, 'polymer', wear=1.5, color=(.02, .02, .02), label='knob')
        s.hard(lathe([(60, 8.5), (72, 8.5), (73, 7), (84, 6.5), (85, 5)], 24, (20, 0, 2), 'y', r=.6), at, skin, 'rubber', label='antbase'); a = antenna; b = bow; pts = smooth2([(20, 82, 2), (20, 82 + a * .2, 2), (20 + b[0] * .25, 82 + a * .55, 2 + b[1] * .25), (20 + b[0], 82 + a, 2 + b[1])], 6)
        k = len(pts); o = kitsweep(circle(0, 0, 1, 8), pts, lambda t: 5.2 - 2.6 * t if t < .97 else 3.4); s.hard(o, at, skin, 'rubber', edge=0, label='antenna')
    def cable(s, path, at, skin, r=2.1, color=(.016, .016, .015), n=6, coil=None):
        P = smooth2(path, 6)
        if coil:
            a, b, R, turns = coil; P = np.array(P); e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, e[-1], turns * 9 + 40); Q = np.stack([np.interp(t, e, P[:, k]) for k in range(3)], 1); f = np.clip((t / e[-1] - a) / (b - a), 0, 1); amp = R * np.sin(np.pi * f) ** .25 * ((f > 0) & (f < 1)); ph = f * turns * 2 * math.pi; Q[:, 0] += amp * np.cos(ph); Q[:, 2] += amp * np.sin(ph); P = Q
        s.m.lay(rod(G3(P), r, n), 'rubber', at, skin, color=color, edge=0, label='cable', dens=.7)
    def tourniquet(s, at, skin):
        """Rolled strap with windlass, held by two elastic loops."""
        t = band(smooth2([(-62, 2), (-66, 9), (-58, 15), (58, 15), (66, 9), (58, 2.5), (-50, 3)], 5), 2.2); s.m.lay(prism(t, 'y', -19, 19, strip=False), 'webbing', at, skin, color=(.02, .02, .021), edge=.5, label='tq'); s.m.lay(prism(band([(-54, 17), (30, 18), (52, 17)], 2), 'y', -18, 18, strip=False), 'webbing', at, skin, color=(.018, .018, .018), label='tq2')
        s.hard(orientx(lathe([(-46, 0), (-46, 4), (-42, 5), (-12, 4.4), (-8, 3.6), (8, 3.6), (12, 4.4), (42, 5), (46, 4), (46, 0)], 16, axis='x' if False else 'y', r=1)), off(at, 0, 0, 23), skin, wear=1.2, color=(.02, .02, .02), label='windlass'); s.hard(bevel(prism(band(arcz(34, 9.5), 3), 'y', -7, 7), .7, 2, warn=False), off(at, 0, 0, 16), skin, color=(.02, .02, .02), label='clip'); s.tape([(-20, 19.6), (0, 20), (14, 19.6)], -15, 15, at, skin, color=(.40, .39, .36), mat='cotton')
        for x in (-40, 48): s.tape([(-26, 1), (-24, 14), (-20, 19.6), (20, 19.6), (24, 14), (26, 1)], x - 10, x + 10, at, skin, axis='v', th=1.8)
    def can(s, at, skin, color):
        """Smoke canister: shell, fuse head, lever, ring."""
        s.hard(lathe([(-60, 0), (-60, 27), (-57, 28.5), (44, 28.5), (46, 29.6), (49, 29.6), (51, 27), (52, 15), (52, 0)], 40, axis='y', r=.6), at, skin, 'paint', color=color, wear=1.3, label='can'); s.hard(lathe([(51, 12), (60, 12), (62, 9.5), (74, 9.5), (75, 8), (75, 0)], 24, axis='y', r=.5), at, skin, 'aluminium', label='fuse')
        s.hard(prism(band(smooth2([(76, -8), (78.5, 0), (77, 11), (66, 22), (48, 31.5), (10, 32.5), (-22, 32)], 5), 2), 'x', -7, 7), at, skin, 'steel_dark', wear=1.2, label='lever'); R = [(14 + 10 * math.cos(a), 68 + 10 * math.sin(a), 11 + 2 * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 22)[:-1]]; s.hard(rod(R, 1.2, 6, closed=True), at, skin, 'steel', edge=0, label='ring')
def kitsweep(sec, path, rad):
    from kit.geo import sweep; return sweep(sec, path, scale=rad)
def orientx(o): return turn(o, 'Z', -90)
def arcz(w, h): return [(-w / 2, 0), (-w / 2, h * .7), (-w / 2 + 4, h), (w / 2 - 4, h), (w / 2, h * .7), (w / 2, 0)]
