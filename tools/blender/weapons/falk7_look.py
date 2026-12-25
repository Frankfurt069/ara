"""Preview renders with Cycles.  python -I falk7_look.py <blend|glb> <outDir> <views,comma> [--size WxH] [--spp N] [--hide a,b] [--show att] [--clay]"""
import bpy, sys, math, os, time
from mathutils import Vector
a = sys.argv[1:]; src, out, views = a[0], a[1], a[2].split(','); opt = lambda k, d: a[a.index(k) + 1] if k in a else d
size = [int(v) for v in opt('--size', '1500x750').split('x')]; spp = int(opt('--spp', '24')); show = opt('--show', '').split(','); hide = opt('--hide', '').split(',')
glb = src.endswith('.glb'); k = 1 if glb else 1000
if glb: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
else: bpy.ops.wm.open_mainfile(filepath=src)
S = bpy.context.scene; clay = '--clay' in a
if clay:
    m = bpy.data.materials.new('clay'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; at = N.new('ShaderNodeAttribute'); at.attribute_name = 'info'; se = N.new('ShaderNodeSeparateColor'); r = N.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
    cols = [(.05, .055, .06), (.03, .03, .032), (.32, .25, .17), (.30, .235, .16), (.02, .02, .021), (.012, .012, .012), (.5, .5, .5), (.6, .4, .15), (.6, .25, .12), (.018, .019, .021), (.004, .004, .004), (.02, .25, .25)]
    e = r.color_ramp.elements
    for i, c in enumerate(cols): el = e[i] if i < 2 else e.new(i / 16 - 0.01); el.position = max(0, i / 16 - 0.01); el.color = (*c, 1)
    L.new(at.outputs['Color'], se.inputs['Color']); L.new(se.outputs['Red'], r.inputs['Fac']); L.new(r.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.42; b.inputs['Metallic'].default_value = 0.3
    for o in bpy.data.objects:
        if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(m)
for o in bpy.data.objects:
    if (o.name.startswith('att_') and o.name[4:] not in show) or o.name in hide: o.hide_render = True
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(opt('--hdri', '/tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven/hdris/belfast_sunset_puresky.hdr')); w.node_tree.links.new(e.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = float(opt('--env', '0.8'))
sd = bpy.data.lights.new('s', 'SUN'); sd.energy = 4; sd.angle = 0.02; sd.color = (1, .87, .7); so = bpy.data.objects.new('s', sd); S.collection.objects.link(so); so.rotation_euler = Vector((0.75, 0.35, -0.8)).to_track_quat('-Z', 'Y').to_euler()
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; c.clip_start = 0.005 * k; c.clip_end = 100 * k
S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.render.resolution_x, S.render.resolution_y = size; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.film_transparent = False; S.render.threads_mode = 'FIXED'; S.render.threads = 4
def cam(p, t, f, ortho=0):
    co.location = Vector(p) * k / 1000; co.rotation_euler = ((Vector(t) - Vector(p))).to_track_quat('-Z', 'Y').to_euler(); c.type = 'ORTHO' if ortho else 'PERSP'; c.ortho_scale = ortho * k / 1000; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(f)
V = {'left': ((-1500, 165, 40), (0, 165, 20), 1, 920), 'right': ((1500, 165, 40), (0, 165, 20), 1, 920), 'fp': ((-105, -310, 155), (-105 + 0.03 * 1000, 690, 155), 52), 'ads': ((0, -100, 145), (0, 900, 145), 42), 'rear': ((-230, -190, 260), (0, 90, 70), 40), 'recv': ((-330, 40, 190), (0, 60, 70), 34), 'recvr': ((330, 150, 170), (0, 60, 60), 34), 'front': ((-330, 760, 210), (0, 430, 70), 34), 'optic': ((-130, -60, 210), (0, 70, 130), 38), 'mag': ((-300, 260, -60), (0, 120, -40), 40), 'stock': ((-330, -330, 190), (0, -150, 40), 40), 'under': ((-250, 420, -260), (0, 250, 40), 45)}
for v in views:
    t = time.time(); q = V[v]; cam(*q); S.render.filepath = f'{out}/{v}.png'; bpy.ops.render.render(write_still=True); print(v, f'{time.time() - t:.0f}s', flush=True)
