"""Uniform and boots grown from the CC0 helper-tights surface, folds from a real cloth simulation."""
from mhlib import *
from mathutils import noise

def smoothstep(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)

def bone_weight(h, ob, *bones):
    w = h.weights(); ids = np.zeros(len(ob.data.vertices), int); ob.data.attributes['mh'].data.foreach_get('value', ids)
    return w[ids][:, [h.bones.index(b) for b in bones]].sum(1)

def offset(ob, dist):
    """Move vertices along smooth normals by dist (scalar or per-vertex array, metres)."""
    me = ob.data; n = len(me.vertices); co = np.zeros(n * 3); no = np.zeros(n * 3)
    me.vertices.foreach_get('co', co); me.vertices.foreach_get('normal', no)
    me.vertices.foreach_set('co', (co.reshape(-1, 3) + no.reshape(-1, 3) * np.reshape(dist, (-1, 1))).ravel()); me.update()

def subdivide(ob, levels):
    m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = levels; m.subdivision_type = 'CATMULL_CLARK'; apply_modifiers(ob)

def drape(ob, collider, pin, frames=36, grow=.09, quality=5, seed=1):
    """Cloth simulation. pin: per-vertex 0..1 (cuffs, waistband, collar). grow: extra fabric, more means deeper folds."""
    g = ob.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > .01: g.add([i], float(w), 'REPLACE')
    for v in ob.data.vertices: v.co += v.normal * noise.noise(v.co * 21 + Vector((seed, 0, 0))) * .004   # breaks the symmetry
    c = collider.modifiers.new('col', 'COLLISION'); collider.collision.thickness_outer = .004; collider.collision.cloth_friction = 12
    m = ob.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = quality; s.mass = .28; s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 8
    s.bending_stiffness = .35; s.air_damping = 2; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = -grow
    m.collision_settings.distance_min = .004; m.collision_settings.collision_quality = 2; m.collision_settings.use_self_collision = False
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear(); ob.data = me; ob.vertex_groups.clear(); collider.modifiers.remove(c); me.shade_smooth()

def push_out(ob, collider, gap):
    """Lift cloth that ended up under the skin. gap: function of the position, metres."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromObject(collider, bpy.context.evaluated_depsgraph_get())
    for v in ob.data.vertices:
        p, n, f, d = tree.find_nearest(v.co)
        s = (v.co - p).dot(n); want = gap(v.co)
        if s < want: v.co += n * (want - s)

def hug(ob, collider, limit):
    """Press cloth flat where a vest sits on it."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromObject(collider, bpy.context.evaluated_depsgraph_get())
    for v in ob.data.vertices:
        p, n, f, d = tree.find_nearest(v.co); m = limit(v.co)
        if d > m: v.co = p + (v.co - p) * (m / d)
    relax(ob, 1)

def relax(ob, n):
    m = ob.modifiers.new('r', 'SMOOTH'); m.factor = .5; m.iterations = n; apply_modifiers(ob)

def smooth_rim(ob, n=25):
    """Straightens a jagged cut along its own edge."""
    bm = bmesh.new(); bm.from_mesh(ob.data); rim = [(v, [e.other_vert(v) for e in v.link_edges if e.is_boundary]) for v in bm.verts if v.is_boundary]
    for _ in range(n):
        new = [(v, v.co.lerp(sum((x.co for x in nb), Vector()) / len(nb), .5)) for v, nb in rim if len(nb) == 2]
        for v, c in new: v.co = c
    bm.to_mesh(ob.data); bm.free()

def edge_loops(ob):
    """Boundary vertex indices."""
    bm = bmesh.new(); bm.from_mesh(ob.data); r = {v.index for v in bm.verts if v.is_boundary}; bm.free(); return r

def hem(ob, width=.0035):
    """Closes the open edge with real thickness."""
    m = ob.modifiers.new('thick', 'SOLIDIFY'); m.thickness = width; m.offset = -1; m.use_rim_only = True; m.use_rim = True; apply_modifiers(ob)

def uniform(h, collider, levels=1, tris=15000):
    """One mesh: jacket to the hip, trousers bloused over the boots."""
    ob = h.mesh('uniform', ['helper-tights']); co = lambda: np.array([v.co[:] for v in ob.data.vertices])
    arm, leg = bone_weight(h, ob, 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'), bone_weight(h, ob, 'thigh_l', 'thigh_r', 'calf_l', 'calf_r')
    offset(ob, .009 + .007 * arm + .007 * leg)
    # cut at the boot shaft; neck and wrist stay as the helper has them
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .175 + h.lift), plane_no=(0, 0, -1), clear_outer=True); bm.to_mesh(ob.data); bm.free()
    subdivide(ob, levels); rim = edge_loops(ob); c = co()
    ends = {i for i in rim}; pin = np.zeros(len(c))
    from mathutils.kdtree import KDTree
    kd = KDTree(len(ends)); [kd.insert(c[i], i) for i in ends]; kd.balance()
    d = np.array([kd.find(p)[2] for p in c]); pin = 1 - smoothstep(.004, .022, d)
    waist = .985 + h.lift; torso = np.abs(c[:, 0]) < .24
    pin = np.maximum(pin, np.where(torso, .55 * np.exp(-((c[:, 2] - waist) / .012) ** 2), 0))
    drape(ob, collider, pin); relax(ob, 1); subdivide(ob, 1)
    m = ob.modifiers.new('dec', 'DECIMATE'); ob.data.calc_loop_triangles(); m.ratio = min(1, tris / len(ob.data.loop_triangles)); apply_modifiers(ob)
    push_out(ob, collider, lambda p: .003 + .021 * float(1 - smoothstep(.24 + h.lift, .34 + h.lift, p.z)))
    hug(ob, collider, lambda p: .014 if abs(p.x) < .2 and 1.06 < p.z - h.lift < 1.44 else .10)
    hem(ob); ob.data.shade_smooth(); return ob

def outline(ob, z):
    """Closed loops where the plane z cuts the mesh, as ordered 2D points."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))['geom_cut']
    es = {e for e in cut if isinstance(e, bmesh.types.BMEdge)}; loops = []
    while es:
        e = es.pop(); path = [e.verts[0], e.verts[1]]
        while True:
            nx = next((x for x in path[-1].link_edges if x in es), None)
            if not nx: break
            es.remove(nx); path.append(nx.other_vert(path[-1]))
        loops.append([Vector(v.co.xy) for v in (path[:-1] if path[0] == path[-1] else path)])
    bm.free(); return [l for l in loops if len(l) > 12]

def resample(loop, n):
    p = np.array(loop + [loop[0]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, d[-1], n, endpoint=False)
    return np.stack([np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])], 1)

def boots(h, tris=5000):
    """Boot shaft and foot from the helper surface, separate rubber sole with welt, arch and heel."""
    ob = h.mesh('boots', ['helper-tights']); L = h.lift
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .235 + L), plane_no=(0, 0, 1), clear_outer=True); bm.to_mesh(ob.data); bm.free()
    offset(ob, .009); subdivide(ob, 2)
    for v in ob.data.vertices:
        z = v.co.z - L; v.co.z = max(v.co.z, L * .6)                                     # flat underside
        if z > .19: v.co += Vector((v.normal.x, v.normal.y, 0)) * .004                    # padded collar
        a = math.sin((z - .05) * 210) * smoothstep(.06, .08, z) * (1 - smoothstep(.17, .19, z)) * smoothstep(.35, .8, v.normal.y)
        v.co += v.normal * .0016 * float(a)                                             # lace rows on the front
    soles = []; top = L + .010
    for loop in outline(ob, top):
        p = resample(loop, 72); c = p.mean(0); d = np.roll(p, -1, 0) - np.roll(p, 1, 0); nrm = np.stack([d[:, 1], -d[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
        if ((p - c) * nrm).sum() < 0: nrm = -nrm
        y0, y1 = p[:, 1].min(), p[:, 1].max(); t = (p[:, 1] - y0) / (y1 - y0); arch = .007 * smoothstep(.27, .30, t) * (1 - smoothstep(.42, .52, t))
        bm = bmesh.new(); rows = [(top + .003, .001), (top + .001, .005), (top - .006, .006), (top - .009, .0035), (top - .012, .0045), (.004, .005), (0, .002)]
        lv = [[bm.verts.new((*(p[i] + nrm[i] * k), max(z, arch[i]) if z < .01 else z)) for i in range(len(p))] for z, k in rows]
        for a, b in zip(lv, lv[1:]):
            for i in range(len(p)): j = (i + 1) % len(p); bm.faces.new((a[i], a[j], b[j], b[i]))
        bmesh.ops.triangle_fill(bm, edges=[e for e in bm.edges if e.verts[0] in lv[-1] and e.verts[1] in lv[-1]], use_beauty=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('sole'); bm.to_mesh(me); bm.free()
        me.uv_layers.new(name='UVMap'); me.shade_smooth(); o = bpy.data.objects.new('sole', me); bpy.context.collection.objects.link(o); soles.append(o)
    m = ob.modifiers.new('dec', 'DECIMATE'); ob.data.calc_loop_triangles(); m.ratio = min(1, tris / len(ob.data.loop_triangles)); apply_modifiers(ob); hem(ob, .006)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in soles + [ob]]; bpy.context.view_layer.objects.active = ob; bpy.ops.object.join(); ob.data.shade_smooth()
    return ob
