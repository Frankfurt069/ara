"""Equipment that tells the six kinds apart: heavy armour, shotgun shells, ammunition bags, cap, boonie hat, scarf, respirator. extra.py mesh
Same shape language and tools as gear.py; read by ../soldier/kit.py. Labels start with the item name, e.g. 'arm_l', 'boonie_brim'."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gear as G; from gear import *
HEADS = np.load('/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/headgear/heads.npz'); ORG = HEADS['origin'] * 1000
def hd(P): return np.asarray(P) + ORG
class Head:
    """Rays from inside the head: r(az, el) in mm, az 0 = forward, positive to his right."""
    def __init__(s): s.t = BVHTree.FromPolygons(HEADS['co_a'].tolist(), HEADS['tri'].tolist()); s.c = np.array([0, 8, 55.])
    def dirs(s, az, el): a, e = np.radians(az), np.radians(el); return np.stack([np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)], -1)
    def r(s, az, el):
        d = s.dirs(az, el); out = np.zeros(d.shape[:-1])
        for i in np.ndindex(out.shape): h = s.t.ray_cast(Vector(s.c + d[i] * 260), Vector(-d[i])); out[i] = 260 - h[3] if h[0] else 90
        return gaussian_filter(out, (1.5, 3), mode=('nearest', 'wrap'))
def sheet(V, th, closed=True, cap=False):
    """(rows, cols, 3) -> closed solid of thickness th along the outward normal."""
    n, m = V.shape[:2]; du = np.roll(V, -1, 1) - np.roll(V, 1, 1) if closed else np.gradient(V, axis=1); N = unit(np.cross(du, np.gradient(V, axis=0))); O = V + N * (th if np.ndim(th) == 0 else th[..., None]); P = np.concatenate([V.reshape(-1, 3), O.reshape(-1, 3)]); k = n * m; F = []
    for i in range(n - 1):
        for j in range(m if closed else m - 1): a, b, c, d = i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j; F += [(a, d, c, b), (a + k, b + k, c + k, d + k)]
    for i in ((0, n - 1)):
        for j in range(m if closed else m - 1): a, b = i * m + j, i * m + (j + 1) % m; F.append((a, b, b + k, a + k) if i == 0 else (b, a, a + k, b + k))
    if not closed:
        for i in range(n - 1): a, b = i * m, (i + 1) * m; F.append((b, a, a + k, b + k)); a, b = i * m + m - 1, (i + 1) * m + m - 1; F.append((a, b, b + k, a + k))
    if cap: P = np.vstack([P, V[-1].mean(0), O[-1].mean(0)]); F = [f for f in F if not (f[0] >= (n - 1) * m and f[0] < k and f[2] >= k and f[1] < k and f[1] >= (n - 1) * m)]; F += [((n - 1) * m + (j + 1) % m, (n - 1) * m + j, 2 * k)[::-1] for j in range(m)] + [((n - 1) * m + j + k, (n - 1) * m + (j + 1) % m + k, 2 * k + 1) for j in range(m)]
    me = bpy.data.meshes.new('s'); me.from_pydata(P.tolist(), [], F); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(o); return o
def heavy(K, B, f):
    c = K.c; W = B.W; col = c['main']
    for s, k in (('l', -1), ('r', 1)):
        aw = W[:, [B.B.index(n + s) for n in ('upperarm_', 'lowerarm_')]].sum(1); t = B._tree(lambda q: min(aw[i] for i in q) > .35); a, b = B.bone('lowerarm_' + s), B.bone('upperarm_' + s); S = Shell(t, 60, 300, 27, axis=(a, b), step=8, smooth=(2, 5), front=(0, 1, 0)); u = (-1 if k > 0 else 1) * S.length(200) / 4; at = on(S, u, 205)
        K.soft('arm' + s, lambda: bevel(prism(rnd([(-62, -82), (62, -82), (76, 10), (60, 74), (26, 92), (-26, 92), (-60, 74), (-76, 10)], [16, 16, 30, 24, 18, 18, 24, 30], 4), 'z', -3, 15), 6, 3), at, 'arm' + s, 3.6, lambda p: np.maximum((p[:, 2] < 1) * 1., .8 * (np.abs(p[:, 0]) > 66)), .8, .03, 700, color=col); [K.molle(-50, 50, y, off(at, 0, 0, 15), 'arm' + s) for y in (-40, 0)]
        T = f.leg[s]; v = 300; at = on(T, 0, v, 6); K.soft('thigh' + s, lambda: bevel(prism(rnd([(-58, -88), (58, -88), (80, 0), (74, 88), (-74, 88), (-80, 0)], [16, 16, 24, 14, 14, 24], 4), 'z', -3, 15), 6, 3), at, 'thigh' if s == 'r' else 'thighl', 3.8, lambda p: np.maximum((p[:, 2] < 1) * 1., .8 * (np.abs(p[:, 0]) > 66)), .8, .03, 700, color=col); K.molle(-54, 54, 30, off(at, 0, 0, 15), 'thigh' if s == 'r' else 'thighl')
        for y in (-52, 52): K.tape([(x, 2 + .4 * math.sin(x * .1)) for x in np.arange(60, T.length(v + y) - 60, 14)], -15, 15, off(at, 0, y, -4), 'thigh' if s == 'r' else 'thighl', color=(.03, .03, .027))
    az = np.linspace(-138, 138, 40); nk = B.bone('neck_01'); rows = []                                          # collar, open at the throat
    for z, r, t in ((-26, 104, 0), (0, 98, 0), (24, 95, 0), (48, 97, 0), (62, 100, 0)): a = np.radians(az + 180); low = 20 * np.abs(az / 138) ** 3; rows.append(np.stack([np.sin(a) * r * 1.02, np.cos(a) * r * .98 + nk[1] + 8 + z * .10, np.full(40, nk[2] + 16.) + z * (1 - .35 * np.abs(az / 138) ** 2) - low], 1))
    K.m.lay(bevel(sheet(np.array(rows)[:, ::-1], 13, closed=False), 4, 3, warn=False), 'cordura', lambda P: P, 'plate', color=col, label='collar', smooth=80)
    at = stiff(f.hip, 0, 1046, 20, lean=0); K.soft('groin', lambda: bevel(prism(rnd([(-74, 6), (74, 6), (70, -78), (40, -128), (-40, -128), (-70, -78)], [6, 6, 16, 22, 22, 16], 4), 'z', -4, 12), 5, 3), at, 'belt', 3.8, lambda p: np.maximum((p[:, 2] < 0) * 1., .8 * (np.abs(p[:, 0]) > 62)), .8, .03, 700, color=col); K.molle(-56, 56, -52, off(at, 0, 0, 12), 'belt')
def ammo(K, f):
    T = f.top
    for i, u in enumerate((-67, 67)): K.flap(f'ammo{i}', 122, 132, 66, on(T, u, 1226, 31), 'plate', tris=1000)
    K.flap('ammoside', 128, 140, 74, on(T, 250, 1222, 11.5), 'side!', tris=1000)
def shells(K, f):
    T = f.top; m = K.m
    for r, (v, n, w) in enumerate(((1262, 9, 31), (1196, 9, 31))):
        for i in range(n):
            u = (i - (n - 1) / 2) * 25.5; fr = stiff(T, u, v, w + 12.5); K.hard(lathe([(-36, 0), (-36, 9.2), (22, 10), (26, 7), (26, 0)], 16, axis='y'), fr, 'plate', color=(.26, .035, .022), wear=1.2, label='shellhull'); K.hard(lathe([(-38, 0), (-38, 11.2), (-36, 11.2), (-35.6, 10.4), (-20, 10.4), (-20, 9)], 16, axis='y'), fr, 'plate', 'brass', label='shellbase')
        x = np.arange(-(n / 2) * 25.5, (n / 2) * 25.5 + .1, 25.5 / 6); K.tape([(a, 1.5 + 23.4 * abs(math.cos(math.pi * (a / 25.5 + (0 if n % 2 else .5)))) ** .6) for a in x], -17, 17, on(T, 0, v - 2, w), 'plate', th=1.6)
        K.tape([(-126, 1.5), (126, 1.5)], -36, 36, on(T, 0, v - 4, w - 1), 'plate', mat='cordura', color=K.c['pouch'], th=2.5)
def hats(K):
    H = Head(); m = K.m; c = K.c; az = np.arange(0, 360, 3.) - 180; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); rng = np.random.default_rng(3); wob = lambda A, E, s, a: a * (np.sin(np.radians(A) * 5 + s + E * .06) * .5 + np.sin(np.radians(A) * 9 + 2.1 * s - E * .09) * .35 + np.sin(np.radians(A) * 14 + s * 3 + E * .2) * .25)
    def crown(e0, off, n=26):
        A = np.repeat(az[None], n, 0); q = np.linspace(0, 1, n)[:, None]; E = e0(az)[None] * (1 - q) + 88 * q; r = H.r(A, E) + off(A, E, q); return H.c + H.dirs(A, E) * r[..., None], A, E, q
    # field cap: soft crown, stiff peak
    V, A, E, q = crown(lambda a: 22 + 0 * np.cos(np.radians(a)), lambda A, E, q: 5 + 7 * sm(.15, .7, q) * sm(110, 30, np.abs(A)) + wob(A, E, 1, 1.4) * sm(.1, .4, q)); m.lay(sheet(V, 2.2, cap=True), 'cloth', hd, 'head', color=c['main'], label='cap_crown', smooth=80)
    m.lay(sheet(np.array([H.c + H.dirs(az, np.full(len(az), e)) * (H.r(np.repeat(az[None], 3, 0), np.full((3, len(az)), e))[1] + 7.6)[:, None] for e in (20.5, 24, 28, 31)]), 1.6), 'cloth', hd, 'head', color=c['main'], label='cap_band', smooth=60)
    a = np.linspace(-62, 62, 34); rim = H.c + H.dirs(a, np.full(34, 23.)) * (H.r(np.repeat(a[None], 3, 0), np.full((3, 34), 23.))[1] + 6)[:, None]; rows = []
    for t in np.linspace(0, 1, 9): L = 74 * np.cos(np.radians(a) * 1.42) ** .5; rows.append(rim + np.stack([np.sin(np.radians(a)) * .30 * L * t, L * t, -14 * t ** 1.2 - 15 * (np.abs(a) / 62) ** 2 * t], 1))
    m.lay(sheet(np.array(rows), 2.6, closed=False), 'cloth', hd, 'head', color=c['main'], label='cap_peak', smooth=60)
    # boonie hat: low crown, band with loops, wide soft brim
    V, A, E, q = crown(lambda a: 24 + 0 * a, lambda A, E, q: 6 + 13 * sm(.05, .5, q) * sm(1.02, .75, q) + wob(A, E, 2, 2.4) * sm(.05, .3, q)); m.lay(sheet(V, 2.2, cap=True), 'cloth', hd, 'head', color=c['main'], label='boonie_crown', smooth=80)
    r0 = H.r(np.repeat(az[None], 3, 0), np.full((3, len(az)), 24.))[1] + 6; base = H.c + H.dirs(az, np.full(len(az), 24.)) * r0[:, None]; rows = []; ar = np.radians(az)
    for t in np.linspace(0, 1, 14): w = 66 + 4 * np.sin(ar * 3 + 1); dz = -20 * t ** 1.4 + t ** 1.5 * (9 * np.sin(ar * 2 + .6) + 6 * np.sin(ar * 5 + 2)) + 10 * t * np.abs(np.sin(ar)) ** 2 * 1.2; rows.append(base + np.stack([np.sin(ar) * w * t, np.cos(ar) * w * t, dz], 1))
    m.lay(sheet(np.array(rows), 2.6), 'cloth', hd, 'head', color=c['main'], label='boonie_brim', smooth=80)
    x = np.array([H.c + H.dirs(az, np.full(len(az), e)) * (r0 + d)[:, None] for e, d in ((27, 4.5), (31, 7), (35, 9.5))]); m.lay(sheet(x, 2 + 1.6 * np.abs(np.sin(np.radians(az) * 9))[None] * np.ones((3, 1))), 'webbing', hd, 'head', color=c['web'], label='boonie_band', smooth=80)
    # respirator: rubber half mask, two canisters, valve, straps
    aa = np.linspace(-78, 78, 40); ee = np.linspace(-58, -16, 22); A, E = np.meshgrid(aa, ee); r = np.zeros(A.shape); d = H.dirs(A, E)
    for i in np.ndindex(r.shape): h = H.t.ray_cast(Vector(H.c + d[i] * 260), Vector(-d[i])); r[i] = 260 - h[3] if h[0] else 80
    r = gaussian_filter(r, (3, 3)); edge = np.minimum(np.minimum((A + 78) / 22, (78 - A) / 22), np.minimum((E + 58) / 10, (-16 - E) / 10 + .15)).clip(0, 1); r += 5 + 15 * sm(0, 1, edge) * np.exp(-(A / 46) ** 2) + 3 * sm(0, .3, edge); V = H.c + d * r[..., None]; m.lay(sheet(V, 3, closed=False), 'rubber', hd, 'head', color=(.024, .025, .025), label='mask_body', smooth=70)
    for k in (1, -1):
        p = V[11, 20 + k * 11]; n = unit(np.array([k * .80, .56, -.24])); g = lathe([(0, 0), (0, 20), (5, 22), (5, 38), (8, 40.5), (24, 40.5), (27, 38.5), (27, 34), (25.4, 33), (25.4, 0)], 36, axis='z', r=.8); R = np.array(Vector((0, 0, 1)).rotation_difference(Vector(n)).to_matrix()); m.lay(g, 'polymer', (lambda R, p, n: lambda P: hd(np.asarray(P) @ R.T + p - n * 2))(R, p, n), 'head', color=(.030, .032, .030), label='mask_can', wear=1.3)
    p = V[13, 20]; m.lay(lathe([(-4, 0), (-4, 21), (10, 20), (14, 16), (14, 0)], 32, axis='y', r=1), 'polymer', lambda P: hd(np.asarray(P) + p), 'head', color=(.035, .037, .034), label='mask_valve')
    for e in (-24, 12): a = np.linspace(70, 290, 40); R0 = H.r(np.repeat(a[None], 3, 0), np.full((3, 40), float(e)))[1]; q = np.array([H.c + H.dirs(a, np.full(40, e + w + 6 * np.sin(np.radians(a - 70) * .82))) * (R0 + 5.5)[:, None] for w in (-4, 0, 4)]); m.lay(sheet(q, 1.8, closed=False), 'webbing', hd, 'head', color=(.03, .03, .03), label='mask_strap')
    # scarf round neck and shoulders
    nk = K.neck; T = np.radians(np.arange(0, 360, 5.)); S = np.linspace(0, 1, 22)
    for i, (R1, z0, h, sd) in enumerate(((92, 26, 62, 1), (108, -4, 58, 2))):
        rows = [np.stack([np.sin(T) * (R1 + 24 * np.sin(s * np.pi) + 7 * np.sin(T * 3 + sd * 2 + s * 7) * np.sin(s * np.pi) + 4.5 * np.sin(T * 7 + 11 * s + sd) * np.sin(s * np.pi) + 16 * (1 - s) * i) * (1.08 + .12 * i), nk[1] + 14 + np.cos(T) * (R1 + 20 * np.sin(s * np.pi) + 6 * np.sin(T * 4 + sd + s * 6) * np.sin(s * np.pi) + 3 * np.sin(T * 9 + 13 * s)), nk[2] + z0 + h * (s - .5) - 14 * np.cos(T) * (1 + i * .8) + 7 * np.sin(T * 2 + sd * 1.7) - 26 * i * np.abs(np.sin(T)) * (1 - s)], 1) for s in S]; m.lay(sheet(np.array(rows), 3), 'cotton', lambda P: P, 'strap', color=(.10, .098, .072), label=f'scarf_{i}', smooth=80)
def build(m):
    m.node('gear'); B = Body('a'); f = Fit(B); K = Kit(m, LOOK); K.neck = B.bone('neck_01'); hats(K); heavy(K, B, f); ammo(K, f); shells(K, f)
if __name__ == '__main__': m = Gear('gear_x', size=4096, density=3.2); install(m); os.makedirs(m.work, exist_ok=True); m.mesh(build); m.run(None, ['clay']) if 'clay' in sys.argv else None
