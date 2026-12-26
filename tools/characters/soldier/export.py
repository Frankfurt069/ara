"""Levels of detail and skinned GLB files. export.py man | kits      -> <W>/out/man.glb, kit_<kind>.glb (meshes <name>_lod0..2, material names man / kit)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
what = sys.argv[1]; O = W + '/out'; os.makedirs(O, exist_ok=True)
def strip(o, mat):
    for n in [a.name for a in o.data.attributes if a.name in ('pid', 'mat', 'dens', 'grp', 'suv', 'mh')]: o.data.attributes.remove(o.data.attributes[n])
    o.data.materials.clear(); o.data.materials.append(material(mat)); o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), np.int32)); o.data.shade_smooth()
def weights_of(o): W_ = np.zeros((len(o.data.vertices), len(o.vertex_groups))); [W_.__setitem__((v.index, g.group), g.weight) for v in o.data.vertices for g in v.groups]; return W_, [g.name for g in o.vertex_groups]
def reduce(o, n, name):
    c = copy(o, name); t = len(tris(c)); c.parent = None; [c.modifiers.remove(m) for m in list(c.modifiers)]; m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / t); m.use_collapse_triangulate = True; apply_modifiers(c); return c
bpy.ops.wm.open_mainfile(filepath=W + '/base.blend'); rig = bpy.data.objects['rig']; base = bpy.data.objects['base']; full = bpy.data.objects['full']; bpy.data.objects.remove(bpy.data.objects['base_hi'])
if what == 'man':
    strip(base, 'man'); base.name = 'man_lod0'; obs = [base]
    for i, n in ((1, 5200), (2, 1500)): c = reduce(base, n, f'man_lod{i}'); w, names = weights_of(c); write_weights(c, w, names); bind(c, rig); obs.append(c)
    w, names = weights_of(base); write_weights(base, w, names); print([(o.name, len(tris(o))) for o in obs]); export(O + '/man.glb', [rig, *obs]); raise SystemExit
info = json.load(open(W + '/pieces.json'))
with bpy.data.libraries.load(W + '/kit.blend') as (a, b): b.objects = ['kit']
kit = b.objects[0]; bpy.context.collection.objects.link(kit); pid = np.zeros(len(kit.data.polygons), np.int32); kit.data.attributes['pid'].data.foreach_get('value', pid)
# weights per piece rule
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); X = coords(kit); vp = np.zeros(len(X), int); [vp.__setitem__(list(p.vertices), pid[p.index]) for p in kit.data.polygons]
B = [b.name for b in rig.data.bones]; Z = np.zeros((len(X), len(B))); ix = B.index
probe = make('probe', X, []); transfer_weights(full, probe, rig, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01', 'head', 'upperarm_l', 'upperarm_r', 'thigh_l', 'thigh_r']); pw, pn = weights_of(probe); bpy.data.objects.remove(probe)
trunk = [pn.index(n) for n in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r')]; T = np.zeros_like(Z)
for k in trunk: T[:, ix(pn[k])] = pw[:, k]
T /= np.maximum(T.sum(1, keepdims=True), 1e-6); plate = np.zeros(len(B)); plate[ix('spine_02')] = .3; plate[ix('spine_03')] = .7
def rot(n): v = np.zeros(len(B)); v[ix(n)] = 1; return v
for n, q in enumerate(info):
    m = np.flatnonzero(vp == n)
    if not len(m): continue
    rule = q['rule']; P = X[m] * 1000; one = rule.endswith('!'); rule = rule.rstrip('!'); R = np.repeat(np.array(q['centre'])[None], len(m), 0) if one else P; near = m if not one else np.repeat(m[np.argmin(np.linalg.norm(X[m] - np.array(q['centre']) / 1000, axis=1))], len(m)); v = T[near]
    if q['label'].startswith('scarf'): k = sm(1470, 1560, P[:, 2:3]); w = (1 - k * .55) * (plate * .5 + v * .5) + k * .55 * rot('neck_01')
    elif rule == 'plate': w = np.repeat(plate[None], len(m), 0)
    elif rule == 'belt': w = np.repeat(rot('pelvis')[None], len(m), 0)
    elif rule in ('thigh', 'thighl'): w = np.repeat(rot('thigh_r' if rule == 'thigh' else 'thigh_l')[None], len(m), 0)
    elif rule in ('arml', 'armr'): w = np.repeat((rot('upperarm_' + rule[-1]) * .85 + rot('clavicle_' + rule[-1]) * .15)[None], len(m), 0)
    elif rule == 'sling': k = sm(1040, 930, R[:, 2:3]); w = (1 - k) * rot('pelvis') + k * rot('thigh_r')
    elif rule == 'side': k = .7 * sm(110, 160, np.abs(R[:, 0:1])); w = plate * (1 - k) + v * k
    elif rule == 'strap': k = .85 * sm(1435, 1530, R[:, 2:3]); w = plate * (1 - k) + v * k
    elif rule == 'head': w = np.repeat(rot('head')[None], len(m), 0)
    elif rule == 'body': k = sm(1480, 1600, P[:, 2:3]); w = (1 - k) * plate + k * rot('head')
    else: raise SystemExit('rule ' + rule)
    Z[m] = w
write_weights(kit, Z, B); area = np.array([q['area'] for q in info])
kinds = sorted({k for q in info for k in q['kinds']})
for k in kinds:
    on = np.array([k in q['kinds'] for q in info]); obs = []
    for i, (small, n) in enumerate(((0, None), (14, 2900), (70, 900))):
        keep = on & (area >= small); c = copy(kit, f'kit_{k}_lod{i}'); bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[j] for j in np.flatnonzero(~keep[pid])], context='FACES'); bm.to_mesh(c.data); bm.free(); strip(c, 'kit')
        c.data.validate(); 
        if n: c2 = reduce(c, n, 'tmp'); bpy.data.objects.remove(c); c = c2; c.name = f'kit_{k}_lod{i}'; c.data.validate()
        hard(c)
        w, names = weights_of(c); write_weights(c, w, names); bind(c, rig); obs.append(c)
    print(k, [len(tris(o)) for o in obs]); export(f'{O}/kit_{k}.glb', [rig, *obs]); [bpy.data.objects.remove(o) for o in obs]
