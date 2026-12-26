"""Step 2: cloth simulation of one garment. Usage: step2_sim.py trousers|jacket [frames] [--look]  -> sim_<garment>.npy (positions at subdivision level 2)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ulib import *
kind = sys.argv[1]; frames = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 45
bpy.ops.wm.open_mainfile(filepath=WORK + '/base.blend'); base = bpy.data.objects[kind]; col = bpy.data.objects['collider']; col.hide_render = True
[bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name not in (kind, 'collider')]
attr = lambda ob, n: (lambda a: (ob.data.attributes[n].data.foreach_get('vector' if n == 'rest' else 'value', a), a)[1])(np.zeros(len(ob.data.vertices) * (3 if n == 'rest' else 1)))
rest = copy(base, 'rest'); set_coords(rest, attr(base, 'rest').reshape(-1, 3)); rs = subdivided(rest, 2, 'rest2'); R = coords(rs)
ob = subdivided(base, 2, 'cloth'); X = coords(ob); pin = attr(ob, 'pin'); N = vnormals(ob); log(kind, len(X), 'verts')
[bpy.data.objects.remove(o) for o in (rest, rs, base)]
rng = np.array([[mnoise.noise(Vector(p) * 14 + Vector((s, 0, 0))) + .5 * mnoise.noise(Vector(p) * 37 + Vector((s, 3, 0))) for s in (0,)] for p in X])[:, 0]
X = X + N * (rng * .0045 * (1 - pin))[:, None]; set_coords(ob, X)
ob.shape_key_add(name='Basis'); k = ob.shape_key_add(name='rest'); k.data.foreach_set('co', R.ravel()); k.value = 0
g = ob.vertex_groups.new(name='pin'); [g.add([i], float(w), 'REPLACE') for i, w in enumerate(pin) if w > .01]
col.modifiers.new('col', 'COLLISION'); col.collision.thickness_outer = .003; col.collision.cloth_friction = 14; col.collision.damping = .5
m = ob.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 6; s.mass = .10; s.tension_stiffness = 30; s.compression_stiffness = 30; s.shear_stiffness = 12; s.bending_model = 'ANGULAR'
s.bending_stiffness = 1.1 if kind == 'trousers' else .8; s.tension_damping = s.compression_damping = 8; s.shear_damping = 6; s.bending_damping = 1; s.air_damping = 1.5
s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.rest_shape_key = k; c = m.collision_settings; c.distance_min = .003; c.collision_quality = 3; c.use_self_collision = '--self' in sys.argv; c.self_distance_min = .002; c.self_friction = 5
m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames
for f in range(1, frames + 1):
    sc.frame_set(f)
    if f % 10 == 0: log('frame', f)
dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg); a = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', a); a = a.reshape(-1, 3); np.save(f'{WORK}/sim_{kind}.npy', a); log('moved', np.linalg.norm(a - X, axis=1).mean())
if '--look' in sys.argv:
    ob.hide_render = True; o = new_object('look', me); me.shade_smooth(); me.materials.append(material('c', (.30, .31, .27), .9)); mm = o.modifiers.new('s', 'SUBSURF'); mm.levels = mm.render_levels = 1
    z = .6 if kind == 'trousers' else 1.28
    for n, yaw in (('a', 25), ('b', 200)): preview(f'{WORK}/sim_{kind}_{n}.png', target=(0, 0, z), dist=2.9, height=z + .2, yaw=yaw, size=(800, 800), samples=10)
