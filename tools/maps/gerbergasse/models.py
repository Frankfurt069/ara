"""Turns the CC0 models of Poly Haven into the props of the Gerbergasse: fewer triangles, one common atlas.
  <venv>/python -I tools/maps/gerbergasse/models.py <folder of polyhaven.py, with models/> <work folder>
Writes <work>/props.glb (one node per object, metres, standing on 0) and <work>/<atlas>.{color,normal,orm}.png. Then: node tools/maps/gerbergasse/models.mjs <work>.
Sources: docs/credits/gerbergasse.md."""
import bpy, bmesh, json, math, os, re, sys
import numpy as np
from PIL import Image
src, work = sys.argv[-2:]; os.makedirs(work, exist_ok=True); EDGE = {'props': 4096, 'green': 2048}
# name: [model, triangles, {part of the material name: pixels, 0 = leave these faces out}, {only: regex of objects, atlas}]
M = {
 'barrel': ['wine_barrel_01', 1500, 1024], 'crate': ['wooden_crate_01', 1000, 512], 'chest': ['wooden_crate_02', 900, 512], 'mcrate': ['old_military_crate', 900, 512, {'only': r'crate_a$'}],
 'table': ['wooden_table_02', 400, 512], 'dining': ['dining_table', 700, 512, {'only': r'table$'}], 'chair': ['painted_wooden_chair_01', 800, 512], 'chair2': ['dining_chair_02', 1500, 512],
 'stool': ['wooden_stool_01', 900, 512], 'barstool': ['bar_chair_round_01', 1500, 512], 'coffeecart': ['CoffeeCart_01', 9000, {'mugs': 64, 'props': 512, 'cart': 1024}],
 'planter': ['planter_box_01', 1200, 512], 'planter3': ['planter_box_03', 1600, 512], 'suitcase': ['vintage_suitcase', 2000, 512, {'only': r'case_01'}], 'suitcase2': ['vintage_suitcase', 2000, 512, {'only': r'case_02'}],
 'basket': ['wicker_basket_01', 1800, 256], 'basket2': ['wicker_basket_02', 1800, 256], 'heater': ['scandinavian_masonry_heater', 3500, 1024], 'cabinet': ['painted_wooden_cabinet', 1300, 512], 'shelf': ['wooden_bookshelf_worn', 2600, 512],
 'glasscabinet': ['vintage_cabinet_01', 7000, {'glass': 0, '': 512}], 'display': ['wooden_display_shelves_01', 1500, 512], 'register': ['CashRegister_01', 2500, {'glass': 0, '': 512}], 'goblet': ['brass_goblets', 600, 256, {'only': r'goblet_01'}],
 'vice': ['bench_vice_01', 1200, 256, {'only': 'vice'}], 'plane': ['hand_plane_no4', 900, 256], 'saw': ['handsaw_wood', 600, 256], 'hammer': ['wooden_hammer_01', 400, 128], 'pot': ['brass_pot_01', 900, 256], 'enamel': ['pot_enamel_01', 1200, 256], 'pan': ['brass_pan_01', 700, 256],
 'rock': ['rock_07', 1000, 512], 'car': ['covered_car', 6500, {'wheel': 256, '': 1024}], 'statue': ['gothic_statue', 6000, 1024], 'lion': ['lion_head', 2500, 512], 'streetlamp': ['street_lamp_01', 4000, {'glass': 0, '': 512}],
 'chalkboard': ['standing_chalkboard_01', 900, 512], 'can': ['watering_can_metal_01', 1400, 256], 'bucket': ['wooden_bucket_01', 1200, 256], 'tub': ['wooden_bucket_02', 1400, 256], 'ladder': ['wooden_ladder', 900, 256], 'broom': ['wooden_broom', 700, {'bristles': 128, '': 256}],
 'trash': ['metal_trash_can', 2600, 256, {'only': r'can(_handle_left|_handle_right|_lid.*)?$'}], 'stump': ['tree_stump_01', 2600, 512], 'hatchet': ['hatchet', 600, 128], 'axe': ['wooden_axe', 700, 256], 'manhole': ['water_manhole_cover', 700, 512], 'wallclock': ['wall_clock', 700, {'glass': 0, '': 256}],
 'picture': ['hanging_picture_frame_01', 300, {'glass': 0, '': 256}], 'clock': ['vintage_grandfather_clock_01', 2600, {'glass': 0, '': 512}], 'lantern': ['wooden_lantern_01', 1800, {'glass': 0, '': 256}], 'tyre': ['old_tyre', 900, 256], 'spade': ['rusted_spade_01', 900, 256], 'dartboard': ['dartboard', 500, 256],
 'cheese': ['CheeseBox_01', 300, 128], 'croissant': ['croissant', 300, 128], 'jug': ['jug_01', 800, 256], 'mjug': ['metal_jug', 900, 256], 'claypot': ['planter_pot_clay', 600, 256], 'boots': ['rubber_boots', 2200, 256, {'only': r'dirt'}], 'apple': ['food_apple_01', 160, 64], 'bowl': ['wooden_bowl_01', 500, 256],
 'chandelier': ['lantern_chandelier_01', 2600, {'glass': 0, '': 256}], 'rim': ['rusted_wheel_rim_01', 1400, 256], 'gate': ['large_iron_gate', 6000, 512], 'trunk': ['dead_tree_trunk_02', 3500, 512],
 'pottedplant': ['potted_plant_02', 4500, 512, {'atlas': 'green'}], 'flowers': ['flower_gazania', 2800, 512, {'atlas': 'green'}],
 'nettles': ['nettle_plant', 2600, 512, {'atlas': 'green'}], 'weeds': ['weed_plant_02', 1400, 512, {'atlas': 'green'}], 'grass': ['grass_medium_01', 2700, 512, {'atlas': 'green', 'only': r'(large|mid|small|tiny).*_[ab]_LOD0'}], 'fern': ['fern_02', 2400, 512, {'atlas': 'green'}],
}
def pictures(model, mat):
    d = f'{src}/models/{model}'; g = json.load(open(f'{d}/{model}.gltf')); m = next(x for x in g['materials'] if x['name'] == mat); p = m.get('pbrMetallicRoughness', {})
    im = lambda t: os.path.join(d, g['images'][g['textures'][t['index']]['source']]['uri']) if t else None
    c = im(p.get('baseColorTexture')); return {'color': c or p.get('baseColorFactor', [1, 1, 1, 1]), 'normal': im(m.get('normalTexture')), 'orm': im(p.get('metallicRoughnessTexture')), 'alpha': next((f'{d}/{f}' for f in ('alpha.png', 'leaves_alpha.png') if os.path.exists(f'{d}/{f}')), None) if m.get('alphaMode') else None, 'has_ao': 'arm' in (im(p.get('metallicRoughnessTexture')) or '')}
bpy.ops.wm.read_factory_settings(use_empty=True); tiles, parts = {}, []
for name, (model, tris, px, *o) in M.items():
    o = o[0] if o else {}; atlas = o.get('atlas', 'props'); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{src}/models/{model}/{model}.gltf'); bpy.context.view_layer.update()
    new = [x for x in bpy.data.objects if x not in before]; keep = [x for x in new if x.type == 'MESH' and re.search(o.get('only', '.'), x.name.split('.0')[0])]
    if not keep: print('NOTHING', name, [x.name for x in new]); continue
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('uv'); mats = []
    # plants and other sets stand in a row: each piece goes to the middle and gets its own node
    split = atlas == 'green' and model not in ('potted_plant_02',)
    groups = [[k] for k in keep] if split else [keep]
    for gi, group in enumerate(groups):
        bm = bmesh.new(); uvl = bm.loops.layers.uv.new('uv')
        for ob in group:
            me = ob.data; mw = np.array(ob.matrix_world); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]; vs = [bm.verts.new(c) for c in co]; uv = me.uv_layers[0].data
            for p in me.polygons:
                mat = re.sub(r'\.\d+$', '', me.materials[p.material_index].name); size = px if isinstance(px, int) else next(v for k, v in px.items() if k in mat)
                if not size: continue
                key = (atlas, model, mat)
                if key not in tiles: tiles[key] = size
                if key not in mats: mats.append(key)
                try: f = bm.faces.new([vs[i] for i in p.vertices])
                except ValueError: continue
                f.material_index = mats.index(key); q = [uv[l].uv for l in p.loop_indices]; su, sv = (math.floor(sum(c[k] for c in q) / len(q)) for k in (0, 1))
                for l, c in zip(f.loops, q): l[uvl].uv = (min(1, max(0, c[0] - su)), min(1, max(0, c[1] - sv)))
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(name + (f'.{gi}' if split else ''), me); bpy.context.collection.objects.link(ob)
        n = sum(len(p.vertices) - 2 for p in me.polygons); want = tris / len(groups)
        if n > want * 1.1:
            m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; m.use_collapse_triangulate = True; me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ob.modifiers.clear(); ob.data = me = me2
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(42))
        co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); lo, hi = co.min(0), co.max(0); co -= [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]; me.vertices.foreach_set('co', co.ravel()); parts.append((ob, list(mats), atlas)); s = hi - lo
        print('P', ob.name, 'w%.2f h%.2f d%.2f' % (s[0], s[2], s[1]), sum(len(p.vertices) - 2 for p in me.polygons), flush=True)
    for x in new: bpy.data.objects.remove(x)
# ---- atlases ----
where = {}
for atlas, E in EDGE.items():
    out = {k: np.zeros((E, E, 4 if k == 'color' and atlas == 'green' else 3), np.uint8) for k in ('color', 'normal', 'orm')}; out['normal'][:] = (128, 128, 255); out['orm'][:] = (255, 200, 0); out['color'][..., :3] = 110; cur = 0; unit = 64
    for key, px in sorted(((k, v) for k, v in tiles.items() if k[0] == atlas), key=lambda t: -t[1]): # Morton order packs powers of two without gaps
        n = (px // unit) ** 2; c = cur; cur += n; x = y = 0
        for b in range(8): x |= (c >> (2 * b) & 1) << b; y |= (c >> (2 * b + 1) & 1) << b
        x *= unit; y *= unit; assert x + px <= E and y + px <= E, ('atlas full', key); p = pictures(key[1], key[2]); where[key] = (x / E, y / E, px / E); A = lambda f, mode='RGB': np.asarray(Image.open(f).convert(mode).resize((px, px), Image.LANCZOS))
        col = np.zeros((px, px, 3), np.uint8); col[:] = (A(p['color']) if isinstance(p['color'], str) else [int(255 * v ** (1 / 2.2)) for v in p['color'][:3]]); 
        if out['color'].shape[2] == 4: col = np.dstack([col, A(p['alpha'], 'L') if p['alpha'] else np.full((px, px), 255, np.uint8)])
        out['color'][y:y+px, x:x+px] = col
        if p['normal']: out['normal'][y:y+px, x:x+px] = A(p['normal'])
        # some sources leave the occlusion channel black
        if p['orm']: q = A(p['orm']).copy(); q[..., 0] = np.maximum(q[..., 0], 70) if p['has_ao'] and q[..., 0].max() > 30 else 255; q[..., 2] = q[..., 2] if p['has_ao'] else 0; out['orm'][y:y+px, x:x+px] = q
    print('atlas', atlas, 'full to %.0f %%' % (100 * cur / (E / unit) ** 2)); [Image.fromarray(v).save(f'{work}/{atlas}.{k}.png', compress_level=1) for k, v in out.items()]
flat = {a: bpy.data.materials.new(a) for a in EDGE}
for ob, mats, atlas in parts:
    me = ob.data; uv = me.uv_layers[0].data
    for p in me.polygons:
        x, y, s = where[mats[p.material_index]]; e = 1.5 / EDGE[atlas]
        for l in p.loop_indices: u, v = uv[l].uv; uv[l].uv = (x + e + u * (s - 2 * e), 1 - (y + e + (1 - v) * (s - 2 * e)))
    me.materials.clear(); me.materials.append(flat[atlas]); me.polygons.foreach_set('material_index', [0] * len(me.polygons))
bpy.ops.export_scene.gltf(filepath=f'{work}/props.raw.glb', export_format='GLB', export_materials='EXPORT', export_yup=True, export_apply=False, export_animations=False)
