"""Pictures with Cycles from the finished GLB (geometry before compression) and texture files, lit by a CC0 sky.
look[:views]  stills   turn[:frames]  turntable as one sheet and an animated WebP   clay  shape only, right after `mesh`
Options: --size 1600x900 --spp 48 --finish sand --file parts/lang --hdri <file> --lens 50 --views name;name or own views  x,y,z>tx,ty,tz>angle"""
import bpy, math, os, time, json
import numpy as np
from mathutils import Vector
from PIL import Image
from .model import SPECIAL
HDR = '/tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven/hdris/'
def views(lo, hi):
    c = (lo + hi) / 2; s = hi - lo; L = s[1]; fit = lambda w, h, a: max(h / 2, w / 2 * 9 / 16) / math.tan(math.radians(a / 2)) * 1.12; d = fit(L, s[2], 24)
    V = {'left': (c + Vector((-d, 0, d * 0.10)), c, 24), 'right': (c + Vector((d, 0, d * 0.10)), c, 24), 'top': (c + Vector((-0.12, 0, 0.99)) * max(d, fit(L, s[0], 24)), c, 24), 'under': (c + Vector((-0.45, 0, -0.85)) * max(d, fit(L, s[0], 24)), c, 24), 'rear': (c + Vector((-0.62, -0.9, 0.55)).normalized() * d * 0.85, c, 24), 'front': (c + Vector((-0.7, 0.85, 0.35)).normalized() * d * 0.78, c, 24), 'hero': (c + Vector((-0.9, -0.38, 0.32)).normalized() * d * 1.0, c, 24)}
    V['fp'] = (Vector((-105, -330, 150)), Vector((-75, 670, 95)), 50); q = min(L * 0.30, 130); V['macro'] = (Vector((lo.x, 0, c.z + s[2] * 0.12)) + Vector((-q * 2.2, -q * 0.9, q * 0.9)), Vector((0, c.y - L * 0.16, c.z + s[2] * 0.12)), 24); V['macror'] = (Vector((hi.x, 0, c.z)) + Vector((q * 2.2, -q * 0.9, q * 0.9)), Vector((0, c.y - L * 0.16, c.z + s[2] * 0.12)), 24); return V
def run(m, mode, arg, opt):
    clay = mode == 'clay'; d, j = m.load(not clay); name = opt.get('file', j['id']); fin = opt.get('finish', 'werk'); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; pcs = j['pieces']; mine = np.array([p['file'] == name for p in pcs]); hide = str(opt.get('hide', '')).split(','); mine &= np.array([p['node'] not in hide for p in pcs]); mats = [p['mat'] if p['mat'] in SPECIAL else j['set'] for p in pcs]; allp = d['P'][mine[d['piece']]].reshape(-1, 3); lo, hi = Vector(allp.min(0)), Vector(allp.max(0))
    for ma in sorted(set(mats)):
        k = np.array([x == ma for x in mats])[d['piece']] & mine[d['piece']]
        if not k.any(): continue
        P, N = d['P'][k], d['N'][k]; n = len(P); me = bpy.data.meshes.new(ma); q = np.round(P.reshape(-1, 3), 4); u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); me.vertices.add(len(u)); me.vertices.foreach_set('co', u.astype('f').ravel()); me.loops.add(3 * n); me.loops.foreach_set('vertex_index', inv.astype('i4')); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, 3 * n, 3, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(n, bool))
        if not clay: l = me.uv_layers.new(name='UVMap'); uv = d['UV'][k].reshape(-1, 2).copy(); uv[:, 1] = 1 - uv[:, 1]; l.data.foreach_set('uv', uv.astype('f').ravel())
        me.update(); me.normals_split_custom_set(N.reshape(-1, 3).astype('f').tolist()); o = bpy.data.objects.new(ma, me); S.collection.objects.link(o); mt = bpy.data.materials.new(ma); mt.use_nodes = True; me.materials.append(mt); nt = mt.node_tree; b = nt.nodes['Principled BSDF']; I = b.inputs; Lk = nt.links.new
        if ma == 'glass': I['Base Color'].default_value = (.05, .12, .13, 1); I['Roughness'].default_value = 0.02; I['Alpha'].default_value = 0.25; I['Coat Weight'].default_value = 1; continue
        if ma in SPECIAL: I['Base Color'].default_value = (.01, .01, .01, 1); I['Emission Color'].default_value = (1, .05, .02, 1); I['Emission Strength'].default_value = 0 if ma in ('shade', 'reticle') else 6; continue
        if clay: I['Base Color'].default_value = (.32, .31, .29, 1); I['Roughness'].default_value = 0.36; I['Metallic'].default_value = 0.25; bv = nt.nodes.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = 0.15; Lk(bv.outputs[0], I['Normal']); continue
        lab = {4096: '4k', 2048: '2k', 1024: '1k'}[j['size']]
        def img(x, srgb=False):
            for l in (lab, '2k', '1k'):
                for t in ([f'.{fin}'] if fin != 'werk' else []) + ['']:
                    f = f'{j["out"]}/tex/{j["set"]}/{l}/{x}{t}.webp'
                    if os.path.exists(f): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); t.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return t
            raise SystemExit(f'no {x} picture; run paint first')
        c, nn, om = img('color', True), img('normal'), img('orm'); sp = nt.nodes.new('ShaderNodeSeparateColor'); Lk(om.outputs[0], sp.inputs[0]); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'UVMap'; Lk(nn.outputs[0], nm.inputs['Color']); Lk(nm.outputs[0], I['Normal']); Lk(sp.outputs[1], I['Roughness']); Lk(sp.outputs[2], I['Metallic']); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 0.45; Lk(c.outputs[0], mx.inputs[6]); Lk(sp.outputs[0], mx.inputs[7]); Lk(mx.outputs[2], I['Base Color'])
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(opt.get('hdri', HDR + 'belfast_sunset_puresky.hdr')); bg = w.node_tree.nodes['Background']; Lk = w.node_tree.links.new; Lk(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = float(opt.get('env', 1.0)); lp = w.node_tree.nodes.new('ShaderNodeLightPath'); b2 = w.node_tree.nodes.new('ShaderNodeBackground'); b2.inputs[0].default_value = (.035, .038, .042, 1); ms = w.node_tree.nodes.new('ShaderNodeMixShader'); Lk(lp.outputs[0], ms.inputs[0]); Lk(bg.outputs[0], ms.inputs[1]); Lk(b2.outputs[0], ms.inputs[2]); Lk(ms.outputs[0], w.node_tree.nodes['World Output'].inputs[0])
    R = max(hi - lo); mid = (lo + hi) / 2
    def area(pos, size, power, col): l = bpy.data.lights.new('a', 'AREA'); l.size = size * R; l.energy = power * R * R * 12; l.color = col; o = bpy.data.objects.new('a', l); o.location = mid + Vector(pos) * R; o.rotation_euler = (mid - o.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    area((-1.1, -0.5, 1.5), 0.9, 1.3, (1, .93, .84)); area((1.4, 0.7, 0.9), 0.35, 0.9, (1, .8, .62)); area((-0.9, 1.4, -0.3), 0.6, 0.35, (.7, .84, 1))
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); S.collection.objects.link(cam); S.camera = cam; cd.clip_start = 1; cd.clip_end = 1e5; size = [int(x) for x in str(opt.get('size', '1600x900')).split('x')]
    S.render.engine = 'CYCLES'; S.cycles.samples = int(opt.get('spp', 40)); S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.render.resolution_x, S.render.resolution_y = size; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.threads_mode = 'FIXED'; S.render.threads = 4; out = f'{m.work}/look'; os.makedirs(out, exist_ok=True); tail = ('' if name == j['id'] else '-' + name.replace('/', '-')) + ('' if fin == 'werk' else '-' + fin)
    def shot(p, t, a, f): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(a); S.render.filepath = f; t0 = time.time(); bpy.ops.render.render(write_still=True); print(f, f'{time.time() - t0:.0f} s', flush=True)
    V = views(lo, hi)
    if mode == 'turn':
        n = int(arg or 12); S.render.resolution_x, S.render.resolution_y = 960, 540; S.cycles.samples = int(opt.get('spp', 16)); fr = []; h = (V['left'][0] - V['left'][1]).length * 1.05
        for i in range(n): a = 2 * math.pi * i / n; shot(mid + Vector((-math.cos(a) * h, -math.sin(a) * h, h * 0.28)), mid, 24, f'{out}/t{i:02}.png'); fr.append(Image.open(f'{out}/t{i:02}.png').convert('RGB'))
        c = 4; sh = Image.new('RGB', (480 * c, 270 * math.ceil(n / c))); [sh.paste(x.resize((480, 270), Image.LANCZOS), (i % c * 480, i // c * 270)) for i, x in enumerate(fr)]; sh.save(f'{out}/turn{tail}.png'); fr[0].save(f'{out}/turn{tail}.webp', save_all=True, append_images=fr[1:], duration=120, loop=0, quality=80); print(f'{out}/turn{tail}.png'); return
    for v in str(opt.get('views', arg or ('hero,rear' if not clay else 'left,hero'))).replace(';', ',' if '>' not in str(opt.get('views', '')) else ';').split(';' if '>' in str(opt.get('views', '')) else ','):
        if '>' in v: a, b, c = v.split('>'); shot(Vector([float(x) for x in a.split(',')]), Vector([float(x) for x in b.split(',')]), float(c), f'{out}/own{abs(hash(v)) % 1000}{tail}.png')
        else: shot(*V[v], f'{out}/{"clay-" if clay else ""}{v}{tail}.png')
