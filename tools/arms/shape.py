"""Step "mesh": glove, knuckle guard, wrist strap, watch, in the bind pose (a hand half closed, so that the grip needs little bending).
Right hand, hand space in millimetres (see hand.py). The left one is the mirror image with its own texture area."""
import sys; sys.path.insert(0, '/home/user/ara/tools/arms'); sys.path.insert(0, '/home/user/ara/tools/weapons')
from hand import *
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
def skin():
    """Base hand, two subdivisions, thickened to a glove. Returns rest and bind positions, triangles, weights."""
    reset(); H = Hand(); rig = Rig(H); v = H.v * SCALE; keep = [q for q in H.f if v[q][:, 1].min() > CUFF - 22]; used = sorted({i for q in keep for i in q}); m = {o: n for n, o in enumerate(used)}; o = tomesh('g', v[used], [[m[i] for i in q] for q in keep])
    col = lambda n: H.vw[used][:, H.names.index(n + '_r')]
    for f in FINGERS:
        for i in (1, 2, 3): o.data.attributes.new(f'{f}_{i}', 'FLOAT', 'POINT').data.foreach_set('value', col(f'{f}_0{i}').astype('f'))
    md = o.modifiers.new('s', 'SUBSURF'); md.levels = 2; dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); n = len(me.vertices); P = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3).astype(float); F = [tuple(p.vertices) for p in me.polygons]
    W = np.zeros((n, len(rig.names)))
    for f in FINGERS:
        for i in (1, 2, 3): a = np.empty(n, 'f'); me.attributes[f'{f}_{i}'].data.foreach_get('value', a); W[:, rig.names.index(f'{f}_{i}')] = a
    W = np.clip(W, 0, 1); T = tri(F); E = edges(T); fs = W.sum(1); wr = ss(-22, 20, P[:, 1]); W[:, rig.names.index('hand')] = np.clip(1 - fs, 0, 1) * wr; W[:, rig.names.index('twist')] = np.clip(1 - fs, 0, 1) * (1 - wr); W = smooth(W, E, 3); W /= W.sum(1, keepdims=True)
    N = vnormals(P, T); Fg, t, th, r, d = finger(rig, P); onf = ss(16, 30, t)
    P = smooth(P, E, 5, .5, .25 + .75 * onf); N = vnormals(P, T); P = P + N * (1.0 + .55 * onf)[:, None]                     # nails and skin creases vanish under the material
    return rig, P, T, E, W, H
def mesh_from(P, T):
    me = bpy.data.meshes.new('m'); me.from_pydata(np.asarray(P).tolist(), [], np.asarray(T).tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o
def decimate(P, T, target):
    o = mesh_from(P, T); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(T); m.use_collapse_triangulate = True; me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', Q); t = np.empty(len(me.polygons) * 3, 'i'); me.polygons.foreach_get('vertices', t); bpy.data.objects.remove(o); return Q.reshape(-1, 3).astype(float), t.reshape(-1, 3)
class Lookup:
    """Closest point on a mesh, any per-vertex data there."""
    def __init__(s, P, T): from mathutils.bvhtree import BVHTree; s.P, s.T = P, T; s.b = BVHTree.FromPolygons(P.tolist(), T.tolist())
    def near(s, Q):
        i = np.zeros(len(Q), int); B = np.zeros((len(Q), 3))
        for k, q in enumerate(Q.tolist()):
            p, n, f, d = s.b.find_nearest(q); i[k] = f; B[k] = p
        a, b, c = (s.P[s.T[i, j]] for j in range(3)); v0, v1, v2 = b - a, c - a, B - a; d00, d01, d11, d20, d21 = dot(v0, v0), dot(v0, v1), dot(v1, v1), dot(v2, v0), dot(v2, v1); D = d00 * d11 - d01 * d01; v = (d11 * d20 - d01 * d21) / D; w = (d00 * d21 - d01 * d20) / D; return lambda A: A[s.T[i, 0]] * (1 - v - w)[:, None] + A[s.T[i, 1]] * v[:, None] + A[s.T[i, 2]] * w[:, None]
    def ray(s, o, d):
        out = np.full(len(o), np.nan)
        for k in range(len(o)):
            h = s.b.ray_cast(o[k].tolist(), d[k].tolist())
            if h[0] is not None: out[k] = h[3]
        return out
def grid(nu, nv, wrap=False):
    i = np.arange(nu * nv).reshape(nv, nu); a = i[:-1]; b = i[1:]; c = (lambda x: np.concatenate([x, x[:, :1]], 1)) if wrap else (lambda x: x); a, b = c(a), c(b); q = np.stack([a[:, :-1], a[:, 1:], b[:, 1:], b[:, :-1]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
