"""Shape of the boot (right foot, millimetres): origin on the ground under the ankle joint, +X outer side, +Y toe, +Z up.
Everything is an implicit solid sampled on a grid; mesh and textures read the same numbers, so the fine shape is baked without a high-poly file."""
import sys, os; sys.path.insert(0, '/home/user/ara/tools/arms'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import *                                                       # sdpoly, rounded, fbm, ss, norm, dot, unit
from scipy.ndimage import map_coordinates, spline_filter, gaussian_filter, distance_transform_edt
from scipy.interpolate import CubicSpline, PchipInterpolator
WK = os.environ.get('ARA_BOOTS', '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/boots')
def closed(pts, n=900):
    p = np.array(pts + pts[:1], float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** .5)]; q = CubicSpline(d, p, bc_type='periodic')(np.linspace(0, d[-1], 6000)); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, s[-1], n, endpoint=False); return np.stack([np.interp(t, s, q[:, k]) for k in (0, 1)], 1), s[-1]
# edge of the insole seen from above, clockwise from the heel
OUT, PERI = closed([(2, -76), (22, -69), (33, -48), (36.5, -15), (39, 25), (46.5, 70), (54, 108), (56, 140), (51, 172), (37, 202), (14, 219), (-9, 222.5), (-29, 213), (-42.5, 190), (-49, 162), (-49.5, 134), (-43, 100), (-35.5, 60), (-32.5, 20), (-32, -20), (-29.5, -48), (-19, -69)])
curve = lambda pts: (lambda f: lambda x: f(np.clip(x, pts[0][0], pts[-1][0])))(PchipInterpolator(*np.array(pts, float).T))
FEATHER = 27.                                                              # height at which the upper disappears into the sole
TOP = curve([(-80, 158), (30, 160), (60, 146), (85, 122), (110, 102), (135, 89), (160, 81.5), (185, 77), (205, 74), (230, 71)])     # ridge of the foot
HALF = curve([(-80, 33), (0, 34), (60, 39), (110, 47), (150, 49), (180, 47), (230, 44)])
FRONT = curve([(26, 34), (60, 62), (120, 63), (150, 57), (175, 51.5), (205, 48.5), (240, 50)])
BACK = curve([(26, -70), (60, -71), (105, -64), (150, -61), (190, -61.5), (240, -65)])
MED = curve([(26, -27), (60, -33), (105, -39), (150, -41), (190, -46), (240, -54)])
LAT = curve([(26, 31), (60, 37.5), (105, 42.5), (150, 42), (190, 42.5), (240, 44)])
SPRING = lambda y: 11 * np.clip((y - 135) / 95, 0, 1.2) ** 2.1               # the toe lifts off the ground
COLLAR = lambda y: 232 + .05 * y
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
class Grid:
    """Values on a regular grid, read anywhere with cubic splines."""
    def __init__(s, lo, hi, h): s.lo, s.h = np.array(lo, float), h; s.n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1; s.ax = [s.lo[k] + h * np.arange(s.n[k]) for k in range(len(lo))]
    def mesh(s): return np.meshgrid(*s.ax, indexing='ij')
    def set(s, v): s.v = v.astype('f4'); s.c = spline_filter(s.v, 3, output='f4'); return s
    def __call__(s, P): return map_coordinates(s.c, ((np.asarray(P) - s.lo) / s.h).T, order=3, prefilter=False, mode='nearest')
    def grad(s, P, e=.5): P = np.asarray(P); I = np.eye(P.shape[1]) * e; return np.stack([s(P + i) - s(P - i) for i in I], 1) / (2 * e)
def inside(poly, p):
    c = np.zeros(len(p), bool); a = poly; b = np.roll(poly, -1, 0)
    for (x1, y1), (x2, y2) in zip(a, b): m = (y1 > p[:, 1]) != (y2 > p[:, 1]); c ^= m & (p[:, 0] < (x2 - x1) * (p[:, 1] - y1) / ((y2 - y1) if y2 != y1 else 1e-9) + x1)
    return c
def make_plan():
    fine, _ = closed([tuple(q) for q in OUT[::10]], 9000); g = Grid((-90, -110), (90, 260), .5); X, Y = g.mesh(); p = np.stack([X.ravel(), Y.ravel()], 1); d, i = cKDTree(fine).query(p); d = np.where(inside(OUT, p), -d, d); g.set(d.reshape(X.shape)); return g, fine
def upper_grid(edge, h=1.5):
    g = Grid((-78, -100, 6), (78, 245, 252), h); X, Y, Z = g.mesh(); x2, y2 = np.meshgrid(g.ax[0], g.ax[1], indexing='ij'); d2 = edge(np.stack([x2.ravel(), y2.ravel()], 1)).reshape(x2.shape)
    y = g.ax[1]; top, half, spr = TOP(y), HALF(y), SPRING(y); q = np.clip((-d2 + .6) / half, -1, 1); p = 2.35; zt = FEATHER - 12 + (top - FEATHER + 12) * np.where(q > 0, np.clip(1 - (1 - np.clip(q, 0, 1)) ** p, 0, 1) ** (1 / 2.15), q * 1.5); f = Z - (zt + spr * .9)[..., None]; f = np.maximum(f / np.maximum(np.linalg.norm(np.stack(np.gradient(f, h)), axis=0), 1), Z - (np.maximum(top, 150 * (y < 40)) + spr)[:, None])
    z = g.ax[2]; cy, b = (FRONT(z) + BACK(z)) / 2, (FRONT(z) - BACK(z)) / 2; cx, a = (LAT(z) + MED(z)) / 2, (LAT(z) - MED(z)) / 2; u, v = (X - cx) / a, (Y - cy) / b; nar = 1 - .14 * v; r = (np.abs(u / nar) ** 2.25 + np.abs(v) ** 2.25) ** (1 / 2.25); s = (r - 1) * np.minimum(a, b); 
    f = smin(f, s, 26)
    for c, R in (((31.5, -2, 112), 12), ((-28, 4, 116), 12)): f = smin(f, np.sqrt((X - c[0]) ** 2 + (Y - c[1]) ** 2 + (Z - c[2]) ** 2) - R, 20)                       # ankle bones
    f = gaussian_filter(f, 1.6); lid = Z - COLLAR(Y); f = -smin(-f, -lid, 5); well = np.maximum(s + 7.5, 205 - Z); f = -smin(-f, well, 3); f = np.maximum(f, 19 + SPRING(Y) - Z)                # open collar
    return g.set(f)
# ------------------------------------------------------------------ sole
def lugs2d(edge, fine, p):
    """Negative inside a tread block; p = points on the plan."""
    d = edge(p); i = cKDTree(fine).query(p)[1]; a = i / len(fine) * PERI; n = 32; L = PERI / n; y, x = p[:, 1], p[:, 0]; arch = (y > -3) & (y < 48)
    slant = np.where(d > -40, (-d) * .22, 0); u = ((a + slant) / L) % 1; ring = np.maximum(np.abs(u - .5) * L - (L / 2 - 2.6), np.maximum(-d - 21 - 3 * np.sin(a / L * np.pi) ** 2, d - 2.4))
    cx = np.interp(y, [-76, 0, 60, 130, 180, 222], [2, 2.5, 4, 3, -1, -7]); k = (y - .62 * np.abs(x - cx)) / 21.5; v = np.maximum(np.abs(k % 1 - .5) * 21.5 * .85 - 6.0, d + 26); v = np.maximum(v, 1.6 - np.abs(x - cx)); r = np.minimum(ring, v); bar = np.maximum(np.maximum(np.abs((y - 22) % 11 - 5.5) - 3.4, d + 7), np.maximum(-1 - y, y - 46)); return np.where(arch, np.maximum(bar, 0) * 0 + bar, np.maximum(r, np.maximum(-(y - 50.5), y + 5.5) * 0 + np.where(y > 22, 50.5 - y, y + 5.5)))
def sole_grid(edge, fine, h=1.):
    g = Grid((-74, -98, -6), (76, 244, 52), h); x2, y2 = np.meshgrid(g.ax[0], g.ax[1], indexing='ij'); q = np.stack([x2.ravel(), y2.ravel()], 1); d2 = edge(q).reshape(x2.shape)[..., None]; lug = lugs2d(edge, fine, q).reshape(x2.shape)[..., None]; y = y2[..., None]; Z = g.ax[2][None, None] - SPRING(y); box = lambda d, a, b, r: (lambda u, v: np.hypot(np.maximum(u + r, 0), np.maximum(v + r, 0)) + np.minimum(np.maximum(u, v) + r, 0) - r)(d, np.maximum(a - Z, Z - b))
    arch = ss(-6, 0, y) * (1 - ss(46, 54, y)); toe = ss(168, 205, y); heel = ss(-40, -66, y)
    flare = 2.6 + .9 * np.sin(np.clip((Z - 8) / 22, 0, 1) * np.pi) * 0 + 2.0 * ss(20, 8, Z) * (1 - arch) - 1.2 * np.exp(-((Z - 20.5) / 1.1) ** 2)
    top = 31 + 13 * toe * 1.0 + 7 * heel
    mid = box(d2 - flare + 2.4 * ss(24, 48, Z), 7.5 + 4 * arch, top, 2.2); slab = box(lug, 0 + 5.5 * arch, 11, 1.3); f = smin(mid, slab, 1.6)
    return g.set(gaussian_filter(f, .5))
def nets(g):
    """Surface nets: one vertex per crossed cell, pulled onto the surface."""
    v = g.v; s = v < 0; n = v.shape; c = np.zeros(tuple(k - 1 for k in n), 'i4'); S = np.zeros(c.shape + (3,), 'f4'); w = c.astype('f4')
    cor = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; sl = lambda o: tuple(slice(o[a], n[a] - 1 + o[a]) for a in range(3)); cnt = sum(s[sl(o)].astype('i1') for o in cor); on = (cnt > 0) & (cnt < 8); C = np.argwhere(on); idx = -np.ones(c.shape, 'i8'); idx[on] = np.arange(len(C)); P = np.zeros((len(C), 3)); W = np.zeros(len(C))
    val = {o: v[C[:, 0] + o[0], C[:, 1] + o[1], C[:, 2] + o[2]] for o in cor}
    for a in range(3):
        for o in cor:
            if o[a]: continue
            q = list(o); q[a] = 1; q = tuple(q); x, y = val[o], val[q]; m = (x < 0) != (y < 0); t = x[m] / (x[m] - y[m]); e = np.tile(np.array(o, float), (m.sum(), 1)); e[:, a] += t; P[m] += e; W[m] += 1
    P = (C + P / W[:, None]) * g.h + g.lo; F = []
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3; o = [slice(None)] * 3; o[a] = slice(0, -1); r = [slice(None)] * 3; r[a] = slice(1, None); m = np.zeros(n, bool); m[tuple(o)] = s[tuple(o)] != s[tuple(r)]; E = np.argwhere(m); E = E[(E[:, b] > 0) & (E[:, d] > 0) & (E[:, b] < n[b] - 1) & (E[:, d] < n[d] - 1)]; ins = s[tuple(E.T)]; q = []
        for x, y in ((-1, -1), (0, -1), (0, 0), (-1, 0)): k = E.copy(); k[:, b] += x; k[:, d] += y; q.append(idx[tuple(k.T)])
        q = np.stack(q, 1); q[~ins] = q[~ins][:, ::-1]; F.append(q)
    F = np.vstack(F); F = F[(F >= 0).all(1)]; T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    for _ in range(3): G = g.grad(P); P -= G * (g(P) / np.maximum((G * G).sum(1), .05))[:, None].clip(-1, 1)
    return P, T
if __name__ == '__main__':
    import pickle, quick; e, fine = make_plan(); u = upper_grid(e); s = sole_grid(e, fine); pickle.dump((e, fine, u, s), open(WK + '/grids.pkl', 'wb'))
    A, B = nets(u), nets(s); print(len(A[1]), len(B[1])); P = np.vstack([A[0], B[0]]); T = np.vstack([A[1], B[1] + len(A[0])]); N = np.vstack([norm(u.grad(A[0])), norm(s.grad(B[0]))])
    V = [((600, 70, 90), (0, 70, 110), (0, 0, 1), 330), ((350, 520, 330), (0, 70, 95), (0, 0, 1), 330), ((-420, -420, 260), (0, 60, 95), (0, 0, 1), 330), ((60, 60, -600), (0, 72, 0), (0, 1, 0), 330)]
    quick.save(WK + '/clay.png', [quick.shot(P, N, T, *v, 800) for v in V])
