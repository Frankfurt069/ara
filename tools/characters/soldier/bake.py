"""bake.py <base|kit> [size]   normal and occlusion from <W>/<name>.blend (objects <name>, <name>_hi, face attribute "grp") plus texel data -> <W>/<name>_bake.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
NAME = sys.argv[1]; S = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
CAGE = {'base': {0: .013, 1: .005, 2: .0035, 3: .006}, 'kit': {0: .006}}[NAME]
bpy.ops.wm.open_mainfile(filepath=f'{W}/{NAME}.blend'); lo, hi = bpy.data.objects[NAME], bpy.data.objects[NAME + '_hi']; grp = lambda o: (lambda a: (o.data.attributes['grp'].data.foreach_get('value', a), a)[1])(np.zeros(len(o.data.polygons), np.int32))
if NAME == 'kit': hard(lo)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4; sc.cycles.use_denoising = False
im = {k: bpy.data.images.new(k, n, n, float_buffer=True, is_data=True) for k, n in (('NORMAL', S), ('AO', S // 2))}; im['NORMAL'].generated_color = (.5, .5, 1, 1); im['AO'].generated_color = (1, 1, 1, 1)
mt = bpy.data.materials.new('bake'); mt.use_nodes = True; node = mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active = node; hm = bpy.data.materials.new('hi')
def only(o, g, by='grp'):
    c = copy(o, f'{o.name}_{g}'); [c.modifiers.remove(m) for m in list(c.modifiers)]; c.parent = None; bm = bmesh.new(); bm.from_mesh(c.data); a = grp(o) if by == 'grp' else (lambda a: (o.data.attributes[by].data.foreach_get('value', a), a)[1])(np.zeros(len(o.data.polygons), np.int32)); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.flatnonzero(~np.isin(a, g))], context='FACES'); bm.to_mesh(c.data); bm.free(); return c
b = sc.render.bake; b.use_selected_to_active = True; b.use_clear = False; b.margin = 0
ws = sc.world or bpy.data.worlds.new('w'); sc.world = ws; ws.light_settings.distance = .22
for o in bpy.data.objects: o.hide_render = True
for g, ext in CAGE.items():
    l, u = only(lo, g), only(hi, g); l.data.materials.clear(); l.data.materials.append(mt); l.data.polygons.foreach_set('material_index', np.zeros(len(l.data.polygons), np.int32)); u.data.materials.clear(); u.data.materials.append(hm); u.data.polygons.foreach_set('material_index', np.zeros(len(u.data.polygons), np.int32))
    b.cage_extrusion = ext; b.max_ray_distance = ext * 2.2
    for k, spp in (('NORMAL', 1), ('AO', 20)) if NAME == 'base' else (('NORMAL', 1),):
        node.image = im[k]; sc.cycles.samples = spp; hi.hide_render = k != 'AO' or True; l.hide_render = u.hide_render = False
        others = [only(hi, q) for q in CAGE if q != g] if k == 'AO' else []
        for o in others: o.hide_render = False; o.data.materials.clear(); o.data.materials.append(hm)
        bpy.ops.object.select_all(action='DESELECT'); u.select_set(True); l.select_set(True); bpy.context.view_layer.objects.active = l; bpy.ops.object.bake(type=k); log('baked', g, k); [bpy.data.objects.remove(o) for o in others]
    bpy.data.objects.remove(l); bpy.data.objects.remove(u)
if NAME == 'kit':                                                                # shadows: each group with the man and with what is always there
    d = np.load(W + '/man_tree.npz'); man = make('man', d['V'], d['F']); man.data.materials.append(hm); b.cage_extrusion = .006; b.max_ray_distance = .013; node.image = im['AO']; sc.cycles.samples = 20
    for g, seen in ((0, (0,)), (13, (0, 13)), (1, (1, 2)), (2, (1, 2)), (3, (3, 2)), (4, (4,)), (5, (5,)), (6, (0, 6)), (7, (0, 7)), (8, (0, 8)), (9, (0, 9)), (10, (0, 10)), (11, (0, 11)), (12, (0, 12))):
        l = only(lo, g, 'aog'); u = only(hi, g, 'aog'); rest = only(hi, [q for q in seen if q != g], 'aog') if len(seen) > 1 else None
        for o in (l, u, rest):
            if o: o.hide_render = False; o.data.materials.clear(); o.data.materials.append(mt if o is l else hm); o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), np.int32))
        man.hide_render = False; bpy.ops.object.select_all(action='DESELECT'); u.select_set(True); l.select_set(True); bpy.context.view_layer.objects.active = l; bpy.ops.object.bake(type='AO'); [bpy.data.objects.remove(o) for o in (l, u, rest) if o]
    log('baked AO')
def px(i, n): a = np.empty(n * n * 4, 'f4'); i.pixels.foreach_get(a); return a.reshape(n, n, 4)[::-1, :, :3]
nm = px(im['NORMAL'], S).astype('f2'); ao = px(im['AO'], S // 2)[..., 0].astype('f2')
import uvtools as U
me = lo.data; nl = len(me.loops); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi); lt = np.zeros(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt); f2l = lambda n, k='value', c=1: np.repeat((lambda a: (me.attributes[n].data.foreach_get(k, a), a)[1])(np.zeros(len(me.polygons), 'f4' if n != 'mat' else np.int32)), lt)[:, None].astype(float)
at = {'pos': coords(lo)[vi], 'mat': f2l('mat')}
if 'pid' in me.attributes: at['pid'] = np.repeat((lambda a: (me.attributes['pid'].data.foreach_get('value', a), a)[1])(np.zeros(len(me.polygons), np.int32)), lt)[:, None].astype(float)
if 'suv' in me.attributes: a = np.zeros(nl * 3); me.attributes['suv'].data.foreach_get('vector', a); at['suv'] = a.reshape(-1, 3)[:, :2]
N = vnormals(lo)[vi]; at['nor'] = N; r = U.raster(lo, S, at); log('raster', r['mask'].mean()); mpp = U.texel_metres(lo) / S
np.savez(f'{W}/{NAME}_bake.npz', normal=nm, ao=ao, mpp=mpp, **{k: (v if v.dtype == bool else v.astype('f4' if k == 'pos' else 'f2')) for k, v in r.items()}); print(NAME, 'mm per pixel', mpp * 1000)
from PIL import Image; Image.fromarray((np.clip(np.concatenate([nm[::2, ::2].astype('f4'), np.repeat(ao[..., None], 3, 2).astype('f4')], 1), 0, 1) * 255).astype('u1')).save(f'{W}/{NAME}_bake.png')
