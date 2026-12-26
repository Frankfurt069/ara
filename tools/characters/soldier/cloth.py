"""Cloth simulation of trousers and jacket. cloth.py trousers|jacket [frames]  -> <W>/<name>.npz (V, F quads) and a clay picture"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
kind = sys.argv[1]; frames = int(sys.argv[2]) if len(sys.argv) > 2 else 30
reset(); h = human(); L = h.lift; J = lambda n: joint(h, n); col = h.mesh('collider', ['helper-tights'])
ob = h.mesh(kind, ['helper-tights']); w = h.weights(); ids = np.zeros(len(ob.data.vertices), int); ob.data.attributes['mh'].data.foreach_get('value', ids)
bw = lambda *n: w[ids][:, [h.bones.index(b) for b in n]].sum(1)
arm = bw('upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'); leg = bw('thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r'); hip = J('pelvis')[2]
C = coords(ob); N = vnormals(ob); z = C[:, 2]
if kind == 'trousers':
    # loose tube below the hip: calf shape disappears, wide thigh, blouse above the boot
    knee = J('l-knee')[2]; off = .010 + .012 * ss(hip + .05, hip - .12, z) + .010 * ss(knee + .16, knee, z) + .012 * ss(knee - .05, knee - .2, z) * ss(.18, .28, z)
    X = laplace(C, edges(ob), 6, .5, ss(hip - .1, hip - .2, z)) + N * off[:, None]; X[:, 0] = np.where(np.abs(C[:, 0]) < .004, C[:, 0], X[:, 0]); set_coords(ob, X); bisect(ob, (0, 0, .235), (0, 0, -1)); bisect(ob, (0, 0, 1.075), (0, 0, 1))
else:
    X = C + N * (.012 + .008 * arm)[:, None]; set_coords(ob, X); bisect(ob, (0, 0, .885), (0, 0, -1))
raw = ob; ob = subdivided(ob, int(os.environ.get('LEV', 2)), 'cloth'); bpy.data.objects.remove(raw); X = coords(ob); z = X[:, 2]; n = len(X); rim = rim_distance(ob); log(kind, n, 'points')
R = X.copy(); pin = np.zeros(n); fold = np.ones(n)
if kind == 'trousers':
    R[:, 2] = z * 1.13; mid = np.where(X[:, 0] > 0, J('r-knee')[0], J('l-knee')[0]); R[:, 0] = X[:, 0] * 1.03; pin = np.maximum(ss(1.045, 1.07, z), ss(.268, .245, z)); 
else:
    for s in 'lr':
        a, b, c = J(s + '-shoulder'), J(s + '-elbow'), J(s + '-hand'); t, q, d = limb_frame(X, a, b, c); out = (X[:, 0] - a[0]) * np.sign(a[0]); m = ss(-.02, .05, out) * (z > .9); R += d * (np.maximum(t, 0) * .15 * m)[:, None]
    m = np.abs(X[:, 0]) < J('r-shoulder')[0] + .05; R[:, 2] = np.where(X[:, 2] < 1.40, 1.40 + (R[:, 2] - 1.40) * 1.08, R[:, 2]); pin = ss(.030, .008, rim); pin = np.where((z < .95), pin * .6, pin); pin = np.maximum(pin, .35 * np.exp(-((z - 1.02) / .012) ** 2) * (np.abs(X[:, 0]) < .22))
rng = np.array([mnoise.noise(Vector(p) * 16) + .6 * mnoise.noise(Vector(p) * 40 + Vector((5, 3, 0))) for p in X]); X0 = X; X = X + vnormals(ob) * (rng * .004 * (1 - pin))[:, None]; set_coords(ob, X)
ob.shape_key_add(name='Basis'); k = ob.shape_key_add(name='rest'); k.data.foreach_set('co', R.ravel()); k.value = 0; g = ob.vertex_groups.new(name='pin')
lv = np.round(pin * 20) / 20; [g.add(np.flatnonzero(lv == x).tolist(), float(x), 'REPLACE') for x in np.unique(lv) if x > 0]
col.modifiers.new('col', 'COLLISION'); col.collision.thickness_outer = .003; col.collision.cloth_friction = 10
m = ob.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 6; s.mass = .12; s.tension_stiffness = s.compression_stiffness = 40; s.shear_stiffness = 14; s.bending_stiffness = float(os.environ.get('BEND', .12)); s.tension_damping = s.compression_damping = 6; s.air_damping = 1.2
s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.rest_shape_key = k; c = m.collision_settings; c.distance_min = .003; c.collision_quality = 2; c.use_self_collision = False
m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames
for f in range(1, frames + 1): sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg); o = new_object('out', me); A = coords(o); log('moved', np.linalg.norm(A - X0, axis=1).mean(), 'max', np.abs(A - X0).max())
A = laplace(A, edges(o), 1, .4); set_coords(o, A); F = np.array([p.vertices[:] for p in me.polygons if len(p.vertices) == 4]); T3 = np.array([p.vertices[:] for p in me.polygons if len(p.vertices) == 3]).reshape(-1, 3); np.savez(f'{W}/{kind}.npz', V=A, F=F, T=T3, X0=X0, pin=pin)
ob.hide_render = True; col.hide_render = kind != 'x'; o.data.shade_smooth(); o.data.materials.append(material('c', (.30, .31, .27), .9)); zt = .65 if kind == 'trousers' else 1.25
for nme, yaw in (('a', 25), ('b', 200)): preview(f'{W}/{kind}_{nme}.png', target=(0, 0, zt), dist=2.6, height=zt + .2, yaw=yaw, size=(700, 700), samples=8)
