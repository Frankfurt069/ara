"""Dense boot (right foot, mm) from the solids of ../boots/last.py plus sewn panels, cap, padded collar and laces -> <W>/boot.npz. Pure numpy."""
import sys, os, pickle
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE + '/../boots', HERE + '/../../arms']
from last import *
import last
import __main__; __main__.Grid = Grid
OUTD = os.environ.get('ARA_SOLDIER_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/finish/soldier/build')
edge, fine, up, so = pickle.load(open(WK + '/grids.pkl', 'rb')); nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
P, T = nets(up); hid = so(P) < -2.5; T = T[~hid[T].all(1)]; u, inv = np.unique(T, return_inverse=True); P, T = P[u], inv.reshape(-1, 3); N = nrm(up.grad(P, 1.))
S, U = nets(so); hid = up(S) < -3; U = U[~hid[U].all(1)]; u, inv = np.unique(U, return_inverse=True); S, U = S[u], inv.reshape(-1, 3)
x, y, z = P.T; groove = lambda d, w=.7: -np.exp(-(d / w) ** 2)
# line along the instep, from the vamp to the collar
ys = np.linspace(118, 52, 40); line = np.stack([np.zeros(200), np.interp(np.linspace(0, 1, 200), [0, .42, .62, 1], [122, 78, 65, 58]), np.interp(np.linspace(0, 1, 200), [0, .42, .62, 1], [92, 128, 160, 226])], 1)
def settle(q):
    for _ in range(8): g = up.grad(q, 1.); q = q - g * (up(q) / np.maximum((g * g).sum(1), .05))[:, None].clip(-4, 4)
    return q
cx = lambda zz: (LAT(zz) + MED(zz)) / 2
line[:, 0] = np.interp(line[:, 2], [92, 150, 226], [1, 0, -4]); line = settle(line); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
from scipy.spatial import cKDTree
d, i = cKDTree(line).query(P); lat = x - line[i, 0]; al = s[i]; front = (N[:, 1] > -.1) & (al > 1); side = np.abs(lat); half = 15 + 4 * al / s[-1]
tongue = front * ss(half + .6, half - .6, side); h = np.zeros(len(P)); h += -2.2 * tongue + 1.3 * tongue * np.exp(-(lat / 11.) ** 2)          # facings stand above the padded tongue
h += 1.1 * front * ss(half + 15, half + 13.6, side) * (1 - tongue)                                             # facing strip with the eyelets
cap = 178 - .0035 * x ** 2 * 1.6; h += .9 * ss(cap - .6, cap + .6, y) * (z < 90)                                  # toe cap
heel = -34 + .22 * (z - 60); h += .9 * ss(heel + .6, heel - .6, y) * ss(112, 110.5, z)                            # heel counter
col = 192 + .06 * y; pad = ss(col - 1, col + 6, z); h += 2.6 * pad * np.abs(np.sin((z - col) / 13.5 * np.pi)) ** .6 * (1 - tongue)          # padded collar rolls
h += .8 * np.exp(-((y + 68) / 60.) ** 2) * ss(9.5, 8.3, np.abs(x + 1)) * (y < -40) * (z > 60)                       # pull strip at the back
flex = np.clip(1 - np.abs(y - 128) / 26, 0, 1) * ss(110, 70, side * 1.6); h += -.9 * flex * np.maximum(np.sin((y + .10 * np.abs(x - 4) * 3 + 2 * np.sin(x * .13)) * .62), 0) ** 3 * (z > 45)      # creases where the foot bends
ank = np.exp(-((z - 128 - .25 * (y - 20)) / 14) ** 2) * (y < 50); h += -1.0 * ank * np.maximum(np.sin(z * .55 + .05 * y + 1.3 * np.sin(y * .08)), 0) ** 2
inner = up(P + N * -9) < -99; Q = P + N * h[:, None]; mat = np.where(tongue > .5, 1, np.where(pad * (1 - tongue) > .5, 1, 0))
V, F, M = [Q, S], [T, U + len(Q)], [mat[T].max(1), np.full(len(U), 2)]; n = len(Q) + len(S)
def tube(C, r, k=8):
    t = nrm(np.gradient(C, axis=0)); a = nrm(np.cross(t, [0, .3, 1.])); b = np.cross(t, a); w = np.linspace(0, 2 * np.pi, k, endpoint=False); G = C[:, None] + (np.cos(w)[None, :, None] * a[:, None] * 1.25 + np.sin(w)[None, :, None] * b[:, None] * .8) * r
    m = len(C); f = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(m - 1) for j in range(k)]; f = np.array(f); return G.reshape(-1, 3), np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
def add(G, f, m):
    global n
    V.append(G); F.append(f + n); M.append(np.full(len(f), m)); n += len(G)
rows = np.linspace(10, s[-1] - 14, 9); at = lambda a, o, l: (lambda q: q + nrm(up.grad(q, 1.)) * l)(settle(np.stack([np.interp(a, s, line[:, k]) for k in range(3)], 1) + np.stack([o, np.zeros(len(o)), np.zeros(len(o))], 1)))
for i in range(9):
    w = 19 + 4 * rows[i] / s[-1]; t = np.linspace(-1, 1, 17)
    for g in ((-1, 1) if i < 8 else ()): add(*tube(at(rows[i] + (rows[i + 1] - rows[i]) * (t + 1) / 2, t * w * g, (1.6 + (2.2 if g == 1 else .9) * (1 - t ** 4))[:, None]), 2.1), 3)
    for g in (-1, 1):
        c = at(np.array([rows[i]]), np.array([w * g]), 1.2)[0]; m = nrm(up.grad(c[None], 1.))[0]; e = nrm(np.cross(m, [0, 0, 1.])); e2 = np.cross(m, e); a = np.linspace(0, 2 * np.pi, 12, endpoint=False); ring = c + (np.cos(a)[:, None] * e + np.sin(a)[:, None] * e2) * 4.4; R2 = np.vstack([ring, ring]); add(*tube(R2[:14], 1.5, 6), 4)
t = np.linspace(0, 1, 26); p0 = at(np.array([rows[8]]), np.array([0.]), 4)[0]
for g in (-1, 1): L = np.stack([p0[0] + g * (17 * np.sin(t * np.pi) + 5 * t), p0[1] + 3 + 7 * np.sin(t * np.pi), p0[2] - 26 * t ** 1.3 + 5 * np.sin(t * np.pi)], 1); add(*tube(L, 1.9), 3); L2 = np.stack([p0[0] + g * 26 * t, p0[1] + 3 + 3 * np.sin(t * np.pi) - 6 * t, p0[2] - 34 * t ** 1.6], 1); add(*tube(L2, 1.9), 3)
add(*tube(np.stack([p0[0] + np.linspace(-6, 6, 7), np.full(7, p0[1] + 3.5), np.full(7, p0[2])], 1), 3.4), 3)
V = np.vstack(V); F = np.vstack(F); M = np.concatenate(M); np.savez(OUTD + '/boot.npz', V=V, F=F, M=M); print('boot', len(V), len(F), V.min(0), V.max(0))
import quick; a = V[F]; fn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); vn = np.zeros_like(V); [np.add.at(vn, F[:, k], fn) for k in range(3)]
W2 = [((600, 70, 190), (0, 70, 110), (0, 0, 1), 330), ((350, 520, 330), (0, 70, 95), (0, 0, 1), 330), ((-420, -420, 260), (0, 60, 95), (0, 0, 1), 330), ((60, 560, 220), (0, 60, 110), (0, 0, 1), 330)]
quick.save(OUTD + '/boot.png', [quick.shot(V, nrm(vn), F, *v, 640) for v in W2])
