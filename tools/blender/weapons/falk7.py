"""FALK 7 hero model.   python -I falk7.py <step> [--work DIR]
  geo     build all pieces, unwrap, save falk7.blend
  bake K  one bake: pos | nrm | tan | edge | ao   (Cycles CPU; each under about a minute on a free machine)
  glb     put the painted textures on and write falk7.glb and falk7.2k.png.glb
Painting between bake and glb: falk7_paint.py."""
import bpy, sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import falk7_kit as K, falk7_parts as P
from mathutils import Matrix, Vector
argv = sys.argv[1:]; step = argv[0]; W = argv[argv.index('--work') + 1] if '--work' in argv else '/tmp/claude-0/s/922367658858/scratchpad/work/model_falk7'; B = W + '/bake/'
NODE = {'body': (0, 0, 0), 'magazine': (0, 120, 20), 'bolt': (0, 60, 80), 'trigger': (0, 45, 40), 'sight': (0, 76, 109)}
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def geo():
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); lens = P.build(); tot = 0
    for g, L in K.GROUPS.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in L: o.select_set(True)
        bpy.context.view_layer.objects.active = L[0]
        if len(L) > 1: bpy.ops.object.join()
        o = L[0]; o.name = g; o.data.name = g; n = tris(o); tot += n; print(f'{g:22s} pieces {len(L):4d} tris {n}', flush=True)
    print('total', tot, 'without attachments', sum(tris(bpy.data.objects[g]) for g in K.GROUPS if not g.startswith('att_')), f'{time.time() - t:.0f}s', flush=True)
    m = bpy.data.materials.new('falk7')
    for g in K.GROUPS: o = bpy.data.objects[g]; o.data.materials.clear(); o.data.materials.append(m)
    bpy.context.scene['lens'] = str(lens); bpy.ops.wm.save_as_mainfile(filepath=W + '/falk7_geo.blend')

def uv():
    t = time.time(); bpy.ops.wm.open_mainfile(filepath=W + '/falk7_geo.blend'); obs = [o for o in bpy.data.objects if o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True); o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=0.0, area_weight=0.6, correct_aspect=False, scale_to_bounds=False); print('project', f'{time.time() - t:.0f}s', flush=True)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    import numpy as np
    for o in obs:
        me = o.data; n = len(me.loops); uvs = np.empty(n * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', uvs); d = np.empty(len(me.polygons), 'f'); me.attributes['dens'].data.foreach_get('value', d); tot = np.empty(len(me.polygons), 'i'); me.polygons.foreach_get('loop_total', tot); uvs = uvs.reshape(-1, 2) * np.repeat(d, tot)[:, None]; me.uv_layers[0].data.foreach_set('uv', uvs.ravel().astype('f'))
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=0.0012, shape_method=(argv[argv.index('--shape') + 1] if '--shape' in argv else 'CONVEX')); bpy.ops.object.mode_set(mode='OBJECT')
    a3 = a2 = 0
    for o in obs:
        me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); ar = np.empty(n, 'f'); me.loop_triangles.foreach_get('area', ar); li = np.empty(n * 3, 'i'); me.loop_triangles.foreach_get('loops', li); u = np.empty(len(me.loops) * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', u); q = u.reshape(-1, 2)[li].reshape(-1, 3, 2); e, f = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; a2 += np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]).sum() / 2; a3 += ar.sum()
    print(f'uv fill {a2:.2f}, {4096 * math.sqrt(a2 / a3):.1f} px/mm at 4K, {time.time() - t:.0f}s', flush=True); bpy.ops.wm.save_as_mainfile(filepath=W + '/falk7_uv.blend')
if __name__ == '__main__':
    if step == 'geo': geo()
    elif step == 'uv': uv()
    else: import falk7_out; falk7_out.run(step, argv, W, NODE)
