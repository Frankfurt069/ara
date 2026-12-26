"""Step 1: garment shells on the CC0 helper surface with clean tailor's seams, rest shapes with extra cloth, unwrapped panels. -> base.blend"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ulib import *
import bmesh
reset(); h = human(); L = h.lift
full = h.mesh('collider', ['helper-tights'])

def cut(bm, co, no, faces=None, dist=.007, clear=False, seam=None):
    """Cuts along a plane; vertices closer than dist are pulled onto it instead of leaving slivers."""
    no = Vector(no).normalized(); co = Vector(co); fs = list(faces) if faces else bm.faces[:]
    vs = {v for f in fs for v in f.verts}
    for v in vs:
        d = (v.co - co).dot(no)
        if abs(d) < dist: v.co -= no * d
    es = {e for f in fs for e in f.edges}
    r = bmesh.ops.bisect_plane(bm, geom=list(vs) + list(es) + fs, dist=1e-5, plane_co=co, plane_no=no, clear_outer=clear)
    if seam:
        for e in bm.edges:
            if all(abs((v.co - co).dot(no)) < 2e-5 for v in e.verts) and seam((e.verts[0].co + e.verts[1].co) / 2): e.seam = True

def open_crotch(bm, n=30):
    """Evens out the thin strips the helper has between the legs; the centre line stays on x = 0."""
    vs = [v for v in bm.verts if abs(v.co.x) < .05 and .87 < v.co.z < .985]; mid = {v for v in vs if abs(v.co.x) < 3e-5}
    for _ in range(n):
        new = [(v, v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), .5)) for v in vs]
        for v, c in new: v.co = c; v.co.x = 0 if v in mid else v.co.x

def W(ob, *bones):
    w = h.weights(); ids = np.zeros(len(ob.data.vertices), int); ob.data.attributes['mh'].data.foreach_get('value', ids); return w[np.clip(ids, 0, len(w) - 1)][:, [h.bones.index(b) for b in bones]].sum(1)

SH, EL, WR = (joint(h, 'l-shoulder'), joint(h, 'l-elbow'), joint(h, 'l-hand')); HIP, KN, AN = joint(h, 'l-upper-leg'), joint(h, 'l-knee'), joint(h, 'l-ankle')
mir = lambda p: np.array([-p[0], p[1], p[2]])
YS = -.006                                                                                # side seams run in this plane, front and back panels
BOTTOM, WAIST, HEM = .178 + L, 1.05, .985

def finish(bm, name):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); return new_object(name, me)

def unwrap(ob, rest):
    """Unwraps the rest shape along the seams, turns every panel with its grain and scales it to metres."""
    X0 = coords(ob).copy(); set_coords(ob, rest); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if not ob.data.uv_layers: ob.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=.01, iterations=60); bpy.ops.object.mode_set(mode='OBJECT')
    bm = bmesh.new(); bm.from_mesh(ob.data); uv = bm.loops.layers.uv.active; isl = bm.faces.layers.int.new('panel'); seen = set(); n = 0; info = []
    axis = ob.data.attributes['along'].data; along = np.array([a.value for a in axis])
    for f0 in bm.faces:
        if f0 in seen: continue
        stack, fs = [f0], []; seen.add(f0)
        while stack:
            f = stack.pop(); fs.append(f)
            for e in f.edges:
                if e.seam: continue
                for g in e.link_faces:
                    if g not in seen: seen.add(g); stack.append(g)
        ls = [l for f in fs for l in f.loops]; U = np.array([l[uv].uv[:] for l in ls]); t = np.array([along[l.vert.index] for l in ls]); A = np.c_[U - U.mean(0), np.ones(len(U))]
        g = np.linalg.lstsq(A, t, rcond=None)[0][:2]; a = math.atan2(g[1], g[0]) + math.pi / 2; c, s = math.cos(a), math.sin(a); V = (U - U.mean(0)) @ np.array([[c, -s], [s, c]])    # along grows downwards = -v
        a3 = sum(f.calc_area() for f in fs); a2 = 0; k = 0
        for f in fs:
            p = V[k:k + len(f.loops)]; k += len(f.loops); a2 += .5 * (p[:, 0] @ np.roll(p[:, 1], -1) - p[:, 1] @ np.roll(p[:, 0], -1))
        if a2 < 0: print('mirrored panel', n)
        V *= math.sqrt(a3 / abs(a2)); V += [n * 1.2 + .5, 0]
        for l, p in zip(ls, V): l[uv].uv = p
        for f in fs: f[isl] = n
        cen = sum((f.calc_center_median() for f in fs), Vector()) / len(fs); info.append((n, len(fs), [round(x, 2) for x in cen], round(a3, 3), [round(float(x), 2) for x in np.ptp(V, 0)])); n += 1
    bm.to_mesh(ob.data); bm.free(); set_coords(ob, X0); [log(ob.name, i) for i in info]

def store(ob, rest, pin, along):
    for name, val in (('pin', pin), ('along', along)):
        a = ob.data.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(val, float))
    a = ob.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(rest, float).ravel()); unwrap(ob, rest)

def fill_seat(ob):
    """Cloth spans the seat instead of following it."""
    P = coords(ob); m = ss(.10, .05, np.abs(P[:, 0])) * ss(.80, .88, P[:, 2]) * ss(1.16, 1.06, P[:, 2]) * (P[:, 1] < -.02); m[boundary(ob).ravel()] = 0
    Q = laplace(P, edges(ob), 60, .5, m); Q[:, 0] = P[:, 0]; set_coords(ob, np.where((Q[:, 1] < P[:, 1])[:, None], Q, P))

def smooth_normals(ob, n=6): N = laplace(vnormals(ob), edges(ob), n); return N / np.linalg.norm(N, axis=1, keepdims=True)

# ---------------------------------------------------------------- trousers
def trousers():
    src = h.mesh('src', ['helper-tights']); bm = bmesh.new(); bm.from_mesh(src.data)
    cut(bm, (0, 0, WAIST), (0, 0, 1), clear=True); cut(bm, (0, 0, BOTTOM), (0, 0, -1), clear=True)
    open_crotch(bm); cut(bm, (0, 0, 0), (1, 0, 0), dist=2e-4, seam=lambda m: True)
    lean = Vector((0, 1, -.028)); cut(bm, (0, YS, .95), lean, dist=.006, seam=lambda m: True)      # outseam and inseam
    [bmesh.ops.delete(bm, geom=list({f for f in bm.faces if f.calc_center_median().z < BOTTOM}), context='FACES')]
    ob = finish(bm, 'trousers'); fill_seat(ob); P = coords(ob); N = smooth_normals(ob); z = P[:, 2]; side = np.sign(P[:, 0])
    seat = ss(.80, .98, z); girth = .011 + .012 * (1 - ss(.70, .92, z)) + .012 * (1 - ss(.30, .52, z)); girth *= .35 + .65 * (1 - ss(.99, 1.04, z)); girth = girth * (.5 + .5 * ss(BOTTOM, BOTTOM + .07, z))
    crotch = np.exp(-(P[:, 0] / .05) ** 2) * np.exp(-((z - .925) / .05) ** 2)
    X = P + N * girth[:, None]; X[:, 2] -= .022 * crotch
    inner = np.abs(P[:, 0]) > .012; X[:, 0] = np.where(inner & (z < .90), side * np.maximum(np.abs(X[:, 0]), .004), X[:, 0])
    # extra length: stacks above the boot, behind the knee, a little at the thigh
    zz = np.linspace(BOTTOM, 1.05, 400); lam = .04 + .19 * np.exp(-((zz - .31) / .10) ** 2) + .16 * np.exp(-((zz - .56) / .07) ** 2) + .05 * np.exp(-((zz - .84) / .06) ** 2); lam *= 1 - ss(.92, 1.0, zz)
    S = np.cumsum(lam[::-1])[::-1] * (zz[1] - zz[0]); R = P + N * (girth * 1.18)[:, None]; R[:, 2] -= .022 * crotch + np.interp(z, zz, S)
    pin = np.maximum(ss(.99, 1.03, z), 1 - ss(BOTTOM + .001, BOTTOM + .016, z)); set_coords(ob, X); store(ob, R, pin, 1.2 - z); bpy.data.objects.remove(src); return ob

# ---------------------------------------------------------------- jacket
def jacket():
    src = h.mesh('src', ['helper-tights']); armw = W(src, 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'); bm = bmesh.new(); bm.from_mesh(src.data)
    cut(bm, (0, 0, HEM), (0, 0, 1), clear=False); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < HEM], context='FACES')
    # skirt below the hips: rings that hang from the widest girth
    ring = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z - HEM) < 2e-3 for v in e.verts)]; log('hem ring', len(ring))
    for k in range(4):
        r = bmesh.ops.extrude_edge_only(bm, edges=ring); vs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]; ring = [g for g in r['geom'] if isinstance(g, bmesh.types.BMEdge)]
        for v in vs: d = Vector((v.co.x, v.co.y * 1.1, 0)).normalized(); v.co += d * (.0045 - .001 * k); v.co.z -= .0235
    dirs = {}; low = lambda c: abs(c.x) < .2 and c.z < 1.355                                  # flank, not sleeve
    for s in (-1, 1):
        A, B, C = (SH, EL, WR) if s < 0 else (mir(SH), mir(EL), mir(WR)); u = Vector(B - A).normalized(); hole = Vector(A) + Vector((s * .004, 0, .01)); hn = Vector((s * .93, 0, -.36))
        hu = hn.normalized(); arm = lambda c: c.x * s > .13 and c.z > 1.05 and not low(c); beyond = lambda c: (c - hole).dot(hu) > -1e-4
        pn = Vector(B - A).cross(Vector(C - B)).normalized()                             # plane through shoulder, elbow, wrist: two-piece sleeve
        cut(bm, hole, hn, [f for f in bm.faces if arm(f.calc_center_median())], seam=arm)
        cut(bm, A, pn, [f for f in bm.faces if arm(f.calc_center_median()) and beyond(f.calc_center_median())], dist=.005, seam=lambda m: arm(m) and beyond(m)); dirs[s] = (hole, hn)
    body = lambda c: low(c) or all((c - hole).dot(hn.normalized()) < 1e-3 for hole, hn in dirs.values())
    cut(bm, (0, YS, 1.2), (0, 1, 0), [f for f in bm.faces if body(f.calc_center_median())], dist=.005, seam=body)
    cut(bm, (0, 0, 0), (1, 0, 0), dist=2e-4, seam=lambda m: m.y > YS)
    # collar seam: follows the neck, a little lower in front
    cn = Vector((0, .28, 1)); cp = Vector((0, .015, 1.578)); fs = [f for f in bm.faces if abs(f.calc_center_median().x) < .11 and f.calc_center_median().z > 1.53]; cut(bm, cp, cn, fs, dist=.004, seam=lambda m: abs(m.x) < .11)
    ob = finish(bm, 'jacket'); fill_seat(ob); P = coords(ob); N = smooth_normals(ob); s = np.sign(P[:, 0]); Q = P * np.array([-1, 1, 1]) ** (s[:, None] > 0)
    t, q, d = limb_frame(Q, SH, EL, WR); lu = np.linalg.norm(EL - SH); la = lu + np.linalg.norm(WR - EL); hole, hn = dirs[-1]; hnn = np.array(hn.normalized()); on = ss(-.02, .06, (Q - np.array(hole)) @ hnn)
    d[:, 0] *= np.where(s > 0, -1, 1)
    z = P[:, 2]; neck = ss(1.545, 1.60, z) * (1 - on); end = la - .004
    girth = .010 + .003 * on + .006 * on * ss(.05, .16, t) + .004 * np.exp(-((t - lu) / .07) ** 2) * on - .006 * neck; girth = girth * (1 - .45 * on * ss(la - .075, la - .03, t)) + .006 * (1 - ss(.93, 1.06, z))
    X = P + N * girth[:, None]; tt = np.linspace(0, la + .05, 400); lam = .04 + .20 * np.exp(-((tt - lu - .005) / .06) ** 2) + .17 * np.exp(-((tt - (la - .115)) / .055) ** 2) + .06 * np.exp(-((tt - .10) / .05) ** 2); S = np.cumsum(lam) * (tt[1] - tt[0])
    R = P + N * (girth * 1.2 + .002)[:, None] + d * (np.interp(t, tt, S) * on)[:, None]; k = (1 - on) * (1 - neck); R[:, 2] = np.where(True, R[:, 2] - .05 * np.clip(1.50 - z, 0, 1) * k, 0)
    # cuff, collar and hem hold still, the placket is stiff
    pin = np.maximum.reduce([on * ss(la - .034, la - .018, t), ss(1.575, 1.60, z) * (1 - on), .15 * np.exp(-((P[:, 0]) / .02) ** 2) * (P[:, 1] > 0) * (1 - on)])
    along = np.where(on > .5, t, 1.7 - z); set_coords(ob, X); store(ob, R, pin, along); bpy.data.objects.remove(src); return ob

t = trousers(); j = jacket()
for o in (t, j): log(o.name, len(o.data.vertices), 'verts', len(o.data.polygons), 'faces')
bpy.ops.wm.save_as_mainfile(filepath=WORK + '/base.blend')
e_len = lambda c, e: float(np.linalg.norm(c[e.vertices[0]] - c[e.vertices[1]]))
if '--look' in sys.argv:
    full.hide_render = True
    for o in (t, j):
        for e in o.data.edges: e.use_edge_sharp = False
        m = o.modifiers.new('w', 'WIREFRAME'); m.thickness = .002; m.use_replace = False; o.data.materials.append(material('c' + o.name, (.4, .42, .4)))
    # show the seams as thick black tubes
    for o in (t, j):
        c = coords(o)
        for e in o.data.edges:
            if e.use_seam: bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=.003, depth=e_len(c, e), location=tuple(c[list(e.vertices)].mean(0)), rotation=Vector(c[e.vertices[1]] - c[e.vertices[0]]).to_track_quat('Z', 'Y').to_euler()); bpy.context.object.data.materials.append(material('black', (.02, .02, .02)))
    preview(WORK + '/base.png', target=(0, 0, .95), dist=4.4, size=(800, 1000), samples=8); preview(WORK + '/base_b.png', target=(0, 0, .95), dist=4.4, yaw=205, size=(800, 1000), samples=8)
