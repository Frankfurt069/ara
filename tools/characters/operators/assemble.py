"""assemble.py [operator ...]   puts the finished parts of one man together (one mesh per part, texture coordinates moved into the shared pictures, contact shadow in the
vertex colour, faces that the carrier covers left out) -> WORK/<operator>.blend and WORK/raw/<operator>.glb for lods.mjs"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy, bmesh, numpy as np; from mathutils import Vector; from mathutils.bvhtree import BVHTree
def append(file, names):
    with bpy.data.libraries.load(f'{SRC}/{file}.blend') as (a, b): miss = [n for n in names if n not in a.objects]; assert not miss, miss; b.objects = list(names)
    return list(b.objects)
def coords(d): v = np.empty(len(d.vertices) * 3); d.vertices.foreach_get('co', v); return v.reshape(-1, 3)
def tris(d): d.calc_loop_triangles(); t = np.empty(len(d.loop_triangles) * 3, np.int32); d.loop_triangles.foreach_get('vertices', t); return t.reshape(-1, 3)
def rays(n):
    """directions on the half sphere around +Z, thinned out by the cosine"""
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * 2.39996; return np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - i / n)], 1)
def frames(N): a = np.where(np.abs(N[:, :1]) > .8, [[0, 1., 0]], [[1., 0, 0]]); X = np.cross(a, N); X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-9); return X, np.cross(N, X)
def open_sky(P, N, tree, n=40, far=.32, lift=.0022):
    """0..1: how much of the surroundings of a point is free. Near things count more than far ones."""
    D = rays(n); X, Y = frames(N); out = np.ones(len(P))
    for i in range(len(P)):
        o = Vector(P[i] + N[i] * lift); s = 0.
        for d in D[:, :1] * X[i] + D[:, 1:2] * Y[i] + D[:, 2:] * N[i]:
            h = tree.ray_cast(o, Vector(d), far)[3]
            if h is not None: s += 1 - (h / far) ** .7
        out[i] = 1 - s / n
    return out
def fit_hood(obs):
    """cap and ear cups under and on the hood: the cloth goes outwards until it lies on the crown of the cap, what stays inside of the cap is left out, the cups sit on the cloth"""
    by = {x.name.split('.')[0]: x for x, _, _ in obs}; hood, cap = by['hood'].data, by['cap'].data; C = np.array([0, .058, 1.765]); P = coords(hood); D = P - C; r = np.linalg.norm(D, axis=1); D /= r[:, None]
    bm = bmesh.new(); bm.from_mesh(cap); bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(v.co.y > .165 for v in f.verts)], context='FACES'); crown = BVHTree.FromBMesh(bm); bm.free(); push = np.zeros(len(P))
    for i in np.flatnonzero(P[:, 2] > 1.755):
        h = crown.ray_cast(Vector(C + D[i] * .2), Vector(-D[i]), .2)
        if h[0] is not None: push[i] = max(0, .2 - h[3] + .004 - r[i])
    E = np.empty(len(hood.edges) * 2, np.int32); hood.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); soft = push.copy(); n = np.bincount(E.ravel(), minlength=len(P)).clip(1)
    for _ in range(14): soft = np.maximum(push, (np.bincount(E[:, 0], soft[E[:, 1]], len(P)) + np.bincount(E[:, 1], soft[E[:, 0]], len(P))) / n * .97)
    hood.vertices.foreach_set('co', (P + D * soft[:, None]).ravel()); hood.update(); cloth = BVHTree.FromPolygons(coords(hood).tolist(), tris(hood).tolist()); print('hood moved up to', round(soft.max() * 1000, 1), 'mm')
    bm = bmesh.new(); bm.from_mesh(cap); inside = {v for v in bm.verts if v.co.y < .10}; bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in inside for v in f.verts)], context='FACES'); bm.to_mesh(cap); bm.free()
    for k in ('headset', 'headset_boom'):
        d = by[k].data; Q = coords(d); side = np.sign(Q[:, 0]); Q[:, 0] += side * .016; d.vertices.foreach_set('co', Q.ravel()); d.update()
def build(op):
    o = OPS[op]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene.collection
    rig = append('cloth/cloth', ['rig', f'cloth_{op}_f']); cloth = rig[1]; rig = rig[0]; cloth.name = 'cloth'
    obs = [(cloth, 'cloth', 'cloth')] + [(x, 'head', x.name.split('_')[0]) for x in append('heads/heads', o['head'])] + [(x, 'gear', 'vest') for x in append('vests/vests', o['vests'])] + [(x, 'gear', x.name) for x in append('headgear/headgear', o['headgear'])] + [(x, 'gear', 'drape') for x in append('heads/heads', o['drape'])]
    G = json.load(open(f"{WORK}/gear_{o['gear']}.json")); W, H = G['size']; mats = {k: bpy.data.materials.new('op' + k) for k in ('cloth', 'head', 'gear')}; sc.objects.link(rig); rig.data.pose_position = 'REST'
    for x, slot, label in obs:
        sc.objects.link(x); d = x.data; x['label'] = label; x['slot'] = slot; base = x.name.split('.')[0]
        for m in list(x.modifiers): x.modifiers.remove(m)
        x.parent = rig; m = x.modifiers.new('rig', 'ARMATURE'); m.object = rig; d.materials.clear(); d.materials.append(mats[slot])
        uv = d.uv_layers[0]; u = np.empty(len(d.loops) * 2, 'f4'); uv.data.foreach_get('uv', u); u = u.reshape(-1, 2)
        if slot == 'gear':
            if label == 'vest': u[:, 0] *= G['vest'] / W
            else:
                q = G['parts'][base]; fx, fy, fw, fh = q['from']; tx, ty, tw, th = q['to']; v = 1 - u[:, 1]                           # picture rows run downwards
                if (fw, fh) == (1, 1): m_ = 1.5 / DRAPE[1]; u[:, 0] = np.clip(u[:, 0], m_, 1 - m_); v = np.clip(v, m_, 1 - m_)
                u[:, 0] = (tx + (u[:, 0] - fx) / fw * tw) / W; u[:, 1] = 1 - (ty + (v - fy) / fh * th) / H
            uv.data.foreach_set('uv', u.ravel())
        uv.name = 'UVMap'; d.polygons.foreach_set('material_index', np.zeros(len(d.polygons), np.int32))
    if o.get('fit') == 'hood': fit_hood(obs)
    # what stands in the way of the light: everything but the hairs
    solid = [x for x, _, l in obs if l not in ('lashes', 'tufts')]; V = []; F = []; n = 0
    for x in solid: v = coords(x.data); V.append(v); F.append(tris(x.data) + n); n += len(v)
    tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist())
    own = [x for x, _, l in obs if l == 'vest']; V = []; F = []; n = 0
    for x in own: v = coords(x.data); V.append(v); F.append(tris(x.data) + n); n += len(v)
    cover = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist())
    for x, slot, label in obs:
        d = x.data; P = coords(d); N = np.empty(len(P) * 3); d.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); old = d.color_attributes.get('AO')
        a = open_sky(P, N, tree) if label not in ('lashes', 'tufts') else np.full(len(P), .8)
        a = np.clip(a * 1.12, 0, 1) ** (1.5 if label == 'eyes' else 1.)
        if old: q = np.empty(len(P) * 4, 'f4'); old.data.foreach_get('color', q); a = np.minimum(a ** .5, 1) * q.reshape(-1, 4)[:, 0] if len(q) == len(P) * 4 else a; d.color_attributes.remove(old)
        if label == 'cloth':   # shirt that lies under the carrier in every direction, one ring kept
            part = np.empty(len(d.polygons), np.int32); d.attributes['part'].data.foreach_get('value', part); D = rays(32); X, Y = frames(N); hid = np.zeros(len(P), bool)
            for i in np.unique([v for p, k in zip(d.polygons, part) if k == 1 for v in p.vertices]): q = Vector(P[i] + N[i] * .001); hid[i] = all(cover.ray_cast(q, Vector(D[j, 0] * X[i] + D[j, 1] * Y[i] + D[j, 2] * N[i]), .16)[0] is not None for j in range(26))
            bm = bmesh.new(); bm.from_mesh(d); bm.verts.ensure_lookup_table(); keep = {v.index for v in bm.verts if not hid[v.index]}; ring = keep | {e.other_vert(bm.verts[i]).index for i in keep for e in bm.verts[i].link_edges}
            dead = [f for f in bm.faces if not any(v.index in ring for v in f.verts)]; print(op, 'covered faces of the shirt left out:', len(dead))
        for n_ in [t.name for t in d.color_attributes]: d.color_attributes.remove(d.color_attributes[n_])
        c = d.color_attributes.new('Color', 'BYTE_COLOR' if False else 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.repeat(np.clip(a, .06, 1)[:, None], 4, 1).astype('f4').ravel()); d.color_attributes.active_color = c; d.color_attributes.render_color_index = 0
        q = np.ones((len(P), 4), 'f4'); q[:, :3] = np.clip(a, .06, 1)[:, None]; c.data.foreach_set('color', q.ravel())
        if label == 'cloth':
            bm.free(); bm = bmesh.new(); bm.from_mesh(d); bm.faces.ensure_lookup_table(); idx = None
            bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not any(v.index in ring for v in f.verts)], context='FACES'); bm.to_mesh(d); bm.free()
        for t in [t.name for t in d.attributes if t.name in ('part', 'crease_edge', 'Attribute')]: d.attributes.remove(d.attributes[t])
        print(op, f'{slot:5} {x.name:26} {label:14} {len(tris(d)):6} triangles, light {a.min():.2f} {a.mean():.2f}')
    print(op, 'together', sum(len(tris(x.data)) for x, _, _ in obs)); os.makedirs(WORK + '/raw', exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{WORK}/{op}.blend', compress=True)
    for x, slot, label in obs: x.name = x.data.name = f'{slot}.{label}.{x.name}'.replace('.', '~')
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in [rig, *[q[0] for q in obs]]]
    bpy.ops.export_scene.gltf(filepath=f'{WORK}/raw/{op}.glb', export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_apply=False, export_tangents=False, export_skins=True, export_all_influences=False, export_def_bones=False, export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
for op in sys.argv[1:] or OPS: build(op)
