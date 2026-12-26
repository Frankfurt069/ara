"""Headgear on top of the weapon kit (docs/WEAPON-KIT.md): same modelling, unwrapping, baking and painting, plus surfaces to lay parts on, simulated cloth with
dense normals, sewing, textiles (cloth.py) and a skinned GLB for the 53-bone rig.
Space: millimetres, x to the soldier's right, y forward, z up, origin at the head joint between the ears of body a."""
import sys, os, math, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); PROJECT = os.path.abspath(HERE + '/../../..'); sys.dont_write_bytecode = True
sys.path[:0] = [HERE, PROJECT + '/tools/weapons']
import numpy as np
from kit import *
from kit import paint, bake, uv, out, tex, model
from mathutils.bvhtree import BVHTree
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
WORK = os.environ.get('ARA_HEADGEAR_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/headgear')
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
unit = lambda a: np.asarray(a, float) / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def co(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def setco(o, a): o.data.vertices.foreach_set('co', np.asarray(a, 'f').ravel()); o.data.update(); return o
def nrm(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def tris(o): o.data.calc_loop_triangles(); return np.array([t.vertices[:] for t in o.data.loop_triangles])
def raw(V, F, hint=None, name='m'):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F]); o = geo.link(me)
    if hint is not None: me.attributes.new('hint', 'INT', 'FACE').data.foreach_set('value', np.asarray(hint, 'i4'))
    return o

class Skin:
    """A surface other parts lie on."""
    def __init__(s, V, F, name='skin'):
        s.V, s.F = np.asarray(V, float), np.asarray(F); T = s.V[s.F]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); s.N = np.zeros_like(s.V)
        for k in range(3): np.add.at(s.N, s.F[:, k], n)
        s.N = unit(s.N); s.t = BVHTree.FromPolygons(s.V.tolist(), s.F.tolist())
    def _n(s, p, f):
        i = s.F[f]; a, b, c = s.V[i]; v0, v1, v2 = b - a, c - a, np.array(p) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; q = max(d00 * d11 - d01 * d01, 1e-12); v = np.clip((d11 * d20 - d01 * d21) / q, 0, 1); w = np.clip((d00 * d21 - d01 * d20) / q, 0, 1); return unit(s.N[i[0]] * (1 - v - w) + s.N[i[1]] * v + s.N[i[2]] * w)
    def near(s, p): q, n, f, d = s.t.find_nearest(Vector(p)); return np.array(q), s._n(q, f)
    def ray(s, o, d):
        h = s.t.ray_cast(Vector(o), Vector(unit(d)))
        return (np.array(h[0]), s._n(h[0], h[2])) if h[0] else s.near(o)
    def azz(s, az, z, c=(0, 10)):
        """Point seen from outside at azimuth az (degrees, 0 = front, positive = his right) and height z."""
        a = math.radians(az); d = np.array([math.sin(a), math.cos(a), 0]); return s.ray(np.array([c[0], c[1], z]) + d * 400, -d)
    def lay(s, o, at, n=None, up=(0, 0, 1), du=9, dv=9, lift=0.0, stiff=0.0):
        """Flat part (x across, y up, z outwards) bent onto the surface at `at`. stiff 0..1 keeps it flatter."""
        p0, n0 = s.near(at) if n is None else s.ray(np.array(at) + unit(n) * 80, -unit(n)); n0 = unit(n) if n is not None else n0; V = unit(np.array(up) - n0 * (np.array(up) @ n0)); U = np.cross(V, n0); slice_(o, du, dv); P = co(o); Q = np.zeros_like(P); mem = {}
        for i, (u, v, w) in enumerate(P):
            k = (round(u, 3), round(v, 3))
            if k not in mem: mem[k] = s.ray(p0 + U * u + V * v + n0 * 70, -n0)
            h, m = mem[k]; m = unit(m * (1 - stiff) + n0 * stiff); h = h * (1 - stiff) + (p0 + U * u + V * v) * stiff; Q[i] = h + m * (w + lift)
        return setco(o, Q)
    def path(s, pts, n=24, closed=False, lift=0.0):
        """Smooth line through points near the surface, pressed onto it. Returns (points, normals)."""
        P = np.array([np.array(q) for q in smooth2([tuple(p) for p in pts], 12, closed)]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]) if closed else P, axis=0), axis=1))]; P = np.vstack([P, P[:1]]) if closed else P; t = np.linspace(0, L[-1], n + 1 if closed else n)[:n]; Q = np.stack([np.interp(t, L, P[:, k]) for k in range(3)], 1); H = [s.near(q) for q in Q]; N = np.array([h[1] for h in H]); return np.array([h[0] for h in H]) + N * lift, N
def slice_(o, du, dv):
    """Cut large faces so that a flat part can bend."""
    bm = bmesh.new(); bm.from_mesh(o.data); c = np.array([v.co[:] for v in bm.verts]); lo, hi = c.min(0), c.max(0)
    for ax, d in ((0, du), (1, dv)):
        if not d: continue
        k = int((hi[ax] - lo[ax]) // d)
        for i in range(1, k + 1):
            x = lo[ax] + (hi[ax] - lo[ax]) * i / (k + 1); q = [0, 0, 0]; q[ax] = x; n = [0, 0, 0]; n[ax] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=q, plane_no=n, dist=.01)
    bm.to_mesh(o.data); bm.free(); return o
def ribbon(P, N, section, closed=False, scale=None, cap=True):
    """Strip along a path with known normals. section: outline (a across, b outwards), or a function of the position 0..1."""
    P, N = np.asarray(P), unit(N); n = len(P); T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    if not closed: T[0], T[-1] = P[1] - P[0], P[-1] - P[-2]
    T = unit(T); S = unit(np.cross(T, N)); N2 = np.cross(S, T); f = section if callable(section) else (lambda t: section); R = []
    for i in range(n): t = i / max(1, n - 1); k = scale(t) if scale else 1; k = k if isinstance(k, (tuple, list)) else (k, k); R.append([tuple(P[i] + S[i] * a * k[0] + N2[i] * b * k[1]) for a, b in f(t)])
    return loft(R, cap=cap and not closed, closed=closed)
def strap(w, t=1.7, r=.6): return [(-w / 2, -.4), (-w / 2, t - r), (-w / 2 + r, t), (0, t + .12), (w / 2 - r, t), (w / 2, t - r), (w / 2, -.4)]
def bolt(sk, at, r=4.2, h=2.2, n=16, lift=0.0, axis=None):
    """Low screw head; its drive is engraved by HG.screws()."""
    p, m = sk.near(at); m = unit(axis) if axis is not None else m; return orient(lathe([(-1.5, r), (h * .55, r), (h * .9, r * .86), (h, r * .62), (h, 0)], n, axis='z'), p + m * lift, m), p + m * (h + lift), m
def grid(P, closed=True, flip=False, hint=None):
    """Quads over a (rows, columns, 3) array."""
    r, c, _ = P.shape; F, H = [], []
    for i in range(r - 1):
        for j in range(c if closed else c - 1):
            k = (j + 1) % c; q = (i * c + j, i * c + k, (i + 1) * c + k, (i + 1) * c + j); F.append(q[::-1] if flip else q); H.append(hint(i, j) if hint else 0)
    return P.reshape(-1, 3), F, H
def dome(P, pole, steps, flip=False, hint=None):
    """Closed dome from rows (rim first); steps[i] = column step of row i (powers of two), so that triangles stay even towards the crown."""
    r, c, _ = P.shape; V, F, H, ids = [], [], [], []
    for i in range(r):
        a = []
        for j in range(0, c, steps[i]): a.append(len(V)); V.append(P[i, j])
        ids.append(a)
    V.append(pole); z = len(V) - 1
    def put(f, i, j): F.append(f[::-1] if flip else f); H.append(hint(np.mean([V[q] for q in f], 0)) if hint else 0)
    for i in range(r - 1):
        a, b = ids[i], ids[i + 1]; m = len(a) // len(b)
        for j in range(len(b)):
            k = (j + 1) % len(b)
            if m == 1: put((a[j], a[k], b[k], b[j]), i, j)
            else: put((a[2 * j], a[2 * j + 1], b[j]), i, j); put((a[2 * j + 1], b[k], b[j]), i, j); put((a[2 * j + 1], a[(2 * j + 2) % len(a)], b[k]), i, j)
    a = ids[-1]
    for j in range(len(a)): put((a[j], a[(j + 1) % len(a)], z), r, j)
    return raw(V, F, H)

# ---------------------------------------------------------------- helmet shape
class Shell:
    """High-cut combat shell of our own: a rounded box seen from above, one continuous brow line, deep neck."""
    zc, H, p, y0, ax, fr, bk = 58, 121, 2.3, 6, 113, 131, 128
    RIM = [(0, 75), (22, 74), (42, 71), (60, 70), (78, 77), (94, 78), (107, 64), (121, 30), (134, 9), (155, 2), (180, 4)]
    def __init__(s, spine=0.0):
        s.spine = spine; a = np.array(s.RIM, float); s._rim = PchipInterpolator(np.r_[-a[::-1][1:, 0] * 0 - a[::-1][:-1, 0], a[:, 0]] if False else np.r_[-a[:0:-1, 0], a[:, 0]], np.r_[a[:0:-1, 1], a[:, 1]])
    def rim(s, az): return s._rim((np.asarray(az, float) + 180) % 360 - 180)
    def R(s, az):
        a = np.radians(az); x, y = np.abs(np.sin(a)) / s.ax, np.cos(a); y = np.abs(y) / np.where(y > 0, s.fr, s.bk); return (x ** 2.25 + y ** 2.25) ** (-1 / 2.25)
    def at(s, az, z, off=0.0):
        """Points at azimuth and height; off = distance along the normal (approximated in the profile plane)."""
        az, z = np.broadcast_arrays(np.asarray(az, float), np.asarray(z, float)); q = (z - s.zc) / s.H; up = np.clip(q, 0, 1); f = np.where(q > 0, np.maximum(1 - up ** s.p, 0) ** (1 / s.p), 1 - .30 * np.minimum(q, 0) ** 2 + .10 * ss(.25, .5, -q) * ss(120, 160, np.abs((az + 180) % 360 - 180)) * np.minimum(-q, .6)); r = s.R(az) * f; a = np.radians(az); return np.stack([np.sin(a) * r, s.y0 + np.cos(a) * r, z], -1)
    def rows(s, nu, nv, off=0.0, start=None):
        """(nv, nu, 3) points from the rim (or start(az)) to just below the crown, evenly spaced, and the crown point."""
        az = np.arange(nu) * 360 / nu - 180; out = np.zeros((nv, nu, 3)); th = np.linspace(0, np.pi / 2, 400)
        for j, a in enumerate(az):
            z0 = float(s.rim(a) if start is None else start(a)); zz = np.r_[np.linspace(z0, s.zc, 60)[:-1] if z0 < s.zc else [], s.zc + s.H * np.sin(th) ** (1.0)]; zz = zz[zz >= z0 - 1e-6]; zz = np.r_[z0, zz]; P = s.at(a, np.minimum(zz, s.zc + s.H - 1e-5)); P[-1] = (0, s.y0, s.zc + s.H); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, L[-1], nv + 1)[:nv]; out[:, j] = np.stack([np.interp(t, L, P[:, k]) for k in range(3)], 1)
        N = s.normals(out); out = out + N * (off + s.relief(out))[..., None]; return out, np.array([0, s.y0, s.zc + s.H + off + s.spine]), az
    def relief(s, P):
        if not s.spine: return np.zeros(P.shape[:-1])
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; w = 34 + 10 * ss(-60, 90, y); e = 1 - ss(w - 2.5, w + 2.5, x); back = (1 - ss(20, 26, z)) * ss(-40, -70, y); return s.spine * np.maximum(e, 0) * (1 - back) + s.spine * back
    def normals(s, P):
        d = np.roll(P, -1, 1) - np.roll(P, 1, 1); u = np.gradient(P, axis=0); n = np.cross(d, u); n = unit(n); return n * np.sign((n * (P - np.array([0, s.y0, 40]))).sum(-1, keepdims=True))

# ---------------------------------------------------------------- cloth
def drape(V, F, rest_scale, pin, hard=None, frames=24, seed=1, bend=.35, stiff=24, noise_mm=.9, press=0.0, grav=(0, 0, 0), dist=1.2, quality=5):
    """Real cloth simulation of a sheet lying over `hard` (V, F). rest_scale: factor of the rest size (1.03 = 3 % surplus), number or array (n, 3) of rest positions.
    pin 0..1 per vertex. Returns new positions (mm)."""
    from mathutils import noise as mn
    K = .01; o = raw(np.asarray(V) * K, F, name='cloth'); N = nrm(o); w = np.clip(pin, 0, 1)
    j = np.array([mn.noise(Vector(p) * .05 + Vector((seed * 7.1, 0, 0))) + .6 * mn.noise(Vector(p) * .13 + Vector((0, seed * 3.3, 0))) for p in V]); X = np.asarray(V) + N * (np.abs(j) * noise_mm * (1 - w))[:, None]; setco(o, X * K)
    o.shape_key_add(name='Basis'); k = o.shape_key_add(name='rest'); R = np.asarray(rest_scale) if np.ndim(rest_scale) == 2 else (np.asarray(V) - np.mean(V, 0)) * rest_scale + np.mean(V, 0); k.data.foreach_set('co', (R * K).astype('f').ravel()); k.value = 0
    g = o.vertex_groups.new(name='pin'); lv = np.round(w * 16) / 16
    for x in np.unique(lv):
        if x > .03: g.add(np.flatnonzero(lv == x).tolist(), float(x), 'REPLACE')
    if hard is not None: h = raw(np.asarray(hard[0]) * K, hard[1], name='hard'); h.modifiers.new('c', 'COLLISION'); h.collision.thickness_outer = dist * K * .5; h.collision.cloth_friction = 12
    m = o.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = quality; s.mass = .25; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * .4; s.bending_stiffness = bend; s.air_damping = 2; s.tension_damping = s.compression_damping = 8; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.rest_shape_key = k
    if press: s.use_pressure = True; s.uniform_pressure_force = press
    c = m.collision_settings; c.use_collision = hard is not None; c.distance_min = dist * K; c.collision_quality = 3; c.use_self_collision = False
    sc = bpy.context.scene; sc.gravity = grav; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start, sc.frame_end = 1, frames; t = time.time()
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', a); a = a.reshape(-1, 3) / K; sc.frame_set(1)
    bpy.data.objects.remove(o); hard is not None and bpy.data.objects.remove(h); print(f'cloth: {len(V)} points, moved {np.linalg.norm(a - V, axis=1).mean():.1f} mm (max {np.linalg.norm(a - V, axis=1).max():.1f}), {time.time() - t:.0f} s', flush=True); return a
def smoothmesh(V, F, n=1, k=.5, mask=None):
    E = np.unique(np.sort(np.concatenate([np.stack([np.asarray([f[i] for f in F if len(f) > i]), np.asarray([f[(i + 1) % len(f)] for f in F if len(f) > i])], 1) for i in range(4)]), 1), axis=0); V = np.array(V, float); d = np.bincount(E.ravel(), minlength=len(V))[:, None]
    for _ in range(n): S = np.zeros_like(V); np.add.at(S, E[:, 0], V[E[:, 1]]); np.add.at(S, E[:, 1], V[E[:, 0]]); q = (S / np.maximum(d, 1) - V) * k; V += q if mask is None else q * mask[:, None]
    return V
def dense(V, F, n=1):
    """Subdivided copy as (points, normals): partner for the normal map."""
    o = raw(V, F); o = subdiv(o, n); o.data.shade_smooth(); r = co(o).astype('f4'), nrm(o).astype('f4'); bpy.data.objects.remove(o); return r

# ---------------------------------------------------------------- heads
class Heads:
    def __init__(s):
        d = np.load(WORK + '/heads.npz'); s.d = d; s.tri = d['tri']; s.co = {k: d['co_' + k] for k in 'abc'}; s.origin = d['origin']; s.W = d['W']; s.bones = [str(b) for b in d['bones']]; s.a = Skin(s.co['a'], s.tri)
        n = s.a.N; e = np.maximum(((s.co['b'] - s.co['a']) * n).sum(1), ((s.co['c'] - s.co['a']) * n).sum(1)); s.env = s.co['a'] + n * np.clip(e, 0, 14)[:, None]; s.skin = Skin(s.env, s.tri)
        s.quads = [tuple(int(i) for i in q if i >= 0) for q in d['quads']]
    def radial(s, off=2.5, z0=-125, z1=165, blur=(1.6, 1.6), nu=180, nv=117, c=(0, 12)):
        """Smooth skin round all three heads, as seen from a vertical axis: a Skin without ears' folds, nostrils and lips."""
        az = np.arange(nu) * 360 / nu - 180; zz = np.linspace(z0, z1, nv); R = np.full((nv, nu), np.nan); tr = [Skin(s.co[k], s.tri).t for k in 'abc']
        for i, z in enumerate(zz):
            for j, a in enumerate(np.radians(az)):
                d = Vector((math.sin(a), math.cos(a), 0)); o = Vector((c[0], c[1], z)) + d * 160
                for t in tr:
                    h = t.ray_cast(o, -d)
                    if h[0]: r = 160 - h[3]; R[i, j] = r if not R[i, j] >= r else R[i, j]
        bad = ~(R > 20)
        for j in range(nu):
            ok = np.flatnonzero(~bad[:, j]); R[:, j] = np.interp(np.arange(nv), ok, R[ok, j])
        R = gaussian_filter(R, blur, mode=('nearest', 'wrap')) + off; s.R, s.az, s.zz, s.c = R, az, zz, c; a = np.radians(az); P = np.stack([c[0] + np.sin(a) * R, c[1] + np.cos(a) * R, np.repeat(zz[:, None], nu, 1)], -1); V, F, _ = grid(P, True, flip=True); F = np.array([[q[0], q[1], q[2]] for q in F] + [[q[0], q[2], q[3]] for q in F]); return Skin(V, F)
    def weights(s, P, bones=('head', 'neck_01', 'spine_03', 'clavicle_l', 'clavicle_r')):
        from scipy.spatial import cKDTree
        d, i = cKDTree(s.co['a']).query(P, k=6); w = 1 / (d + 1) ** 2; W = (s.W[i] * w[..., None]).sum(1); keep = np.array([b in bones for b in s.bones]); W = W * keep; bad = W.sum(1) < 1e-6; W[bad, s.bones.index('head')] = 1; return W / W.sum(1, keepdims=True)

# ---------------------------------------------------------------- model
class HG(Model):
    def __init__(s, id, size=4096, lod=(17000, 2600)):
        super().__init__('headgear_' + id, kind='test', size=size, density=4.5, work=f'{WORK}/{id}', out=f'{WORK}/{id}/out'); s.suffix = id; s.hi, s.skins, s.sews, s.lod = {}, {}, [], lod; s.node('body')
    def put(s, o, mat, skin='head', hi=None, **k):
        p = s.add('body', o, mat, **k); s.skins[p.i] = skin
        if hi is not None: s.hi[p.i] = hi
        return p
    def pair(s, o, mat, skin='head', hi=None, **k):
        c = flipx(o); h2 = None if hi is None else (hi[0] * [-1, 1, 1], hi[1] * [-1, 1, 1]); return s.put(o, mat, skin, hi, **k), s.put(c, mat, skin, h2, **k)
    def screws(s, sk, ats, r=4.0, h=1.8, mat='steel_dark', lift=0.0, kind='hex', **k):
        for a in ats:
            o, p, n = bolt(sk, a, r, h, lift=lift); q = s.put(o, mat, brush=None, dens=1.3, **k); d = r * .95; e = [(r + d * .56 * math.cos(math.radians(60 * i + 17)), r + d * .56 * math.sin(math.radians(60 * i + 17))) for i in range(7)]
            s.mark(marks._draw(2 * r, 2 * r, lambda dr, P, z: dr.polygon([P(*x) for x in e], fill=255), .12), p, n, (0, .3, 1), depth=.9, on=q, reach=1.2, color=(.004, .004, .004))
    def occluder(s, sk): s.put(raw(sk.V, sk.F), 'shade')
    def sew(s, on, P, kind='stitch', closed=False, color=None, side=0.0, w=None):
        """Seam along 3D points near the surface. kind: stitch, double (two rows), seam (folded edge), bar (dense tack). side: mm sideways."""
        P = np.asarray(P, float); s.sews.append(dict(on=[p.i for p in (on if isinstance(on, (list, tuple)) else [on])], path=(np.vstack([P, P[:1]]) if closed else P).tolist(), kind=kind, color=color, side=side, w=w)); return s
    def mesh(s, build):
        super().mesh(build); np.savez(f'{s.work}/hi.npz', **{f'{t}{i}': h[k] for i, h in s.hi.items() for k, t in ((0, 'V'), (1, 'N'))}); json.dump(dict(sews=s.sews, skins=s.skins), open(f'{s.work}/sew.json', 'w'))
    def run(s, build, argv=None):
        import cloth, look, skinned
        a = list(sys.argv[1:] if argv is None else argv); steps = [x for x in a if not x.startswith('--')]; opt = {x[2:].split('=')[0]: (x.split('=') + ['1'])[1] for x in a if x.startswith('--')}; os.makedirs(s.work, exist_ok=True)
        for st in steps:
            t = time.time()
            if st == 'mesh': s.mesh(build)
            elif st == 'uv': uv.run(s)
            elif st == 'bake': bake.run(s, opt); cloth.detail(s)
            elif st == 'paint': cloth.install(s); paint.run(s, 'werk', opt)
            elif st == 'glb': skinned.run(s, opt)
            elif st == 'publish': skinned.publish(s)
            elif st in ('clay', 'look'): look.run(s, st, opt)
            else: raise SystemExit('unknown step ' + st)
            print(f'== {s.suffix} {st}: {time.time() - t:.0f} s', flush=True)
