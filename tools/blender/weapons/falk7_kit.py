"""Small hard-surface kit used by falk7.py. Gun space in millimetres: x right, y forward (muzzle), z up. Blender's glTF export turns that into the game's
-Z forward, +Y up. Every piece becomes its own mesh object with a face attribute `info` (material id, piece number, wear), collected in GROUPS."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
GROUPS, DENS = {}, {}
COUNT = [0]
# material ids, shared with falk7_paint.py
GRAPHITE, STEEL, SAND, SANDPOLY, POLY, RUBBER, BARE, BRASS, COPPER, OPTIC, DARK, ACCENT = range(12)

def rnd(pts, r, n=4):
    """Round the corners of a 2D polygon. r: number or list per corner."""
    out, k = [], len(pts)
    for i, p in enumerate(pts):
        ri = r[i] if isinstance(r, (list, tuple)) else r; p = Vector(p); a = Vector(pts[i - 1]) - p; b = Vector(pts[(i + 1) % k]) - p; la, lb = a.length, b.length
        if ri <= 0 or la < 1e-6 or lb < 1e-6: out.append(tuple(p)); continue
        a /= la; b /= lb; cosv = max(-1, min(1, a.dot(b))); ang = math.acos(cosv)
        if ang > math.pi - 0.05: out.append(tuple(p)); continue
        d = min(ri / math.tan(ang / 2), la * 0.48, lb * 0.48); rr = d * math.tan(ang / 2); c = p + (a + b).normalized() * (rr / math.sin(ang / 2)); s = p + a * d - c; e = p + b * d - c
        a0 = math.atan2(s.y, s.x); da = math.atan2(e.y, e.x) - a0
        while da > math.pi: da -= 2 * math.pi
        while da < -math.pi: da += 2 * math.pi
        for j in range(n + 1): t = a0 + da * j / n; out.append((c.x + rr * math.cos(t), c.y + rr * math.sin(t)))
    return out
def rect(cx, cy, w, h, r=0, n=4): return rnd([(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)], r, n)
def slant(cx, cy, w, h, lean, r=2.5, n=4): return rnd([(cx - w / 2 - lean / 2, cy - h / 2), (cx + w / 2 - lean / 2, cy - h / 2), (cx + w / 2 + lean / 2, cy + h / 2), (cx - w / 2 + lean / 2, cy + h / 2)], r, n)
def mirror(half): return list(half) + [(-x, z) for x, z in reversed(half)]
def circle(cx, cy, r, n=32): return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def strip(path, th):
    """Closed outline of a band of thickness th along a 2D path."""
    L, R, P = [], [], [Vector(p) for p in path]
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i else None; b = (P[i + 1] - p).normalized() if i < len(P) - 1 else None; t = ((a or b) + (b or a)).normalized(); n = Vector((-t.y, t.x)); k = th / 2 / max(0.4, n.dot(Vector((-(a or b).y, (a or b).x))))
        L.append(tuple(p + n * k)); R.append(tuple(p - n * k))
    return L + R[::-1]

AX = {'x': lambda u, v, w: (w, u, v), 'y': lambda u, v, w: (u, w, v), 'z': lambda u, v, w: (u, v, w)}
def obj(bm, name='p'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def prism(pts, axis, a, b):
    bm = bmesh.new(); f = AX[axis]; A = [bm.verts.new(f(u, v, a)) for u, v in pts]; B = [bm.verts.new(f(u, v, b)) for u, v in pts]; n = len(pts)
    bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    return obj(bm)
def loft(rings, cap=True):
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(rings[0])
    for a, b in zip(V, V[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap: bm.faces.new(V[0]); bm.faces.new(V[-1])
    return obj(bm)
def lathe(prof, n=48, at=(0, 0, 0), axis='y', closed=False, wob=None):
    """prof: [(along, radius)]. closed joins the last ring to the first (tubes)."""
    f = AX[axis]; rings = []
    for al, r in prof: rings.append([Vector(f(*((r + (wob(i, al) if wob else 0)) * c for c in (math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n))), al)) + Vector(at) for i in range(n)])
    if closed: rings.append(rings[0]); o = loft(rings, False); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
    return loft(rings)
def box(c, s, rot=None):
    o = prism(rect(0, 0, s[0], s[1]), 'z', -s[2] / 2, s[2] / 2); o.data.transform(Matrix.Translation(c) @ (rot.to_4x4() if rot else Matrix())); return o
def rot(ax, deg): return Matrix.Rotation(math.radians(deg), 3, ax)
def move(o, m): o.data.transform(m); return o
def turn(o, ax, deg, at=(0, 0, 0)): return move(o, Matrix.Translation(at) @ Matrix.Rotation(math.radians(deg), 4, ax) @ Matrix.Translation(-Vector(at)))
def flipx(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); c.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); c.data.flip_normals(); return c
def dup(o, off): c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); c.data.transform(Matrix.Translation(off)); return c
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old); return o
def bevel(o, w=0.8, seg=2, ang=30):
    m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(ang); m.use_clamp_overlap = True; m.miter_outer = 'MITER_ARC'; return apply(o)
def merge(objs):
    bm = bmesh.new()
    for o in objs: bm.from_mesh(o.data)
    for o in objs: bpy.data.objects.remove(o)
    return obj_keep(bm)
def obj_keep(bm): me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o
def cut(o, *cutters, op='DIFFERENCE'):
    """Boolean, one cutter at a time so overlapping cutters stay valid."""
    for c in cutters:
        m = o.modifiers.new('c', 'BOOLEAN'); m.operation = op; m.solver = 'EXACT'; m.object = c; before = len(o.data.polygons); apply(o); bpy.data.objects.remove(c)
        if len(o.data.polygons) < 4: raise RuntimeError(f'boolean ate a piece ({before} faces)')
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.004); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.004); bm.to_mesh(o.data); bm.free(); return o
def add(group, o, mat, dens=1.0, wear=0.5, smooth=38):
    """Finish a piece: shading, attributes, group."""
    COUNT[0] += 1; me = o.data; bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = not (len(e.link_faces) != 2 or e.calc_face_angle(3.2) > math.radians(smooth))
    bm.to_mesh(me); bm.free(); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60; w.mode = 'FACE_AREA'; t = o.modifiers.new('t', 'TRIANGULATE'); t.keep_custom_normals = True; apply(o); me = o.data
    a = me.attributes.new('info', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', [mat / 16, (COUNT[0] * 0.6180339) % 1, wear, 1.0] * len(me.loops))
    d = me.attributes.new('dens', 'FLOAT', 'FACE'); d.data.foreach_set('value', [dens] * len(me.polygons)); o.name = f'{group}_{COUNT[0]}'; GROUPS.setdefault(group, []).append(o); return o
def both(group, o, mat, **k): c = flipx(o); add(group, o, mat, **k); add(group, c, mat, **k)

def orient(o, at, axis):
    """Pieces made along +z are turned so that +z points along `axis`."""
    return move(o, Matrix.Translation(at) @ Vector((0, 0, 1)).rotation_difference(Vector(axis).normalized()).to_matrix().to_4x4())
def screw(group, at, axis, r=3.0, h=1.6, kind='hex', mat=STEEL, n=24, dens=1.1):
    """Socket screw head without booleans: rim, chamfer, socket, floor."""
    def sock(i):
        a = 2 * math.pi * i / n; k = 0.56 * r
        if kind == 'hex': m = (a % (math.pi / 3)) - math.pi / 6; return k * math.cos(math.pi / 6) / math.cos(m) * 1.06
        if kind == 'torx': return k * (0.86 + 0.16 * math.cos(6 * a))
        return k
    P = lambda q, z: [(q(i) * math.cos(2 * math.pi * i / n), q(i) * math.sin(2 * math.pi * i / n), z) for i in range(n)]; c = lambda v: (lambda i: v)
    rings = [P(c(r), -0.4), P(c(r), h * 0.62), P(c(r * 0.95), h * 0.86), P(c(r * 0.86), h), P(lambda i: sock(i) * 1.1, h), P(sock, h - 0.25), P(sock, h - 0.62 * r - 0.3)]
    return add(group, orient(loft(rings), at, axis), mat, dens=dens, wear=0.9, smooth=50)
def pin(group, at, axis, r=2.6, h=0.7, mat=STEEL, n=28, dens=1.0, groove=True):
    prof = [(-0.4, r), (h * 0.6, r), (h, r * 0.88)] + ([(h, r * 0.62), (h - 0.35, r * 0.56), (h - 0.35, r * 0.4), (h, r * 0.34)] if groove else []) + [(h, r * 0.02)]
    return add(group, orient(lathe(prof, n, axis='z'), at, axis), mat, dens=dens, wear=0.9, smooth=45)
