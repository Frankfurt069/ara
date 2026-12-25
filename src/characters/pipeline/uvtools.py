"""UV layout and UV-space rasteriser. One atlas per part, even texel density, so 4K and 2K sets are interchangeable."""
from mhlib import *

def face_regions(ob, h):
    """Region id per face from the skin weights: 0/1 torso front/back, 2/3 arms, 4/5 legs."""
    names = [g.name for g in ob.vertex_groups]; R = []
    def region(bone, y):
        if bone.startswith(('upperarm', 'lowerarm', 'hand')): return 2 + bone.endswith('_r')
        if bone.startswith(('thigh', 'calf', 'foot', 'ball')): return 4 + bone.endswith('_r')
        return 0 if y > 0 else 1
    axis_y = float(h.co[h.joints['joint-spine-2']].mean(0)[1])
    top = [names[max(v.groups, key=lambda g: g.weight).group] for v in ob.data.vertices]
    for p in ob.data.polygons:
        t = [top[i] for i in p.vertices]; R.append(region(max(set(t), key=t.count), p.center.y - axis_y))
    return R

def unwrap(ob, regions, rig, margin=.004):
    """Seams between regions plus one lengthwise seam on the inner side of every limb."""
    me = ob.data; axes = {2: ('upperarm_l', 'hand_l'), 3: ('upperarm_r', 'hand_r'), 4: ('thigh_l', 'foot_l'), 5: ('thigh_r', 'foot_r')}
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); side = {}
    B = rig.data.bones
    for f in bm.faces:
        r = regions[f.index]
        if r in axes:
            c = f.calc_center_median(); a, b = (B[n].head_local for n in axes[r])
            if r in (2, 3): mid = B['lowerarm' + axes[r][0][-2:]].head_local
            else: mid = B['calf' + axes[r][0][-2:]].head_local
            q = min((p0 + (p1 - p0) * max(0, min(1, (c - p0).dot(p1 - p0) / (p1 - p0).length_squared)) for p0, p1 in ((a, mid), (mid, b))), key=lambda q: (q - c).length)
            inner = (c.x - q.x) * (1 if q.x > 0 else -1) < 0; side[f.index] = (inner, c.y > q.y)
    for e in bm.edges:
        fs = [f.index for f in e.link_faces]
        if len(fs) < 2: continue
        a, b = fs[:2]
        e.seam = regions[a] != regions[b] or (a in side and side[a][0] and side[b][0] and side[a][1] != side[b][1])
    bm.to_mesh(me); bm.free()
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=margin)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=margin, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')

def smart(ob, angle=60, margin=.004):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')

def repack(ob, margin=.004, scale=None):
    """Keep the island shapes, enlarge them to fill the atlas. scale(center of the face, metres) weights the texel density."""
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    if scale:
        uv = ob.data.uv_layers.active.data
        for p in ob.data.polygons:
            k = scale(p.center)
            for l in p.loop_indices: uv[l].uv = uv[l].uv * k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=margin, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')

def texel_metres(ob):
    """Edge length of the whole atlas in metres: detail repeat = this / detail tile size."""
    me = ob.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data; a3 = a2 = 0
    for t in me.loop_triangles:
        a3 += t.area; p = [uv[l].uv for l in t.loops]; a2 += abs((p[1] - p[0]).cross(p[2] - p[0])) / 2
    return math.sqrt(a3 / a2)

def raster(ob, size, attrs, dilate=8):
    """attrs: {name: (loops, k) array}. Returns {name: (size, size, k)} plus 'mask'. Row 0 is v = 1 (image order)."""
    me = ob.data; me.calc_loop_triangles(); uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * [size, -size] + [0, size]
    out = {k: np.zeros((size, size, a.shape[1]), np.float32) for k, a in attrs.items()}; mask = np.zeros((size, size), bool)
    for t in me.loop_triangles:
        l = list(t.loops); (ax, ay), (bx, by), (cx, cy) = uv[l]; x0, x1 = int(max(0, min(ax, bx, cx))), int(min(size, max(ax, bx, cx) + 2)); y0, y1 = int(max(0, min(ay, by, cy))), int(min(size, max(ay, by, cy) + 2))
        det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(det) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / det; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / det; w = 1 - u - v
        m = (u >= -.01) & (v >= -.01) & (w >= -.01); yy, xx = np.nonzero(m); B = np.stack([u[m], v[m], w[m]], 1); yy += y0; xx += x0; mask[yy, xx] = True
        for k, a in attrs.items(): out[k][yy, xx] = B @ a[l]
    from scipy import ndimage
    idx = ndimage.distance_transform_edt(~mask, return_distances=False, return_indices=True)
    for k in out: out[k] = out[k][idx[0], idx[1]]
    out['mask'] = mask; return out
