"""Step "sleeve": field jacket sleeves, laid in folds by an own small cloth simulation (position based, numpy) on the bent arm. Right hand space, millimetres.
The two sleeves are two different runs, so they do not mirror each other."""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
import pickle, time
from shape import *
from mesh import band, orientT, clayview
END = {0: -50, 1: -72}                                              # end of the cuff: the left one leaves room for the watch
def arm(rig, end):
    e = rig.elbow; up = e + unit([-.74, -.66, .05]) * 215; a = unit(rig.arm); pts = [a * end, e * .5, e + a * 22]; w = unit(up - e); pts = np.array([a * end, a * (end - 60), a * -170, e + a * 34, e + a * 6 + w * 4 - unit(a + w) * 0, e + w * 34, e + w * 110, up])
    from scipy.interpolate import splprep, splev
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; s = np.linspace(0, d[-1], 400); p = np.stack([np.interp(s, d, pts[:, k]) for k in range(3)], 1); from scipy.ndimage import gaussian_filter1d; q = gaussian_filter1d(p, 14, axis=0, mode='nearest'); q[:3] = p[:3]; return q
def run(rig, side, seed, nu=112, nv=164):
    r = np.random.default_rng(seed); C = arm(rig, END[side]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; L = d[-1]; le = np.linalg.norm(rig.elbow) + END[side]; body = lambda s: np.interp(s, [0, 40, 110, 190, le - 30, le + 10, le + 60, L], [30, 32, 41, 48, 51, 50, 53, 58]); cloth = lambda s: np.interp(s, [0, 14, 30, 60, 120, le - 60, le + 30, L], [34.5, 36, 47, 55, 59, 60, 63, 66])
    v = np.linspace(0, 1, nv); s = v * L; c = np.stack([np.interp(s, d, C[:, k]) for k in range(3)], 1); t = norm(np.gradient(c, axis=0)); ref = np.array([0, 0, 1.]); sd = norm(np.cross(t, ref)); u3 = np.cross(sd, t); a = np.linspace(0, 2 * np.pi, nu, endpoint=False) + np.pi; dirs = np.cos(a)[None, :, None] * u3[:, None] + np.sin(a)[None, :, None] * sd[:, None]
    ell = lambda A: 1 + .06 * np.cos(2 * A); X = c[:, None] + dirs * (cloth(s)[:, None] * ell(a)[None])[..., None]; from scipy.ndimage import gaussian_filter; bump = gaussian_filter(r.normal(0, 1, (nv, nu)), (3.2, 7), mode=('nearest', 'wrap')); X += dirs * (bump / bump.std() * 1.6 * ss(0, .06, v)[:, None])[..., None]; extra = 1.085 + .11 * np.exp(-((s - 48) / 42) ** 2) + .07 * np.exp(-((s - le) / 55) ** 2)                      # more cloth than arm: that is what makes the folds
    ru = 2 * np.pi * cloth(s) / nu; rv = np.diff(s) * (extra[1:] + extra[:-1]) / 2; idx = np.arange(nv * nu).reshape(nv, nu); con = []
    def add(i, j, l, k, colour):
        i, j, l = i.ravel(), j.ravel(), np.broadcast_to(l, i.shape).ravel()
        for cc in np.unique(colour): m = colour.ravel() == cc; con.append((i[m], j[m], l[m], k))
    U = np.tile(np.arange(nu), (nv, 1)); V = np.tile(np.arange(nv)[:, None], (1, nu)); R = lambda q, k: np.roll(q, -k, 1); RU = np.repeat(ru[:, None], nu, 1); RV = np.repeat(rv[:, None], nu, 1)
    add(idx, R(idx, 1), RU, .95, U % 2); add(idx[:-1], idx[1:], RV, .95, V[:-1] % 2); dg = np.sqrt(RU[:-1] ** 2 + RV ** 2); add(idx[:-1], R(idx, 1)[1:], dg, .35, V[:-1] % 2); add(R(idx, 1)[:-1], idx[1:], dg, .35, V[:-1] % 2)
    for st, k in ((2, .22), (3, .22), (5, .10)): add(idx, R(idx, st), RU * st * .995, k, (U // st) % 2); add(idx[:-st], idx[st:], sum(RV[i:nv - 1 - (st - 1 - i)] for i in range(st)), k, (V[:-st] // st) % 2)
    X = X.reshape(-1, 3); Y = X.copy(); pin = (V.ravel() < 5) | (V.ravel() > nv - 3); X0 = X.copy(); tree = cKDTree(C); tc = norm(np.gradient(C, axis=0)); sv = np.repeat(s, nu); down = np.array([1., 0, -.25]); wave = r.uniform(0, 6.28, 3)
    lim = cloth(sv) * np.tile(ell(a), nv); n_it = 260
    for it in range(n_it):
        grow = min(1, it / 150); vel = (X - Y) * .80; Y = X.copy(); X = X + np.where(pin[:, None], 0, vel + down * .006)
        for _ in range(6):
            for i, j, l, k in con:
                lv = 1 if l is None else l
                if len(i) and abs(j[0] - i[0]) >= nu and l is not None: lv = l * (1 + (1 / 1.12 - 1) * (1 - grow))
                q = X[j] - X[i]; n = np.sqrt((q * q).sum(1)) + 1e-9; w = np.where(pin[i] & pin[j], 0, .5); f = q * (k * (n - lv) / n * w)[:, None]; X[i] += f; X[j] -= f
            X[pin] = X0[pin]
            ci = tree.query(X)[1] if _ == 0 else ci; q = X - C[ci]; tt = tc[ci]; q -= tt * dot(q, tt)[:, None]; n = np.linalg.norm(q, axis=1); lo = np.maximum(body(sv), lim - 8.5); hi = lim + 7.5 + 5 * np.exp(-((sv - 45) / 30) ** 2); g = np.where(pin, 0, np.where(n < lo, lo / np.maximum(n, 1e-6) - 1, np.where(n > hi, (hi / n - 1) * .5, 0))); X += q * g[:, None] * .8
        touch = (n < lo + .4) & ~pin; Y[touch] += (X[touch] - Y[touch]) * .8                      # cloth sticks where it lies on the arm
    X = X.reshape(nv, nu, 3); from scipy.ndimage import gaussian_filter1d
    X = gaussian_filter1d(gaussian_filter1d(X, .7, axis=0, mode='nearest'), .7, axis=1, mode='wrap'); return X, C, d, le, L, ru, rv
def build(rig, side, nu=112):
    X, C, d, le, L, ru, rv = run(rig, side, 5 + side, nu); nv = len(X); a = unit(rig.arm)
    # cuff: doubled cloth with an edge that turns inwards
    q = X[0] - C[0]; cen = C[0]; r = q - np.outer(q @ a, a); rl = np.linalg.norm(r, axis=1, keepdims=True); ru_ = r / rl; ringp = lambda out, y: cen + ru_ * (rl + out) + a * y; rows = [ringp(-6, -24), ringp(-4.2, -8), ringp(-2.6, .6), ringp(-1.2, 1.7), ringp(-.1, 1.2)]; Y = np.concatenate([np.array(rows), X]); cut = np.r_[-26, -10, -2.8, -1.4, -.6, 0, np.cumsum(rv)]; Y = np.concatenate([Y, Y[:, :1]], 1); P = Y.reshape(-1, 3); n2 = nu + 1; T = grid(n2, len(Y)); w = np.linspace(0, 1, n2); rr = np.r_[[ru[0]] * 5, ru] * nu; st = np.stack([(w[None] - .5) * rr[:, None], np.repeat(cut[:, None], n2, 1)], -1).reshape(-1, 2)
    N = vnormals(P, T); k = N.reshape(len(Y), n2, 3); m = norm(k[:, 0] + k[:, -1]); k[:, 0] = k[:, -1] = m; N = k.reshape(-1, 3); c = (P[T].mean(1) - C[cKDTree(C).query(P[T].mean(1))[1]]); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    if dot(fn, c).sum() < 0: T, N = T[:, ::-1], -N; 
    s = d[cKDTree(C).query(P)[1]]; W = np.zeros((len(P), 3)); ub = ss(le - 42, le + 42, s); tw = ss(le * .72, le * .05, s) * (1 - ub); W[:, 2] = ub; W[:, 1] = tw; W[:, 0] = 1 - ub - tw; names = ['forearm', 'twist', 'upperarm']; out = [dict(name='sleeve', P=P, T=T, N=N, st=st, W=W, names=names, sides=(side,), le=np.full(len(P), le + (cut[-1] - cut[5]) * 0), wide=(cut, rr / 2), elbow=True, bones=names)]
    base = Lookup(P, T); c0 = C[0] - a * 19; p_, t_, uv, sx = band(base, c0, a, [0, 0, 1], 27, *((1.55, 3.9) if side == 0 else (1.7, 4.0)), 1.5, gap=.25, tip=10, nu=100, nv=13); t_ = orientT(p_, t_, c0, a); w = np.zeros((len(p_), 3)); w[:, 1] = 1; out.append(dict(name='tab', P=p_, T=t_, st=uv, W=w, sides=(side,), Lmax=np.full(len(p_), sx['L']))); return out
def pack(pcs, size=4096):
    """The two sleeves lie head to tail in the square, the tabs below them."""
    W = [np.ptp(p['st'][:, 0]) for p in pcs]; H = [np.ptp(p['st'][:, 1]) for p in pcs]; A, B = pcs[0], pcs[2]; q = lambda p, f: p['st'] * f; out = []
    prof = lambda p, f: (lambda s: lambda y: np.interp(y, *(lambda c, h: (c, h) if f > 0 else (p['top'] - c[::-1], h[::-1]))(p['wide'][0] - p['wide'][0][0], p['wide'][1])))(0)
    for p in (A, B): p['top'] = np.ptp(p['st'][:, 1])
    y = np.linspace(0, max(A['top'], B['top']), 300); wide = (np.interp(y, *(A['wide'][0] - A['wide'][0][0], A['wide'][1])) + np.interp(B['top'] - y, *(B['wide'][0] - B['wide'][0][0], B['wide'][1]))); gap = wide.max() + 3; a = A['st'] - [0, A['st'][:, 1].min()]; b = -B['st'] + [0, B['st'][:, 1].max()] + [gap, 0]; x0 = min(a[:, 0].min(), b[:, 0].min()); a[:, 0] -= x0; b[:, 0] -= x0; h = max(A['top'], B['top']) + 4; t0 = pcs[1]['st'] - pcs[1]['st'].min(0) + [2, h]; t1 = pcs[3]['st'] - pcs[3]['st'].min(0) + [6 + W[1], h]; full = max(a[:, 0].max(), b[:, 0].max(), h + H[1], h + H[3]) + 2
    for i, uv in ((0, a), (1, t0), (2, b), (3, t1)): out.append(dict(piece=i, side=i // 2, src=np.arange(len(uv)), T=pcs[i]['T'], uv=(uv + 1) / full))
    print(f'sleeve: {size / full:.2f} px per mm at {size}'); return out, size / full
if __name__ == '__main__':
    t0 = time.time(); rig = Rig(Source()); pcs = build(rig, 0) + build(rig, 1); print({p['name']: len(p['T']) for p in pcs}, f'{time.time() - t0:.0f} s'); atlas, px = pack(pcs); pickle.dump(dict(pieces=pcs, elbow=rig.elbow, atlas=atlas, px=px), open(f'{WORK}/sleeve-uv.pkl', 'wb'))
    v = {'a': ((0, -200, 700), (-60, -190, 0), (0, 1, 0), 460), 'b': ((0, -200, -700), (-60, -190, 0), (0, 1, 0), 460), 'c': ((-700, 60, 300), (-60, -190, 0), (0, 0, 1), 460), 'd': ((500, -500, 300), (-60, -190, 0), (0, 0, 1), 460)}; clayview(pcs[:2], 'sleeve0', v); clayview(pcs[2:], 'sleeve1', v)
