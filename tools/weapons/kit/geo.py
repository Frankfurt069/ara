"""Hard-surface shapes. Gun space in millimetres: x right, y forward (muzzle), z up; the export turns that into the game's -Z forward, +Y up.
Every function returns a Blender object with its transform applied. Faces that should be unrolled as one strip (barrels, rounded sides) carry the
attribute `hint`, see uv.py; it survives booleans and bevels."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
PI = math.pi
_hint = [0]

# ---------------------------------------------------------------- 2D outlines: lists of (u, v), counter-clockwise or clockwise, both work
def rnd(pts, r, n=5):
    """Round the corners of a closed outline. r: one radius or a list with one per corner."""
    out, k = [], len(pts)
    for i, p in enumerate(pts):
        ri = r[i] if isinstance(r, (list, tuple)) else r; p = Vector(p); a = Vector(pts[i - 1]) - p; b = Vector(pts[(i + 1) % k]) - p; la, lb = a.length, b.length
        if ri <= 0 or la < 1e-6 or lb < 1e-6: out.append(tuple(p)); continue
        out += _fillet(p, a / la, b / lb, la * 0.48, lb * 0.48, ri, n)
    return out
def _fillet(p, a, b, la, lb, r, n):
    ang = math.acos(max(-1, min(1, a.dot(b))))
    if ang > PI - 0.05 or ang < 0.02: return [tuple(p)]
    d = min(r / math.tan(ang / 2), la, lb); rr = d * math.tan(ang / 2); c = p + (a + b).normalized() * (rr / math.sin(ang / 2)); s = p + a * d - c; e = p + b * d - c
    a0 = math.atan2(s.y, s.x); da = (math.atan2(e.y, e.x) - a0 + PI) % (2 * PI) - PI; n = max(1, min(n, math.ceil(abs(da) / (PI / 2) * n)))
    return [(c.x + rr * math.cos(a0 + da * j / n), c.y + rr * math.sin(a0 + da * j / n)) for j in range(n + 1)]
def rndopen(pts, r, n=3):
    """The same for an open line (lathe profiles). r may be a list."""
    out = [tuple(pts[0])]
    for i in range(1, len(pts) - 1):
        ri = r[i] if isinstance(r, (list, tuple)) else r; p = Vector(pts[i]); a = Vector(pts[i - 1]) - p; b = Vector(pts[i + 1]) - p; la, lb = a.length, b.length
        if ri <= 0 or la < 1e-6 or lb < 1e-6: out.append(tuple(p)); continue
        out += _fillet(p, a / la, b / lb, la * 0.48, lb * 0.48, ri, n)
    return out + [tuple(pts[-1])]
def rect(cx, cy, w, h, r=0, n=5): return rnd([(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)], r, n)
def slant(cx, cy, w, h, lean, r=2, n=5): return rnd([(cx - w / 2 - lean / 2, cy - h / 2), (cx + w / 2 - lean / 2, cy - h / 2), (cx + w / 2 + lean / 2, cy + h / 2), (cx - w / 2 + lean / 2, cy + h / 2)], r, n)
def circle(cx, cy, r, n=48, a0=0): return [(cx + r * math.cos(2 * PI * i / n + a0), cy + r * math.sin(2 * PI * i / n + a0)) for i in range(n)]
def superellipse(cx, cy, w, h, p=2.6, n=48):
    f = lambda c: math.copysign(abs(c) ** (2 / p), c); return [(cx + w / 2 * f(math.cos(2 * PI * i / n)), cy + h / 2 * f(math.sin(2 * PI * i / n))) for i in range(n)]
def mirror(half): return list(half) + [(-x, z) for x, z in reversed(half) if abs(x) > 1e-6]
def arc(cx, cy, r, a0, a1, n=12): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def band(path, th):
    """Closed outline of a strip of thickness th along an open 2D path (th may be a list per point): guards, springs, clips."""
    L, R, P = [], [], [Vector(p) for p in path]
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i else None; b = (P[i + 1] - p).normalized() if i < len(P) - 1 else None; t = ((a or b) + (b or a)).normalized(); n = Vector((-t.y, t.x)); d = a or b
        k = (th[i] if isinstance(th, (list, tuple)) else th) / 2 / max(0.4, n.dot(Vector((-d.y, d.x)))); L.append(tuple(p + n * k)); R.append(tuple(p - n * k))
    return L + R[::-1]
def smooth2(pts, n=8, closed=False):
    """Catmull-Rom line through the points."""
    P = [np.array(p, float) for p in pts]; k = len(P); out = []
    if not k: return []
    g = (lambda i: P[i % k]) if closed else (lambda i: P[min(max(i, 0), k - 1)])
    for i in range(k if closed else k - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for j in range(n): t = j / n; out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + ([] if closed else [tuple(P[-1])])

# ---------------------------------------------------------------- objects
AX = {'x': lambda u, v, w: (w, u, v), 'y': lambda u, v, w: (u, w, v), 'z': lambda u, v, w: (u, v, w)}
def link(me): o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); return o
def obj(bm, name='p', fix=True):
    if fix: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return link(me)
def hints(bm): return bm.faces.layers.int.get('hint') or bm.faces.layers.int.new('hint')
def new_hint(): _hint[0] += 1; return _hint[0] * 4
def loft(rings, cap=True, closed=False, strip=True, breaks=()):
    """Skin over rings with equal numbers of 3D points. closed joins last to first. breaks: ring numbers where a new strip starts."""
    bm = bmesh.new(); lay = hints(bm); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(rings[0]); h = new_hint(); pairs = list(zip(V, V[1:])) + ([(V[-1], V[0])] if closed else [])
    for k, (a, b) in enumerate(pairs):
        if k in breaks: h = new_hint()
        for i in range(n): f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])); f[lay] = h + i * 4 // n if strip else 0
    if cap and not closed: bm.faces.new(V[0]); bm.faces.new(V[-1])
    return obj(bm)
def prism(pts, axis, a, b, strip=True):
    """Outline pushed along an axis from a to b. Outline coordinates: 'x' (y, z), 'y' (x, z), 'z' (x, y)."""
    f = AX[axis]; P = [p for i, p in enumerate(pts) if math.dist(p, pts[i - 1]) > 1e-4]; return loft([[f(u, v, a) for u, v in P], [f(u, v, b) for u, v in P]], strip=strip)
def lathe(prof, n=64, at=(0, 0, 0), axis='y', closed=False, wob=None, r=0, rn=3):
    """Turned part. prof: [(along, radius)], from a point on the axis or a face to the other end. closed: ring or tube profile (first point joins the last).
    r rounds the profile corners. wob(i, n, along) returns a radius offset: flutes, serrations."""
    f = AX[axis]; prof = (rnd(prof, r, rn) if closed else rndopen(prof, r, rn)) if r else list(prof); prof = [p for i, p in enumerate(prof) if i == 0 or math.dist(p, prof[i - 1]) > 1e-4]; cs = [(math.cos(2 * PI * i / n), math.sin(2 * PI * i / n)) for i in range(n)]; A = Vector(at)
    bm = bmesh.new(); lay = hints(bm); V = [[bm.verts.new(Vector(f((q + (wob(i, n, al) if wob else 0)) * c, (q + (wob(i, n, al) if wob else 0)) * s, al)) + A) for i, (c, s) in enumerate(cs)] if q > 1e-4 else [bm.verts.new(Vector(f(0, 0, al)) + A)] for al, q in prof]
    m = len(prof); h = 0; old = None
    for k in range(m if closed else m - 1):
        a, b = V[k], V[(k + 1) % m]; p, q = prof[k], prof[(k + 1) % m]; d = (q[0] - p[0], q[1] - p[1]); L = math.hypot(*d) or 1; flat = abs(d[1]) / L > 0.8
        if flat: hh = 0; old = None
        else:
            if old is None or old[0] * d[0] / L + old[1] * d[1] / L < 0.45: h = new_hint()
            hh = h; old = (d[0] / L, d[1] / L)
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1: continue
            g = bm.faces.new((a[0], b[j], b[i]) if len(a) == 1 else (a[i], a[j], b[0]) if len(b) == 1 else (a[i], a[j], b[j], b[i])); g[lay] = hh + i * 4 // n if hh else 0
    if not closed:
        if len(V[0]) > 1: bm.faces.new(V[0])
        if len(V[-1]) > 1: bm.faces.new(V[-1])
    return obj(bm)
def tube(y0, y1, ro, ri, n=64, at=(0, 0, 0), axis='y', c=0.4): return lathe([(y0, ri), (y0, ro), (y1, ro), (y1, ri)], n, at, axis, closed=True, r=c)
def cyl(a, b, r, axis='y', at=(0, 0, 0), n=48, c=0): return lathe([(a, 0), (a, r), (b, r), (b, 0)], n, at, axis, r=[0, c, c, 0] if c else 0)
def box(at, size, r=0): return prism([(at[0] + u, at[1] + v) for u, v in rect(0, 0, size[0], size[1], r)], 'z', at[2] - size[2] / 2, at[2] + size[2] / 2, strip=r > 0)
def sweep(section, path, closed=False, up=(0, 0, 1), scale=None, cap=True):
    """2D outline carried along a 3D path without twisting."""
    P = [Vector(p) for p in path]; k = len(P); rings = []; u = None
    for i, p in enumerate(P):
        t = ((P[(i + 1) % k] if closed or i < k - 1 else p) - (P[i - 1] if closed or i else p)).normalized()
        if u is None: u = Vector(up); u = (u - t * u.dot(t)); u = (Vector((1, 0, 0)) - t * t.x if u.length < 1e-3 else u).normalized()
        else: u = (u - t * u.dot(t)).normalized()
        s = t.cross(u); q = scale(i / max(1, k - 1)) if scale else 1; rings.append([p + s * (a * q) + u * (b * q) for a, b in section])
    return loft(rings, cap=cap and not closed, closed=closed)
def rod(path, r, n=16, closed=False): return sweep(circle(0, 0, r, n), path, closed)

# ---------------------------------------------------------------- changing objects
def rot(ax, deg): return Matrix.Rotation(math.radians(deg), 4, ax)
def move(o, by): o.data.transform(by if isinstance(by, Matrix) else Matrix.Translation(by)); return o
def turn(o, ax, deg, at=(0, 0, 0)): return move(o, Matrix.Translation(at) @ rot(ax, deg) @ Matrix.Translation(-Vector(at)))
def orient(o, at, axis): return move(o, Matrix.Translation(at) @ Vector((0, 0, 1)).rotation_difference(Vector(axis).normalized()).to_matrix().to_4x4())
def copy(o, by=None): c = link(o.data.copy()); return move(c, by) if by is not None else c
def flipx(o): c = copy(o, Matrix.Scale(-1, 4, (1, 0, 0))); c.data.flip_normals(); return c
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old); return o
def join(objs):
    bm = bmesh.new(); hints(bm); objs = list(objs)
    for o in objs: bm.from_mesh(o.data)
    for o in objs: bpy.data.objects.remove(o)
    return obj(bm, fix=False)
def clean(o, dist=0.01, ang=0.6):
    """Drop slivers left by a boolean so that the bevel is not clamped by them."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist); bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(ang), verts=bm.verts, edges=bm.edges, delimit={'NORMAL'}); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=dist); bm.to_mesh(o.data); bm.free(); return o
def solid(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bad = sum(1 for e in bm.edges if len(e.link_faces) != 2); v = bm.calc_volume(signed=True); bm.free(); return bad, v
def cut(o, *cutters, op='DIFFERENCE'):
    """Boolean, one cutter object at a time; a cutter may hold many separate solids (join them: much faster). Removes the cutters."""
    for c in cutters:
        n0 = len(o.data.polygons); _, v0 = solid(o); done = False
        for solver in ('MANIFOLD', 'EXACT'):
            t = copy(o); m = t.modifiers.new('c', 'BOOLEAN'); m.operation = op; m.solver = solver; m.object = c; apply(t); bad, v = solid(t); ok = len(t.data.polygons) > 3 and bad == 0 and (v < v0 - 1e-4 if op == 'DIFFERENCE' else v > v0 + 1e-4 if op == 'UNION' else v > 1e-4)
            if ok: old = o.data; o.data = t.data.copy(); bpy.data.meshes.remove(old); done = True
            bpy.data.objects.remove(t)
            if done: break
        if not done: import traceback; print(f'WARNING cut: no clean result ({n0} faces, {bad} open edges, volume {v0:.0f} -> {v:.0f}); piece left as it was. Overlap the cutter more, avoid faces in one plane.\n  ' + traceback.format_stack(limit=3)[0].strip().split('\n')[0], flush=True)
        bpy.data.objects.remove(c)
    return clean(o)
def union(o, *others): return cut(o, *others, op='UNION')
def bevel(o, w=0.6, seg=2, ang=35, only=None, warn=True):
    """Bevel all edges sharper than ang degrees, or those for which only(edge) is true. One tiny edge normally holds the width of all others back, so a free bevel is
    tried when that happens and kept if it does not fold over itself. Prints a warning when the width was not reached."""
    a = math.radians(ang)
    def attempt(width, clamp):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); pick = lambda: [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > a and (only is None or only(e))]
        near = {v for e in pick() if e.calc_length() < min(0.15, width * 0.3) for v in e.verts}
        if near: bmesh.ops.remove_doubles(bm, verts=list(near), dist=min(0.15, width * 0.3)); bm.normal_update()
        E = pick(); L = sum(e.calc_length() for e in E)
        if not E: return bm, 9, 0
        r = bmesh.ops.bevel(bm, geom=E + list({v for e in E for v in e.verts}), offset=width, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=clamp, miter_outer='ARC', material=-1, loop_slide=True); bm.normal_update(); got = sum(f.calc_area() for f in r['faces']) / L / 1.45
        for _ in range(0 if clamp else 4):                                                   # pull folded slivers together
            bad = _folded(bm)
            if not bad: break
            for f in bad:
                if f.is_valid and f.calc_area() < width * width * 2: bmesh.ops.pointmerge(bm, verts=list(f.verts), merge_co=f.calc_center_median())
            bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.004); bm.normal_update()
        return bm, got, 0 if clamp else sum(f.calc_area() for f in _folded(bm))
    bm, got, _ = attempt(w, True)
    if got < w * 0.75:
        base = sum(f.calc_area() for f in _folded(bm))
        for k in (1, 0.75, 0.55, 0.4):
            if k * w < got * 1.2: break
            b2, g2, bad = attempt(w * k, False)
            if bad <= base + 0.02 and solid_bm(b2): bm.free(); bm, got = b2, g2; break
            b2.free()
    if warn and got < w * 0.4: print(f'WARNING bevel: asked for {w}, got about {got:.2f} ({len(bm.faces)} faces). Merge short edges, use a smaller bevel, or bevel before the last cut.', flush=True)
    bm.to_mesh(o.data); bm.free(); return o
def solid_bm(bm): return all(len(e.link_faces) == 2 for e in bm.edges)
def _folded(bm):
    """Faces that turned over: they look against most faces around them."""
    out = []
    for f in bm.faces:
        if f.calc_area() < 1e-6: continue
        n = f.normal; nb = [g for e in f.edges for g in e.link_faces if g is not f]
        if nb and sum(n.dot(g.normal) < -0.45 for g in nb) * 2 >= len(nb): out.append(f)
    return out
def subdiv(o, n=1, crease=None):
    """Catmull-Clark for hand-shaped parts. crease(edge) -> 0..1 keeps edges."""
    if crease:
        bm = bmesh.new(); bm.from_mesh(o.data); l = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
        for e in bm.edges: e[l] = crease(e)
        bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; return apply(o)
def bend(o, fn):
    """Move every vertex: fn(x, y, z) -> (x, y, z)."""
    for v in o.data.vertices: v.co = fn(*v.co)
    return o
def plate(pts, axis, a, b, bev=0.6, seg=2, holes=(), corner=0):
    """Outline with thickness, bevelled on both faces. holes: more outlines. corner: radius for the outline's corners."""
    o = prism(rnd(pts, corner) if corner else pts, axis, a, b)
    if holes: o = cut(o, join([prism(h, axis, min(a, b) - 1, max(a, b) + 1) for h in holes]))
    return bevel(o, bev, seg) if bev else o
