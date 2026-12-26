"""Pictures of a headgear on the head: one sheet with several views. clay = shape only, look = with the painted textures."""
import bpy, math, os, json
import numpy as np
from mathutils import Vector
from PIL import Image
HDR = '/tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven/hdris/'
V = {'f': ((0, 1, .02), (0, 25, 45), 330), 'q': ((-.62, .78, .10), (0, 20, 45), 330), 's': ((1, .05, .03), (0, 10, 45), 330), 'b': ((.45, -.9, .22), (0, 0, 45), 330), 't': ((-.3, .45, .85), (0, 10, 60), 330), 'u': ((.5, .8, -.45), (0, 20, 30), 300),
     'mq': ((-.62, .78, .10), (-50, 80, 60), 130), 'ms': ((1, .25, .05), (60, 20, 40), 140), 'mf': ((.2, 1, .05), (0, 100, 70), 150), 'mt': ((.5, .6, .75), (30, 60, 130), 150), 'mb': ((.5, -.9, .25), (30, -100, 60), 150), 'mj': ((.75, .65, -.1), (50, 60, -30), 140)}
def run(m, mode, opt):
    clay = mode == 'clay'; d, j = m.load(not clay); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; pcs = j['pieces']; mats = np.array(['shade' if p['mat'] == 'shade' else 'main' for p in pcs]); sz = int(opt.get('px', 620)); shades = {}
    for ma in ('main', 'shade'):
        k = (mats == ma)[d['piece']]
        if not k.any(): continue
        P, N = d['P'][k], d['N'][k]; n = len(P); me = bpy.data.meshes.new(ma); me.vertices.add(3 * n); me.vertices.foreach_set('co', P.astype('f').ravel()); me.loops.add(3 * n); me.loops.foreach_set('vertex_index', np.arange(3 * n, dtype='i4')); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, 3 * n, 3, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(n, bool))
        if not clay and ma == 'main': l = me.uv_layers.new(name='UVMap'); u = d['UV'][k].reshape(-1, 2).copy(); u[:, 1] = 1 - u[:, 1]; l.data.foreach_set('uv', u.astype('f').ravel())
        me.update(); me.normals_split_custom_set(N.reshape(-1, 3).astype('f').tolist()); o = bpy.data.objects.new(ma, me); S.collection.objects.link(o); mt = bpy.data.materials.new(ma); mt.use_nodes = True; me.materials.append(mt); nt = mt.node_tree; I = nt.nodes['Principled BSDF'].inputs; Lk = nt.links.new
        if ma == 'shade': I['Base Color'].default_value = (.42, .24, .17, 1); I['Roughness'].default_value = .5; continue
        if clay:
            pal = {'cloth': (.30, .31, .25), 'knit': (.10, .10, .11), 'webbing': (.20, .19, .14), 'velcro': (.13, .14, .11), 'foam': (.06, .06, .06), 'lens': (.02, .03, .05), 'coat': (.25, .27, .22), 'steel_dark': (.3, .3, .3)}; at = me.color_attributes.new('c', 'FLOAT_COLOR', 'CORNER'); cc = np.array([(*pal.get(p['mat'], (.12, .12, .13)), 1) for p in pcs], 'f')[d['piece'][k]]; at.data.foreach_set('color', np.repeat(cc, 3, 0).ravel()); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; Lk(a.outputs[0], I['Base Color']); I['Roughness'].default_value = .5; continue
        lab = opt.get('res', '4k' if os.path.exists(f'{j["out"]}/tex/main/4k/color.webp') and 'quick' not in opt else '1k')
        def img(x, srgb=False):
            for q in (lab, '2k', '1k'):
                f = f'{j["out"]}/tex/main/{q}/{x}.webp'
                if os.path.exists(f): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); t.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return t
        c, nn, om = img('color', True), img('normal'), img('orm'); sp = nt.nodes.new('ShaderNodeSeparateColor'); Lk(om.outputs[0], sp.inputs[0]); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'UVMap'; Lk(nn.outputs[0], nm.inputs['Color']); Lk(nm.outputs[0], I['Normal']); Lk(sp.outputs[1], I['Roughness']); Lk(sp.outputs[2], I['Metallic']); Lk(c.outputs[0], I['Base Color'])
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(HDR + 'belfast_sunset_puresky.hdr'); bg = w.node_tree.nodes['Background']; w.node_tree.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .8
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.4; l.angle = .03; l.color = (1, .9, .78); s = bpy.data.objects.new('s', l); s.rotation_euler = (math.radians(50), math.radians(12), math.radians(150)); S.collection.objects.link(s); l2 = bpy.data.lights.new('r', 'SUN'); l2.energy = 1.2; l2.color = (.7, .82, 1); s2 = bpy.data.objects.new('r', l2); s2.rotation_euler = (math.radians(62), 0, math.radians(-40)); S.collection.objects.link(s2)
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cd.clip_start = 1; cd.clip_end = 1e5; S.render.engine = 'CYCLES'; S.cycles.samples = int(opt.get('spp', 14)); S.cycles.use_denoising = True; S.cycles.max_bounces = 3; S.render.resolution_x = S.render.resolution_y = sz; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.threads_mode = 'FIXED'; S.render.threads = 4
    names = opt.get('views', 'q,s,b,f').split(','); ims = []
    for v in names:
        dr, tg, size = V[v]; dr = Vector(dr).normalized(); dist = size / 2 / math.tan(math.radians(11)); cam.location = Vector(tg) + dr * dist; cam.rotation_euler = (-dr).to_track_quat('-Z', 'Y').to_euler(); cd.angle = math.radians(22); f = f'{m.work}/_{v}.png'; S.render.filepath = f; bpy.ops.render.render(write_still=True); ims.append(Image.open(f).convert('RGB'))
    c = min(int(opt.get('cols', 3)), len(ims)); sh = Image.new('RGB', (sz * c, sz * math.ceil(len(ims) / c))); [sh.paste(x, (i % c * sz, i // c * sz)) for i, x in enumerate(ims)]; f = f'{m.work}/{mode}.png'; sh.save(f); print(f)
