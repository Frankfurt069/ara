"""Where gear sits. A Shell is a smooth surface round a part of the body; flat patterns (u across, v up, w outwards, millimetres) are laid onto it.
Body space: mm, x to his right, y forward, z up. u x v = w, so on his chest u runs to his left and lettering reads correctly from outside."""
import sys, os, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [f'{HERE}/../body', f'{HERE}/../../../src/characters/pipeline']
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter, gaussian_filter1d
V3 = lambda *a: np.array(a, float)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

class Body:
    """Shape and skeleton of one soldier, without clothes. bone(name) in mm, tree of trunk or one leg."""
    def __init__(s, id):
        from bodies import BODIES; from mhlib import Human; import bpy
        s.h = Human(BODIES[id]); s.rig = s.h.armature(); s.full = s.h.mesh('full', ['body']); s.h.skin(s.full, s.rig); s.W = s.h.weights(); s.B = s.h.bones
        s.co = s.h.co * 1000; s.faces = [f for f, _ in s.h.groups['helper-tights']]; s.full.hide_render = True
        part = lambda names: s.W[:, [s.B.index(n) for n in names]].sum(1)
        arm = part(['upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r']); s.trunk = s._tree(lambda f: max(arm[i] for i in f) < .55); s.leg = {q: s._tree(lambda f: sum(s.co[i][0] for i in f) * k > 0) for q, k in (('l', -1), ('r', 1))}
    def _tree(s, keep): F = [f for f in s.faces if keep(f)]; return BVHTree.FromPolygons(s.co.tolist(), F)
    def bone(s, n, tail=False): b = s.rig.data.bones[n]; return np.array(b.tail_local if tail else b.head_local) * 1000
    def weights(s, P, names):
        """Skin weights of the nearest skin, only over the given bones."""
        if not hasattr(s, '_bt'):
            s.full.data.calc_loop_triangles(); s._tri = [tuple(t.vertices) for t in s.full.data.loop_triangles]; ids = np.zeros(len(s.full.data.vertices), int); s.full.data.attributes['mh'].data.foreach_get('value', ids); s._ids = ids; s._pts = s.co[ids]; s._bt = BVHTree.FromPolygons(s._pts.tolist(), s._tri)
        from mathutils.interpolate import poly_3d_calc
        ix = [s.B.index(n) for n in names]; Wn = s.W[s._ids][:, ix]; out = np.zeros((len(P), len(names)))
        for k, p in enumerate(P): q, _, f, _ = s._bt.find_nearest(Vector(p)); t = s._tri[f]; out[k] = np.array(poly_3d_calc([Vector(s._pts[i]) for i in t], q)) @ Wn[list(t)]
        return out / np.maximum(out.sum(1, keepdims=True), 1e-6)

def hull2(P):
    from scipy.spatial import ConvexHull
    return P[ConvexHull(P).vertices]

class Shell:
    """v range along the axis, centre line p0 + dir * v ... For the trunk the axis is world z and v = height. extra(v) -> more points (n, 2) in the slice, clear = distance to the skin."""
    N = 360
    def __init__(s, tree, v0, v1, clear, centre=(0, 25), axis=None, front=(0, 1, 0), extra=None, step=6, smooth=(2, 4), hull=True):
        s.v = np.arange(v0, v1 + step, step, float); s.axis = axis; F = np.array(front, float); up = V3(0, 0, 1) if axis is None else unit(np.array(axis[1], float) - axis[0]); F = unit(F - up * (F @ up)); U = np.cross(up, F); s.up = up; ph = np.arange(s.N) / s.N * 2 * math.pi - math.pi; D2 = np.stack([np.cos(ph), np.sin(ph)], 1); R = np.zeros((len(s.v), s.N)); s.O = np.zeros((len(s.v), 3))
        for i, v in enumerate(s.v):
            o = V3(centre[0], centre[1], v) if axis is None else np.array(axis[0], float) + up * v; s.O[i] = o
            for j, (c, k) in enumerate(D2): d = F * c + U * k; h = tree.ray_cast(Vector(o + d * 420), Vector(-d)); R[i, j] = 420 - h[3] if h[0] else np.nan
            bad = np.isnan(R[i])
            if bad.any(): R[i, bad] = np.interp(ph[bad], ph[~bad], R[i, ~bad], period=2 * math.pi)
        base = gaussian_filter(R, (1, 2), mode=('nearest', 'wrap')) + (np.array([clear(v) for v in s.v])[:, None] if callable(clear) else clear); Q = base.copy()
        for i, v in enumerate(s.v):
            pts = D2 * base[i][:, None]
            if extra is not None:
                e = extra(v)
                if e is not None: pts = np.concatenate([pts, e])
            if hull: Q[i] = _radial(hull2(pts), ph)
        Q = np.maximum(gaussian_filter(Q, smooth, mode=('nearest', 'wrap')), base - 4); s.C = s.O[:, None] + (F * D2[:, :1])[None] * Q[..., None] + (U * D2[:, 1:])[None] * Q[..., None]; s.F, s.U = F, U
        dv = np.gradient(s.C, axis=0); du = np.roll(s.C, -1, 1) - np.roll(s.C, 1, 1); n = unit(np.cross(du, dv)); s.n = unit(np.stack([gaussian_filter(n[..., k], (2, 3), mode=('nearest', 'wrap')) for k in range(3)], -1))
        e = np.linalg.norm(np.roll(s.C, -1, 1) - s.C, axis=2); cum = np.concatenate([np.zeros((len(s.v), 1)), np.cumsum(e, 1)], 1); s.L = cum[:, -1]; s.S = cum - cum[:, s.N // 2][:, None]                                       # 0 = front
    def length(s, v): return float(np.interp(v, s.v, s.L))
    def _at(s, i, u):
        L = s.L[i]; lo = s.S[i, 0]; q = (u - lo) % L + lo; k = np.empty(len(u), int); f = np.empty(len(u))
        for r in np.unique(i): m = i == r; j = np.clip(np.searchsorted(s.S[r], q[m], 'right') - 1, 0, s.N - 1); k[m] = j; f[m] = (q[m] - s.S[r, j]) / np.maximum(s.S[r, j + 1] - s.S[r, j], 1e-9)
        k2 = (k + 1) % s.N; f = f[:, None]; return s.C[i, k] * (1 - f) + s.C[i, k2] * f, s.n[i, k] * (1 - f) + s.n[i, k2] * f
    def __call__(s, P, back=False):
        """P (n, 3) of u, v, w -> body space. back: u counts from the middle of the back."""
        P = np.atleast_2d(np.asarray(P, float)); x = (np.clip(P[:, 1], s.v[0], s.v[-1]) - s.v[0]) / (s.v[1] - s.v[0]); i = np.clip(x.astype(int), 0, len(s.v) - 2); f = (x - i)[:, None]; over = (P[:, 1] - np.clip(P[:, 1], s.v[0], s.v[-1]))[:, None]
        ua, ub = (P[:, 0] + s.L[i] / 2, P[:, 0] + s.L[i + 1] / 2) if back else (P[:, 0], P[:, 0]); a, na = s._at(i, ua); b, nb = s._at(i + 1, ub); n = unit(na * (1 - f) + nb * f); return a * (1 - f) + b * f + n * P[:, 2:3] + s.up * over

def _radial(H, ph):
    """Distance of a convex outline round the origin per direction."""
    A, B = H, np.roll(H, -1, 0); d = np.stack([np.cos(ph), np.sin(ph)], 1); r = np.zeros(len(ph))
    for a, b in zip(A, B):
        e = b - a; det = d[:, 0] * -e[1] + d[:, 1] * e[0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det); t = (a[0] * -e[1] + a[1] * e[0]) / det; u = (d[:, 0] * a[1] - d[:, 1] * a[0]) / det; ok = (t > 0) & (u >= -1e-6) & (u <= 1 + 1e-6); r = np.where(ok, np.maximum(r, t), r)
    return r

class Strap:
    """Runs from the chest over the shoulder to the back in the plane x = side * at. u across, v along (0 = front end), w outwards."""
    def __init__(s, tree, x, start, end, clear, half=30):
        o = V3(x, 20, 1395); a = np.radians(np.arange(-12, 193, 2.0)); rows = []
        for dx in (-half, 0, half):
            pts = []
            for t in a:
                d = V3(0, math.cos(t), math.sin(t)); h = tree.ray_cast(Vector(o + V3(dx, 0, 0) + d * 420), Vector(-d)); pts.append(420 - h[3] if h[0] else np.nan)
            r = np.array(pts); k = np.isnan(r); r[k] = np.interp(a[k], a[~k], r[~k]); rows.append(gaussian_filter1d(r, 2) + clear)
        R = gaussian_filter1d(np.array(rows), 2.0, axis=1); P = [o + V3(dx, 0, 0) + np.stack([0 * a, np.cos(a), np.sin(a)], 1) * r[:, None] for dx, r in zip((-half, 0, half), R)]
        mid = P[1]; keep = (mid[:, 2] > max(start[2], end[2]) + 14); C = np.concatenate([[start], mid[keep], [end]]); side = P[0] - P[2] if x > 0 else P[0] - P[2]; side = np.concatenate([[[-1, 0, 0]], unit(side[keep]), [[-1, 0, 0]]])   # u points to his left
        H = hull2(C[:, 1:]); H = C                                                         # chest and back hollows are bridged below
        for _ in range(60):                                                              # stretch: points never sink, corners even out
            m = C.copy(); m[1:-1] = (C[:-2] + C[2:]) / 2; up = ((m - H) * unit(C - [x, 20, 1395])).sum(1) > 0; C[up] = m[up]; q = C.copy(); q[1:-1] = C[1:-1] * .8 + (C[:-2] + C[2:]) * .1; q[0], q[-1] = C[0], C[-1]; C = q
        e = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); s.L = e[-1]; t = np.arange(0, s.L + 3, 3); t[-1] = s.L; s.t = t; s.C = np.stack([gaussian_filter1d(np.interp(t, e, C[:, k]), 3, mode='nearest') for k in range(3)], 1); s.C[0], s.C[-1] = start, end
        T = unit(np.gradient(s.C, axis=0)); U = np.stack([gaussian_filter1d(np.interp(t, e, side[:, k]), 5, mode='nearest') for k in range(3)], 1); U = unit(U - T * (U * T).sum(1, keepdims=True)); s.U, s.W = U, np.cross(U, T)
    def __call__(s, P, back=False):
        P = np.atleast_2d(np.asarray(P, float)); f = lambda A: np.stack([np.interp(P[:, 1], s.t, A[:, k]) for k in range(3)], 1); T = unit(s.C[1] - s.C[0]), unit(s.C[-1] - s.C[-2]); o = np.minimum(P[:, 1], 0)[:, None] * T[0] + np.maximum(P[:, 1] - s.L, 0)[:, None] * T[1]; return f(s.C) + o + unit(f(s.U)) * P[:, :1] + unit(f(s.W)) * P[:, 2:3]

def frame(M, u, v, w=0, back=False, tilt=0):
    """Rigid placement for hard things: matrix from flat space to body space, touching the shell at (u, v)."""
    p, a, b = M(np.array([[u, v, w], [u + 4, v, w], [u, v + 4, w]]), back); x = unit(a - p); y = b - p; y = unit(y - x * (y @ x)); z = np.cross(x, y); R = np.array([[*r] for r in np.stack([x, y, z], 1)]); m = Matrix.Identity(4)
    for i in range(3):
        for j in range(3): m[i][j] = R[i, j]
        m[i][3] = p[i]
    return m @ Matrix.Rotation(math.radians(tilt), 4, 'Z')
