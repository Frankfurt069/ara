"""Step "shape": upper with panels, sole, laces, eyelets as dense meshes, thinned to game size. Writes pieces.pkl; argument "clay" draws it."""
import json, pickle, subprocess
from pattern import *
from uvs import split
ROWS = 7
def thin(jobs):
    """jobs: name, P, T, attributes, weights, triangles wanted -> kept vertices and new triangles"""
    spec = []; os.makedirs(WK + '/thin', exist_ok=True)
    for name, P, T, A, w, want in jobs:
        f = f'{WK}/thin/{name}'; T.astype('<u4').tofile(f + '.t'); P.astype('<f4').tofile(f + '.p'); A.astype('<f4').tofile(f + '.a'); spec.append(dict(f=f, want=want, weights=list(w)))
    json.dump(spec, open(WK + '/thin/jobs.json', 'w')); subprocess.run(['node', os.path.dirname(os.path.abspath(__file__)) + '/simplify.mjs', WK + '/thin/jobs.json'], check=True); out = []
    for s in spec: t = np.fromfile(s['f'] + '.o', '<u4').reshape(-1, 3); u, inv = np.unique(t, return_inverse=True); out.append((u, inv.reshape(-1, 3)))
    return out
def crumbs(T, chart, n, least=80):
    """Small islands of a chart join their neighbour."""
    from uvs import components
    for _ in range(3):
        src, t = split(T, chart); c = components(t, len(src)); fc = c[t[:, 0]]; small = np.bincount(fc)[fc] < least
        if not small.any(): break
        e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); k = e[:, 0].astype('i8') * n + e[:, 1]; o = np.argsort(k); f = np.tile(np.arange(len(T)), 3)[o]; k = k[o]; m = k[1:] == k[:-1]; a, b = f[:-1][m], f[1:][m]; ch = chart.copy()
        for x, y in ((a, b), (b, a)): z = small[x] & ~small[y]; ch[x[z]] = chart[y[z]]
        chart = ch
    return chart
def tube(C, r, k):
    """Cord along the points C, k sides, open ends (they vanish in the eyelets)."""
    n = len(C); t = norm(np.gradient(C, axis=0)); up = norm(np.cross(t, [0, 0, 1.]) + 1e-6); up = norm(np.cross(up, t)); s = np.cross(t, up); a = np.linspace(0, 2 * np.pi, k + 1); N = np.cos(a)[None, :, None] * up[:, None] + np.sin(a)[None, :, None] * s[:, None]; P = C[:, None] + N * r; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; st = np.stack(np.broadcast_arrays(L[:, None], (a * r)[None]), -1); i = np.arange(n * (k + 1)).reshape(n, k + 1); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); P, N = P.reshape(-1, 3), N.reshape(-1, 3); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if dot(f, N[T[:, 0]]).sum() > 0 else T[:, ::-1]; return P, N, st.reshape(-1, 2), T
def ring(c, n, R=4.6, r=1.35, k=14, m=6):
    x = unit(np.cross(n, [0, 1, .3])); y = np.cross(n, x); a = np.linspace(0, 2 * np.pi, k + 1); b = np.linspace(-.35 * np.pi, 1.2 * np.pi, m); d = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y; P = c + d[:, None] * (R + r * np.cos(b))[None, :, None] + n * (r * 1.0 * np.sin(b))[None, :, None]; N = d[:, None] * np.cos(b)[None, :, None] + n * np.sin(b)[None, :, None]; st = np.stack(np.broadcast_arrays((a * R)[:, None], (b * r)[None]), -1); i = np.arange((k + 1) * m).reshape(k + 1, m); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); P, N = P.reshape(-1, 3), N.reshape(-1, 3); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if dot(f, N[T[:, 0]]).sum() > 0 else T[:, ::-1]; return P, N, st.reshape(-1, 2), T
def merge(l): o = np.cumsum([0] + [len(x[0]) for x in l]); return [np.concatenate([x[i] for x in l]) for i in range(3)] + [np.concatenate([x[3] + k for x, k in zip(l, o)])]
def smooth_sheet(up, P): return norm(up.grad(P, 1.))
def sole_st(P, edge, fine):
    d = edge(P[:, :2]); i = cKDTree(fine).query(P[:, :2])[1]; return i / len(fine) * PERI, P[:, 2] - SPRING(P[:, 1]) - np.clip(d, -25, 8), d
def build(want=(2600, 2000), sides=(5, 7)):
    edge, fine, up, so = pickle.load(open(WK + '/grids.pkl', 'rb')); pat = Pattern('a'); pcs = []
    P0, T = nets(up); hid = so(P0) < -1.2; T = T[~hid[T].all(1)]; u, inv = np.unique(T, return_inverse=True); P0, T = P0[u], inv.reshape(-1, 3); N0 = smooth_sheet(up, P0); q = pat.at(P0); h, m = pat.height(P0, q, 1.3)
    z = P0[:, 2]; cen = np.stack([(LAT(z) + MED(z)) / 2, (FRONT(z) + BACK(z)) / 2], 1); inn = (z > 200) & ((N0[:, 2] > .8) | (dot(N0[:, :2], P0[:, :2] - cen) < 0)); h = np.where(inn, 0, h); P = P0 + N0 * h[:, None]; N = vnormals(P, T); mid = P0[T].mean(1); ch = (mid[:, 0] > MIDX(mid[:, 1])) * 1; ch = np.where(inn[T].sum(1) >= 2, 2, ch); ch = crumbs(T, ch, len(P0)); src, t = split(T, ch); jobs = [('upper', P[src], t, N[src], (6, 6, 6), want[0])]
    S0, U = nets(so); hid = up(S0) < -2.0; U = U[~hid[U].all(1)]; u, inv = np.unique(U, return_inverse=True); S0, U = S0[u], inv.reshape(-1, 3); SN = norm(so.grad(S0, .8)); a, v, d = sole_st(S0, edge, fine); mz = (S0[:, 2] - SPRING(S0[:, 1]))[U].mean(1); md = d[U].mean(1); fn = norm(np.cross(S0[U[:, 1]] - S0[U[:, 0]], S0[U[:, 2]] - S0[U[:, 0]])); sc = np.where((mz > 11.5) | (md > 1.2) & (fn[:, 2] > -.75), 0, 1); sc = crumbs(U, sc, len(S0))
    aa = a[U]; wrap = (np.ptp(aa, axis=1) > PERI / 2) & (sc == 0); sc = np.where((sc == 0) & wrap, 3, sc)                       # the strip opens at the heel
    ssrc, st = split(U, sc); jobs.append(('sole', S0[ssrc], st, SN[ssrc], (7, 7, 7), want[1])); (k1, t1), (k2, t2) = thin(jobs)
    chart = lambda src, t, T_, c: None
    s1 = src[k1]; ct = lambda T_new, keep, t_old, c: (lambda m: m[keep[T_new[:, 0]]])((lambda m: (m.__setitem__(t_old.ravel(), np.repeat(c, 3)), m)[1])(np.zeros(t_old.max() + 1, int)))
    pcs.append(dict(name='upper', P=P[s1], N=N[s1], P0=P0[s1], T=t1, chart=ct(t1, k1, t, ch), stretch=1))
    s2 = ssrc[k2]; c2 = ct(t2, k2, st, sc); uv = np.where((c2[0] * 0 + 0) == 0, 0, 0); stv = np.stack([a[s2], v[s2]], 1); cv = np.zeros(len(s2), int); cv[t2.ravel()] = np.repeat(c2, 3); lo = cv == 3; stv[lo, 0] = np.where(stv[lo, 0] < PERI / 2, stv[lo, 0] + PERI, stv[lo, 0]); bot = cv == 1; stv[bot] = S0[s2][bot][:, :2] * [1, -1]; c2 = np.where(c2 == 3, 0, c2)
    pcs.append(dict(name='sole', P=S0[s2], N=SN[s2], P0=S0[s2], T=t2, st=stv, chart=np.where(cv[t2[:, 0]] == 3, 2, c2)))
    # laces: a cross bar below, then crossings; each second one runs over the first
    s = 9 + 19.0 * np.arange(ROWS); w = 12.5 + 3.5 * ss(0, 60, s) + 8.0; E = {}
    for g in (-1, 1): p, n = front_point(up, s, g * w); E[g] = (p + n * 2.4, n)
    rings = [ring(E[g][0][i], E[g][1][i]) for i in range(ROWS) for g in (-1, 1)]; cords = []; nn, kk = sides[1], sides[0]
    def cord(i, j, g, over, vis=1):
        t = np.linspace(0, 1, nn); sp = s[i] + (s[j] - s[i]) * ss(.0, 1., t) * .35 + (s[j] - s[i]) * t * .65; o = g * (-w[i] + (w[i] + w[j]) * t); p, n = front_point(up, sp, o); lift = 1.2 + 3.3 * np.clip(np.sin(t * np.pi) * 2.2, 0, 1) ** .7 + over * np.exp(-((t - .5) / .15) ** 2); return tube(p + n * lift[:, None], 2.15, kk)
    cords.append(cord(0, 0, 1, 0))
    for i in range(ROWS - 1): g = 1 if i % 2 else -1; cords += [cord(i, i + 1, g, -.7), cord(i, i + 1, -g, 2.5)]
    for name, l in (('lace', cords), ('ring', rings)): A, B, C, D = merge(l); pcs.append(dict(name=name, P=A, N=B, P0=A, T=D, st=C, chart=np.repeat(np.arange(len(l)), len(l[0][3])), first=len(l[0][3])))
    return pcs, (P, T, N, S0, U, SN)
VIEWS = [((600, 70, 90), (0, 70, 110), (0, 0, 1), 330), ((350, 520, 330), (0, 70, 95), (0, 0, 1), 330), ((-420, -420, 260), (0, 60, 95), (0, 0, 1), 330), ((120, 500, 300), (0, 90, 100), (0, 0, 1), 200)]
if __name__ == '__main__':
    pcs, D = build(); pickle.dump(pcs, open(WK + '/pieces.pkl', 'wb')); print({p['name']: len(p['T']) for p in pcs})
    if 'clay' in sys.argv:
        import quick
        def pic(l, f): o = np.cumsum([0] + [len(p[0]) for p in l]); P, N = (np.vstack([p[i] for p in l]) for i in (0, 1)); T = np.vstack([p[2] + k for p, k in zip(l, o)]); quick.save(f, [quick.shot(P, N, T, *v, 900) for v in VIEWS])
        rest = [(p['P'], p['N'], p['T']) for p in pcs[2:]]; pic([(D[0], D[2], D[1]), (D[3], D[5], D[4])] + rest, WK + '/dense.png'); pic([(p['P'], p['N'], p['T']) for p in pcs], WK + '/low.png')
