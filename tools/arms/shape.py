"""Step "mesh": glove, knuckle guard, wrist strap, watch, in the bind pose (a hand half closed, so that the grip needs little bending).
Right hand, hand space in millimetres (see hand.py). The left one is the mirror image with its own texture area."""
import sys; sys.path.insert(0, '/home/user/ara/tools/arms'); sys.path.insert(0, '/home/user/ara/tools/weapons')
import os, numpy as np
from scipy.spatial import cKDTree
WORK = '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/arms'; FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky']
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
SCALE = .955
CUFF = -66                                                          # end of the glove on the forearm
# extra bend of the bind pose in degrees: spread, joint 1, 2, 3
BEND = {'index': (6, 14, 24, 12), 'middle': (1, 15, 25, 12), 'ring': (-9, 16, 25, 12), 'pinky': (-17, 17, 24, 12), 'thumb': (0, 0, 6, 8)}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x) - a) / (b - a), 0, 1))
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def dot(a, b): return (a * b).sum(-1)
def rotv(axis, deg):
    a = unit(axis); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
class Rig:
    """Bones: forearm, twist, hand and three per finger. frame = columns side, along, dorsal."""
    def __init__(s, H):
        J = {k[:-2]: (a * SCALE, b * SCALE) for k, (a, b) in H.J.items() if k.endswith('_r')}; s.J = J; s.fing = {}
        for f in FINGERS:
            p = np.array([J[f'{f}_01'][0], J[f'{f}_02'][0], J[f'{f}_03'][0], J[f'{f}_03'][1]]); 
            if f != 'thumb': p[:, 2] -= 1.0; p[0] -= unit(p[1] - p[0]) * 7                # the knuckle lies further back than in the source rig
            y = unit(p[3] - p[0]); d = np.array([0, 0, 1.]) if f != 'thumb' else np.array([-.80, -.10, .60]); d = unit(d - y * (d @ y)); s.fing[f] = dict(p=p, d=d)
        s.names = ['forearm', 'twist', 'hand'] + [f'{f}_{i}' for f in FINGERS for i in (1, 2, 3)]; s.parent = {'forearm': None, 'twist': 'forearm', 'hand': 'forearm'}
        for f in FINGERS: s.parent.update({f'{f}_1': 'hand', f'{f}_2': f'{f}_1', f'{f}_3': f'{f}_2'})
        s.elbow = J['lowerarm'][0]; up = np.array([0, 0, 1.]); fr = lambda y, d: np.stack([np.cross(unit(y), unit(d - unit(y) * (d @ unit(y)))), unit(y), unit(d - unit(y) * (d @ unit(y)))], 1)
        s.rest = {'hand': (np.zeros(3), np.eye(3))}
        for f in FINGERS:
            q = s.fing[f]
            for i in range(3): s.rest[f'{f}_{i + 1}'] = (q['p'][i], fr(q['p'][i + 1] - q['p'][i], q['d']))
        s.bind = {'hand': s.rest['hand']}; s.move = {'hand': (np.eye(3), np.zeros(3))}
        for f in FINGERS:
            R, t = np.eye(3), np.zeros(3)
            for i in range(3):
                o, F = s.rest[f'{f}_{i + 1}']; r = rotv(F[:, 0], -BEND[f][i + 1])
                if i == 0: r = rotv([0, 0, 1.], -BEND[f][0] * 1.0) @ r
                t = R @ (o - r @ o) + t; R = R @ r; s.move[f'{f}_{i + 1}'] = (R, t); s.bind[f'{f}_{i + 1}'] = (R @ o + t, R @ F)
            q['bp'] = np.array([s.bind[f'{f}_{i}'][0] for i in (1, 2, 3)] + [R @ q['p'][3] + t])
        a = unit(-s.elbow); s.arm = a; s.bind['forearm'] = (s.elbow, fr(a, up)); s.bind['twist'] = (s.elbow * .45, fr(a, up)); s.move['forearm'] = s.move['twist'] = s.move['hand']
    def pose(s, P, N, W):
        """Dual quaternion blending keeps the volume of the joints."""
        def quat(R): 
            w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2; return np.array([w, (R[2, 1] - R[1, 2]) / (4 * w), (R[0, 2] - R[2, 0]) / (4 * w), (R[1, 0] - R[0, 1]) / (4 * w)])
        def mul(a, b): return np.stack([a[..., 0] * b[..., 0] - a[..., 1] * b[..., 1] - a[..., 2] * b[..., 2] - a[..., 3] * b[..., 3], a[..., 0] * b[..., 1] + a[..., 1] * b[..., 0] + a[..., 2] * b[..., 3] - a[..., 3] * b[..., 2], a[..., 0] * b[..., 2] - a[..., 1] * b[..., 3] + a[..., 2] * b[..., 0] + a[..., 3] * b[..., 1], a[..., 0] * b[..., 3] + a[..., 1] * b[..., 2] - a[..., 2] * b[..., 1] + a[..., 3] * b[..., 0]], -1)
        Q = np.array([quat(s.move[n][0]) for n in s.names]); D = np.array([.5 * mul(np.r_[0, s.move[n][1]], q) for n, q in zip(s.names, Q)]); q = W @ Q; d = W @ D; L = np.linalg.norm(q, axis=1, keepdims=True); q /= L; d /= L; c = q * [1, -1, -1, -1]
        r = lambda v: mul(mul(q, np.column_stack([np.zeros(len(v)), v])), c)[:, 1:]; return r(P) + 2 * mul(d, c)[:, 1:], norm(r(N))
def vnormals(P, T):
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); n = np.zeros_like(P)
    for k in range(3): np.add.at(n, T[:, k], f)
    return norm(n)
def tri(F): return np.array([t for q in F for t in ([q[0], q[1], q[2]], [q[0], q[2], q[3]])[:len(q) - 2]])
def edges(T): e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); return np.unique(e, axis=0)
def smooth(A, E, n, k=.5, w=None):
    c = np.bincount(E.ravel(), minlength=len(A)).astype(float); c = c[:, None] if A.ndim > 1 else c
    for _ in range(n):
        s = np.zeros_like(A); np.add.at(s, E[:, 0], A[E[:, 1]]); np.add.at(s, E[:, 1], A[E[:, 0]]); B = s / np.maximum(c, 1); kk = k if w is None else (k * w)[:, None] if A.ndim > 1 else k * w; A = A + (B - A) * kk
    return A
def finger(rig, P, bind=False):
    """Nearest finger, length along it from the knuckle, vector from its axis, side and dorsal directions."""
    n = len(P); best = np.full(n, 1e9); F = np.zeros(n, int); t = np.zeros(n); R = np.zeros((n, 3)); ax = np.zeros((n, 3))
    for k, f in enumerate(FINGERS):
        p = rig.fing[f]['bp' if bind else 'p']; L = np.linalg.norm(np.diff(p, axis=0), axis=1); at = 0
        for i in range(3):
            d = (p[i + 1] - p[i]) / L[i]; u = (P - p[i]) @ d; u = np.clip(u, -40 if i == 0 else 0, 1e9 if i == 2 else L[i]); r = P - p[i] - np.minimum(u, L[i])[:, None] * d; D = np.linalg.norm(r, axis=1) + (np.maximum(0, -u) * .6 if i == 0 else 0); m = D < best; best[m] = D[m]; F[m] = k; t[m] = at + u[m]; R[m] = (P - p[i] - u[:, None] * d)[m]; ax[m] = d; at += L[i]
    d = np.array([rig.fing[f]['d'] for f in FINGERS])[F]; d = norm(d - ax * dot(d, ax)[:, None]); s = np.cross(ax, d); return F, t, np.arctan2(dot(R, s), dot(R, d)), np.linalg.norm(R, axis=1), d
def lengths(rig, f): return np.cumsum(np.linalg.norm(np.diff(rig.fing[f]['p'], axis=0), axis=1))
def subdivide(P, F, A):
    """Catmull-Clark step on quads with a border; A = values per vertex, smoothed the same way."""
    F = np.array(F); n, m = len(P), len(F); X = np.column_stack([P, A]); fp = X[F].mean(1); e = np.sort(np.stack([F, np.roll(F, -1, 1)], -1).reshape(-1, 2), 1); u, inv, cnt = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); fi = np.repeat(np.arange(m), 4)
    es = np.zeros((len(u), X.shape[1])); np.add.at(es, inv, fp[fi]); mid = (X[u[:, 0]] + X[u[:, 1]]) / 2; border = cnt == 1; ep = np.where(border[:, None], mid, (X[u[:, 0]] + X[u[:, 1]] + es) / 4)
    val = np.bincount(u.ravel(), minlength=n).astype(float); Fs = np.zeros_like(X); fc = np.bincount(F.ravel(), minlength=n); np.add.at(Fs, F.ravel(), np.repeat(fp, 4, 0)); Rs = np.zeros_like(X); np.add.at(Rs, u[:, 0], mid); np.add.at(Rs, u[:, 1], mid); V = (Fs / fc[:, None] + 2 * Rs / val[:, None] + (val[:, None] - 3) * X) / val[:, None]
    b = u[border]; bs = np.zeros_like(X); np.add.at(bs, b[:, 0], X[b[:, 1]]); np.add.at(bs, b[:, 1], X[b[:, 0]]); k = np.unique(b); V[k] = X[k] * .75 + bs[k] * .125
    Y = np.vstack([V, ep, fp]); E = inv.reshape(-1, 4) + n; c = np.arange(m) + n + len(u); Q = np.concatenate([np.stack([F[:, i], E[:, i], c, E[:, i - 1]], 1) for i in range(4)]); return Y[:, :3], Q, Y[:, 3:]
class Source:
    def __init__(s): z = np.load(f'{WORK}/hand.npz'); s.v, s.f, s.w, s.names = z['v'], z['f'], z['w'], [n[:-2] for n in z['names']]; s.J = {n: tuple(j) for n, j in zip(z['jn'], z['j'])}
def skin(levels=2):
    """Base hand, two subdivisions, thickened to a glove. Returns rest and bind positions, triangles, weights."""
    H = Source(); rig = Rig(H); v = H.v * SCALE; keep = H.f[v[H.f][:, :, 1].min(1) > CUFF - 22]; used, F = np.unique(keep, return_inverse=True); P, F, A = v[used], F.reshape(-1, 4), H.w[used]
    for _ in range(levels): P, F, A = subdivide(P, F, A)
    W = np.zeros((len(P), len(rig.names))); 
    for k, n in enumerate(H.names): W[:, rig.names.index(f"{n.split('_')[0]}_{int(n[-1])}")] = np.clip(A[:, k], 0, 1)
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); E = edges(T); fs = W.sum(1); wr = ss(-22, 20, P[:, 1]); W[:, rig.names.index('hand')] = np.clip(1 - fs, 0, 1) * wr; W[:, rig.names.index('twist')] = np.clip(1 - fs, 0, 1) * (1 - wr); W = smooth(W, E, 3); W /= W.sum(1, keepdims=True)
    N = vnormals(P, T); Fg, t, th, r, d = finger(rig, P); onf = ss(12, 24, t); P = smooth(P, E, 5, .5, .25 + .75 * onf); N = vnormals(P, T); tip = ss(18, 5, np.array([lengths(rig, f)[2] for f in FINGERS])[Fg] - t); P = smooth(P, E, 40, .5, tip * onf); N = vnormals(P, T); P = P + N * (1.0 + .55 * onf + 1.5 * tip)[:, None]      # nails and skin creases vanish under the material
    return rig, P, T, E, W, H
class Lookup:
    """Closest point on a mesh and any per-vertex data there."""
    def __init__(s, P, T): s.P, s.T = P, T; s.t = cKDTree(P[T].mean(1))
    def near(s, Q, k=10):
        d, c = s.t.query(Q, k=k); T = s.T[c]; a, b, e = (s.P[T[..., j]] for j in range(3)); v0, v1, v2 = b - a, e - a, Q[:, None] - a; d00, d01, d11, d20, d21 = dot(v0, v0), dot(v0, v1), dot(v1, v1), dot(v2, v0), dot(v2, v1); D = d00 * d11 - d01 * d01 + 1e-12; v = np.clip((d11 * d20 - d01 * d21) / D, 0, 1); w = np.clip((d00 * d21 - d01 * d20) / D, 0, 1); q = np.maximum(v + w, 1); v, w = v / q, w / q
        p = a + v0 * v[..., None] + v1 * w[..., None]; j = np.linalg.norm(p - Q[:, None], axis=-1).argmin(1); r = np.arange(len(Q)); T, v, w = T[r, j], v[r, j], w[r, j]; return lambda A: A[T[:, 0]] * (1 - v - w)[:, None] + A[T[:, 1]] * v[:, None] + A[T[:, 2]] * w[:, None]
    def height(s, X):
        """z of the surface seen from above at points x, y"""
        from scipy.interpolate import LinearNDInterpolator
        n = np.cross(s.P[s.T[:, 1]] - s.P[s.T[:, 0]], s.P[s.T[:, 2]] - s.P[s.T[:, 0]]); k = np.unique(s.T[n[:, 2] > 0]); return LinearNDInterpolator(s.P[k, :2], s.P[k, 2])(X)
def grid(nu, nv, wrap=False):
    i = np.arange(nu * nv).reshape(nv, nu); a = i[:-1]; b = i[1:]; c = (lambda x: np.concatenate([x, x[:, :1]], 1)) if wrap else (lambda x: x); a, b = c(a), c(b); q = np.stack([a[:, :-1], a[:, 1:], b[:, 1:], b[:, :-1]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
