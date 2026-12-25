"""Plain own-design protection so the first soldier is complete. The gear specialist replaces gear_a.glb and headgear_a.glb."""
from mhlib import *
from garments import subdivide, bone_weight, smoothstep, offset, relax, push_out, smooth_rim
from mathutils.bvhtree import BVHTree

def box(size, at, rot=(0, 0, 0), bevel=.008, seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.6)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); me.uv_layers.new(name='UVMap'); me.shade_smooth()
    o = bpy.data.objects.new('box', me); o.location = at; o.rotation_euler = rot; bpy.context.collection.objects.link(o); return o

def join(name, obs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); obs[0].name = name; return obs[0]

def helmet(h, body):
    """High-cut shell: rays from the skull centre, evened out, then a brow-to-nape rim profile."""
    head = h.co[h.joints['joint-head']].mean(0); top = h.co[:13380, 2].max(); C = Vector((0, float(head[1]) + .012, top - .105))
    tree = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get()); nu, nv = 64, 22; R = np.zeros((nv, nu))
    rim = lambda a: -.045 + .078 * math.exp(-((a / 1.02) ** 4)) + .040 * math.exp(-(((abs(a) - 1.7) / .55) ** 2)) - .015 * smoothstep(2.3, 3.0, abs(a))   # 0 = front
    D = [[None] * nu for _ in range(nv)]
    for i in range(nv):
        for j in range(nu):
            a = (j / nu) * 2 * math.pi - math.pi; lo = rim(a) / .105; e = lo + (math.pi / 2 - lo) * i / (nv - 1)
            d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); D[i][j] = d; hit = tree.ray_cast(C + d * .4, -d); R[i, j] = (hit[0] - C).length if hit[0] else .1
    from scipy.ndimage import gaussian_filter
    R = gaussian_filter(np.minimum(R, .135), (3, 4), mode=('nearest', 'wrap')) + .022
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); V = [[bm.verts.new(C + D[i][j] * R[i, j]) for j in range(nu)] for i in range(nv - 1)]; pole = bm.verts.new(C + Vector((0, 0, R[-1].mean())))
    for i in range(nv - 2):
        for j in range(nu): k = (j + 1) % nu; bm.faces.new((V[i][k], V[i][j], V[i + 1][j], V[i + 1][k]))
    for j in range(nu): bm.faces.new((V[-1][(j + 1) % nu], V[-1][j], pole))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('helmet'); bm.to_mesh(me); bm.free()
    if sum(p.normal.dot(p.center - C) for p in me.polygons) < 0: me.flip_normals()
    ob = bpy.data.objects.new('helmet', me); bpy.context.collection.objects.link(ob)
    m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .009; m.offset = -1; b = ob.modifiers.new('b', 'BEVEL'); b.width = .002; b.segments = 2; b.limit_method = 'ANGLE'; apply_modifiers(ob); ob.data.shade_smooth()
    parts = [ob]; tree = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())
    for s in (-1, 1):                                                                                                                  # side rails
        d = Vector((s, 0, .42)).normalized(); p = tree.ray_cast(C + d * .4, -d)[0]; parts.append(box((.012, .085, .022), p, (0, -s * .42, 0), .003))
    d = Vector((0, 1, .75)).normalized(); p = tree.ray_cast(C + d * .4, -d)[0]; parts.append(box((.05, .014, .042), p, (.64, 0, 0), .003))      # front mount
    return join('helmet', parts)

def vest(h, collider, uniform):
    """Plates front and back, shoulder straps, cummerbund, three magazine pouches."""
    ob = h.mesh('vest', ['helper-tights']); arm = bone_weight(h, ob, 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'); L = h.lift
    at = ob.data.attributes.new('arm', 'FLOAT', 'POINT'); at.data.foreach_set('value', arm); subdivide(ob, 2); arm = np.zeros(len(ob.data.vertices)); ob.data.attributes['arm'].data.foreach_get('value', arm)
    def keep(f):
        c = f.calc_center_median(); z = c.z - L; x = abs(c.x)
        if arm[f.verts[0].index] > .22 or not 1.06 < z < 1.56 or (z > 1.36 and x < .062) or x > .19: return False
        return z < 1.24 or x < (.135 if z < 1.38 else .118)            # cummerbund below, plate above, straps on top
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context='FACES'); bm.to_mesh(ob.data); bm.free()
    smooth_rim(ob, 60); relax(ob, 8); push_out(ob, uniform, lambda p: .013); relax(ob, 4); push_out(ob, uniform, lambda p: .012); smooth_rim(ob, 10)
    m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .014; m.offset = -.2; b = ob.modifiers.new('b', 'BEVEL'); b.width = .003; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = 1; apply_modifiers(ob); ob.data.shade_smooth()
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = .5; apply_modifiers(ob)
    tree = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get()); parts = [ob]
    def on(x, z, back=False): d = Vector((0, 1 if back else -1, 0)); r = tree.ray_cast(Vector((x, -.6 if back else .6, z)), d); return r[0] or Vector((x, .15, z))
    for x in (-.082, 0, .082): p = on(x, 1.15 + L); parts.append(box((.074, .032, .135), p + Vector((0, .013, 0)), (0, 0, -x * 2.2), .009)); parts.append(box((.077, .036, .045), p + Vector((0, .015, .055)), (0, 0, -x * 2.2), .006))
    p = on(0, 1.30 + L); parts.append(box((.20, .014, .075), p + Vector((0, .004, 0)), (.08, 0, 0), .005))
    p = on(0, 1.27 + L, True); parts.append(box((.22, .055, .24), p + Vector((0, -.022, 0)), (0, 0, 0), .02, 4))
    p = on(-.13, 1.36 + L); parts.append(box((.05, .03, .11), p + Vector((0, .012, 0)), (.1, 0, .25), .007))                              # radio
    return join('vest', parts)
