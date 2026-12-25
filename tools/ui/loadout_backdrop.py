"""Backdrop and reflection panorama for the loadout screen: an armourer's bench in the salt works, rendered with Cycles.

python -I tools/ui/loadout_backdrop.py <project> <props> <out> [--mode view|pano] [--size 2560x1440] [--spp 64] [--band i/n]
  props   folder with the Poly Haven props (Lantern_01, adjustable_wrench, Megaphone_01)
  --band  renders one horizontal strip of the picture, so a big picture can be made in short steps; join with loadout_backdrop_pack.py
The weapon hangs at (0, 0, 1.32). The game camera stands 2 m in front of it (-Y) and looks at +Y; three.js x, y, z = Blender x, z, -y.
"""
import bpy, sys, os, math, random
from mathutils import Vector

argv = sys.argv[1:]
project, props, out = argv[:3]
opt = {argv[i][2:]: argv[i + 1] for i in range(3, len(argv), 2)}
mode, (W, H), spp = opt.get('mode', 'view'), map(int, opt.get('size', '1280x720').split('x')), int(opt.get('spp', 32))
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
images = {}

def image(path, data):
    key = (path, data)
    if key not in images:
        im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; images[key] = im
    return images[key]

def material(name, tset=None, tile=1.0, tint=None, mix=0.0, metal=None, rough=1.0, bump=1.0, emit=None, power=0, stain=0, color=(0.5, 0.5, 0.5)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = power
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough if not tset else 0.5
    if metal is not None: b.inputs['Metallic'].default_value = metal
    if not tset: return m
    co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / tile,) * 3
    mp.inputs['Location'].default_value = [random.random() for _ in range(3)]; nt.links.new(co.outputs['Object'], mp.inputs[0])
    def tex(kind, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = image(f'{project}/public/textures/{tset}/{kind}.webp', data); n.projection = 'BOX'; n.projection_blend = 0.15; nt.links.new(mp.outputs[0], n.inputs[0]); return n
    col, orm, nor = tex('color', False), tex('orm', True), tex('normal', True); src = col.outputs[0]
    if tint:
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*tint, 1); nt.links.new(src, mx.inputs[6]); src = mx.outputs[2]
    if stain:  # damp patches, soot and rust bleeding, larger than the scan repeats
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = 0.62; mp2 = nt.nodes.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (1, 1, 0.45); nt.links.new(co.outputs['Object'], mp2.inputs[0]); nt.links.new(mp2.outputs[0], n.inputs['Vector'])
        cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position, cr.color_ramp.elements[0].color = 0.40, (0.16, 0.12, 0.09, 1); cr.color_ramp.elements[1].position, cr.color_ramp.elements[1].color = 0.60, (1, 1, 1, 1); nt.links.new(n.outputs['Fac'], cr.inputs[0])
        ms = nt.nodes.new('ShaderNodeMix'); ms.data_type = 'RGBA'; ms.blend_type = 'MULTIPLY'; ms.inputs[0].default_value = stain; nt.links.new(src, ms.inputs[6]); nt.links.new(cr.outputs[0], ms.inputs[7]); src = ms.outputs[2]
    nt.links.new(src, b.inputs['Base Color'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(orm.outputs[0], sp.inputs[0]); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = rough; nt.links.new(sp.outputs[1], mu.inputs[0]); nt.links.new(mu.outputs[0], b.inputs['Roughness'])
    if metal is None: nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = bump; nt.links.new(nor.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    return m

M = dict(
    wall=material('wall', 'Plaster002', 2.2, tint=(0.17, 0.33, 0.32), metal=0, stain=0.75), low=material('low', 'Plaster007', 2.0, tint=(0.5, 0.5, 0.46), metal=0, stain=0.8),
    room=material('room', 'Concrete034', 3, tint=(0.55, 0.55, 0.55), metal=0), floor=material('floor', 'Concrete047A', 3, tint=(0.6, 0.6, 0.6), metal=0, rough=0.6),
    top=material('top', 'Wood095', 1.4, tint=(0.42, 0.37, 0.33), metal=0, rough=0.6, stain=0.5), steel=material('steel', 'Metal049A', 0.8, tint=(0.5, 0.52, 0.53), metal=1), rust=material('rust', 'Metal055A', 0.9),
    olive=material('olive', 'Metal063', 0.7, tint=(0.19, 0.21, 0.15), metal=0.2, stain=0.5), teal=material('teal', 'Metal063', 0.7, tint=(0.07, 0.3, 0.28), metal=0.2), ochre=material('ochre', 'Metal063', 0.7, tint=(0.42, 0.13, 0.04), metal=0.2, stain=0.5),
    dark=material('dark', 'Metal063', 0.6, tint=(0.09, 0.1, 0.1), metal=0.3), crate=material('crate', 'Wood092', 0.9, tint=(0.5, 0.42, 0.34), metal=0, stain=0.6),
    brass=material('brass', color=(0.75, 0.48, 0.17), metal=1, rough=0.22), copper=material('copper', color=(0.7, 0.3, 0.16), metal=1, rough=0.3), chrome=material('chrome', color=(0.7, 0.72, 0.73), metal=1, rough=0.16),
    paper=material('paper', color=(0.3, 0.28, 0.23), metal=0, rough=0.9), mat=material('mat', color=(0.02, 0.045, 0.045), metal=0, rough=0.7),
    tube=material('tube', emit=(1.0, 0.93, 0.82), power=15), glow=material('glow', emit=(1.0, 0.5, 0.17), power=160), sky=material('sky', emit=(0.62, 0.8, 1.0), power=5), led=material('led', emit=(0.1, 1.0, 0.75), power=45), warn=material('warn', emit=(1.0, 0.16, 0.03), power=40),
)

def finish(o, mat, bevel):
    o.data.materials.append(M[mat])
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    if bevel: o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return o
def box(mat, size, at, rot=(0, 0, 0), bevel=0.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=rot); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return finish(o, mat, bevel)
def rod(mat, r, a, b, seg=32, r2=None, bevel=0.0):
    a, b = Vector(a), Vector(b); d = b - a; bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + b) / 2, rotation=d.to_track_quat('Z', 'Y').to_euler()); return finish(bpy.context.object, mat, bevel)
def ring(mat, R, r, at, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=14, location=at, rotation=rot); return finish(bpy.context.object, mat, 0)
def prop(name, at, turn=0.0, size=1.0, tilt=(0, 0)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{props}/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in before]
    e = bpy.data.objects.new(name, None); scene.collection.objects.link(e)
    for o in new:
        if o.parent is None: o.parent = e
    e.location = at; e.rotation_euler = (tilt[0], tilt[1], turn); e.scale = (size,) * 3; return e

# Room: 7 x 6 m, 3.1 m high. Back wall at y = 1.55.
box('wall', (7, 0.1, 2.05), (0, 1.6, 2.125), bevel=0); box('low', (7, 0.1, 1.1), (0, 1.6, 0.55), bevel=0); box('dark', (7, 0.03, 0.035), (0, 1.545, 1.1), bevel=0.006)
box('room', (7, 0.1, 3.1), (0, -4.4, 1.55), bevel=0); box('floor', (7, 6.1, 0.1), (0, -1.4, -0.05), bevel=0); box('room', (7, 6.1, 0.1), (0, -1.4, 3.15), bevel=0)
# Right wall with an open gate, left wall with a high industrial window.
box('room', (0.1, 3.9, 3.1), (3.5, -2.45, 1.55), bevel=0); box('room', (0.1, 0.55, 3.1), (3.5, 1.3, 1.55), bevel=0); box('room', (0.1, 1.6, 0.8), (3.5, 0.3, 2.75), bevel=0)
box('room', (0.1, 6.1, 1.0), (-3.5, -1.4, 0.5), bevel=0); box('room', (0.1, 6.1, 0.35), (-3.5, -1.4, 2.95), bevel=0); box('room', (0.1, 0.5, 3.1), (-3.5, 1.3, 1.55), bevel=0); box('room', (0.1, 2.4, 3.1), (-3.5, -3.2, 1.55), bevel=0)
for i in range(7): box('dark', (0.06, 0.035, 1.8), (-3.5, -2.0 + i * 0.51, 1.9), bevel=0.004)
for z in (1.0, 1.55, 2.12, 2.72): box('dark', (0.06, 3.1, 0.035), (-3.5, -0.47, z), bevel=0.004)

# Bench.
box('top', (4.6, 0.82, 0.055), (0.0, 1.13, 0.90), bevel=0.006); box('steel', (4.6, 0.03, 0.09), (0.0, 0.71, 0.885), bevel=0.006)
for x in (-2.2, -0.75, 0.75, 2.2): box('dark', (0.06, 0.06, 0.87), (x, 0.8, 0.435))
box('dark', (4.4, 0.6, 0.03), (0, 1.15, 0.3))
B = 0.9275
box('mat', (0.95, 0.5, 0.006), (0.05, 1.02, B + 0.003), bevel=0.002)

def ammo_box(mat, at, turn=0, s=1.0):
    w, d, h = 0.16 * s, 0.30 * s, 0.18 * s; e = bpy.data.objects.new('ammo', None); scene.collection.objects.link(e)
    parts = [box(mat, (d, w, h), (0, 0, h / 2), bevel=0.008), box(mat, (d * 1.04, w * 1.07, h * 0.16), (0, 0, h * 0.98), bevel=0.007), box('steel', (0.012, w * 0.4, h * 0.45), (d * 0.53, 0, h * 0.75), bevel=0.003), box('paper', (d * 0.42, 0.002, h * 0.34), (-d * 0.12, -w / 2 - 0.001, h * 0.42), bevel=0)]
    parts += [rod('dark', 0.005, (-d * 0.25, 0, h * 1.16), (d * 0.25, 0, h * 1.16)), rod('dark', 0.005, (-d * 0.25, 0, h * 1.16), (-d * 0.3, 0, h * 1.04)), rod('dark', 0.005, (d * 0.25, 0, h * 1.16), (d * 0.3, 0, h * 1.04))]
    for i in range(3): parts.append(box(mat, (d * 0.9, 0.006, 0.006), (0, -w / 2 - 0.002, h * (0.2 + 0.26 * i)), bevel=0.002))
    for p in parts: p.parent = e
    e.location = at; e.rotation_euler = (0, 0, turn)
ammo_box('olive', (-1.12, 1.25, B), 0.18, 1.25); ammo_box('olive', (-1.08, 1.27, B + 0.245), -0.1, 1.15); ammo_box('teal', (-1.62, 1.2, B), -0.25, 1.3); ammo_box('ochre', (1.02, 1.3, B), -0.12, 1.2); ammo_box('olive', (1.5, 1.27, B), 0.1, 1.3); ammo_box('teal', (1.45, 1.28, B + 0.255), 0.3, 1.05)

prop('Lantern_01', (-0.72, 1.18, B), 0.5, 1.0); rod('glow', 0.012, (-0.72, 1.18, B + 0.11), (-0.72, 1.18, B + 0.165))
prop('adjustable_wrench', (0.28, 0.95, B + 0.012), 0.6, 1.0)
# Cartridges standing in rows and a few lying around.
def cartridge(x, y, z=B, r=0.0058, h=0.045):
    rod('brass', r, (x, y, z), (x, y, z + h * 0.72)); rod('brass', r, (x, y, z + h * 0.72), (x, y, z + h * 0.8), r2=r * 0.62); rod('copper', r * 0.6, (x, y, z + h * 0.8), (x, y, z + h * 1.12), r2=r * 0.12)
for i in range(9):
    for j in range(3): cartridge(-0.40 + i * 0.0165, 1.06 + j * 0.018)
for i in range(7):
    x, y, a = random.uniform(-0.2, 0.2), random.uniform(0.86, 1.1), random.uniform(0, 6.3); rod('brass', 0.0058, (x, y, B + 0.012), (x + 0.034 * math.cos(a), y + 0.034 * math.sin(a), B + 0.012))
# Vice.
vx = -0.05; box('teal', (0.13, 0.17, 0.05), (vx, 1.33, B + 0.025), bevel=0.012); box('teal', (0.09, 0.13, 0.1), (vx, 1.34, B + 0.09), bevel=0.016); box('teal', (0.15, 0.045, 0.085), (vx, 1.30, B + 0.165), bevel=0.01); box('teal', (0.15, 0.04, 0.085), (vx, 1.225, B + 0.165), bevel=0.01); box('steel', (0.155, 0.012, 0.03), (vx, 1.271, B + 0.195), bevel=0.002)
rod('chrome', 0.012, (vx, 1.05, B + 0.12), (vx, 1.3, B + 0.12)); rod('chrome', 0.006, (vx - 0.09, 1.06, B + 0.15), (vx + 0.09, 1.06, B + 0.09))
# Tins with brushes and screwdrivers.
for x, y, mat, r in ((0.42, 1.36, 'steel', 0.045), (-0.32, 1.38, 'ochre', 0.05)):
    rod(mat, r, (x, y, B), (x, y, B + 0.12)); ring('steel', r, 0.003, (x, y, B + 0.12))
    for i in range(6):
        a, k = random.uniform(0, 6.3), r * 0.6; p = (x + k * math.cos(a), y + k * math.sin(a), B + 0.12); q = (x + 1.7 * k * math.cos(a), y + 1.7 * k * math.sin(a), B + random.uniform(0.2, 0.27)); rod(random.choice(['crate', 'dark', 'ochre', 'chrome']), 0.006, p, q)

# Tool rail with hanging spanners, shelf above, pipes, switch box.
box('steel', (1.7, 0.012, 0.05), (0.15, 1.535, 1.62), bevel=0.003)
for i in range(12):
    x = -0.6 + i * 0.135; s = 0.75 + 0.055 * (i % 7); L = 0.17 * s
    rod('dark', 0.004, (x, 1.53, 1.62), (x, 1.49, 1.63)); m = 'chrome' if i % 3 else 'dark'
    if i % 4 == 3: rod('ochre' if i % 8 == 3 else 'teal', 0.013, (x, 1.505, 1.60), (x, 1.505, 1.60 - L * 0.5), bevel=0.003); rod('chrome', 0.004, (x, 1.505, 1.60 - L * 0.5), (x, 1.505, 1.60 - L * 1.3))
    else: box(m, (0.016 * s, 0.007, L), (x, 1.507, 1.60 - L / 2), bevel=0.003); ring(m, 0.015 * s, 0.0055 * s, (x, 1.507, 1.605), (math.pi / 2, 0, 0)); ring(m, 0.018 * s, 0.0065 * s, (x, 1.507, 1.595 - L), (math.pi / 2, 0, 0))
box('crate', (3.4, 0.26, 0.032), (0.1, 1.42, 1.86), bevel=0.004)
for x in (-1.45, -0.5, 0.6, 1.6): box('dark', (0.03, 0.24, 0.025), (x, 1.42, 1.832)); rod('dark', 0.01, (x, 1.52, 1.68), (x, 1.32, 1.83))
S = 1.876; ammo_box('olive', (-1.15, 1.42, S), 0.05, 1.1); ammo_box('ochre', (-0.72, 1.42, S), -0.08, 1.0); box('crate', (0.42, 0.22, 0.2), (0.0, 1.42, S + 0.1)); ammo_box('teal', (0.52, 1.42, S), 0.1, 1.15); ammo_box('olive', (0.98, 1.42, S), 0.0, 1.05); prop('Megaphone_01', (1.4, 1.42, S), 2.4)
for z, m, r in ((1.27, 'rust', 0.026), (1.19, 'steel', 0.016)):
    rod(m, r, (-3.4, 1.5, z), (3.4, 1.5, z))
    for x in (-1.9, -0.55, 0.9, 2.1): rod(m, r * 1.45, (x - 0.03, 1.5, z), (x + 0.03, 1.5, z), bevel=0.004); box('dark', (0.02, 0.06, r * 3), (x + 0.2, 1.52, z), bevel=0.002)
box('dark', (0.24, 0.1, 0.34), (-1.62, 1.5, 1.58), bevel=0.012); rod('led', 0.008, (-1.67, 1.45, 1.68), (-1.67, 1.442, 1.68)); rod('warn', 0.008, (-1.62, 1.45, 1.68), (-1.62, 1.442, 1.68)); rod('ochre', 0.022, (-1.59, 1.45, 1.55), (-1.59, 1.42, 1.55), bevel=0.004)
for x in (2.05, 2.62): box('teal', (0.54, 0.45, 1.95), (x, 1.3, 0.98), bevel=0.01); box('dark', (0.02, 0.02, 0.16), (x - 0.18, 1.06, 1.15)); [box('dark', (0.26, 0.004, 0.012), (x, 1.073, 1.62 + 0.04 * k), bevel=0) for k in range(5)]

# Practical lights are the studio lights: they give the weapon its long, clean highlights.
for y in (-0.35, -2.1): box('steel', (1.9, 0.16, 0.06), (0.0 if y > -1 else 0.6, y, 2.78)); [rod('tube', 0.018, ((0.0 if y > -1 else 0.6) - 0.88, y + s, 2.735), ((0.0 if y > -1 else 0.6) + 0.88, y + s, 2.735)) for s in (-0.045, 0.045)]
def area(at, look, sx, sy, power, color, visible=False):
    l = bpy.data.lights.new('area', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, power, color; o = bpy.data.objects.new('area', l); scene.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o
box('sky', (0.02, 3.4, 2.1), (-3.75, -0.45, 1.9), bevel=0); box('sky', (0.02, 1.6, 2.4), (3.75, 0.3, 1.2), bevel=0)
area((-3.4, -0.45, 1.9), (0, 0.4, 1.2), 3.0, 1.7, 26, (0.66, 0.83, 1.0)); area((3.35, 0.3, 1.2), (0, 0.3, 1.2), 1.5, 2.2, 18, (0.7, 0.86, 1.0))
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy, sun.angle, sun.color = 26, 0.012, (1.0, 0.62, 0.32); so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
so.rotation_euler = Vector((3.0, 2.3, -1.0)).to_track_quat('-Z', 'Y').to_euler()   # through the window onto the back wall
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.materials and o.data.materials[0] == M['sky']: o.visible_shadow = False
pl = bpy.data.lights.new('flame', 'POINT'); pl.energy, pl.color, pl.shadow_soft_size = 7, (1.0, 0.5, 0.18), 0.02; po = bpy.data.objects.new('flame', pl); scene.collection.objects.link(po); po.location = (-0.72, 1.18, B + 0.15)
scene.world = bpy.data.worlds.new('w'); scene.world.color = (0.01, 0.013, 0.015)

cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co); scene.camera = co
if mode == 'pano':
    cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; co.location = (0, 0, 1.32); co.rotation_euler = (math.pi / 2, 0, -math.pi / 2)   # picture centre = +X, as three.js expects
else:
    co.location = (0, -2.0, 1.36); co.rotation_euler = (math.pi / 2 - 0.012, 0, 0); cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(27); cam.clip_start = 0.01
    cam.dof.use_dof = True; cam.dof.focus_distance = 2.1; cam.dof.aperture_fstop = 0.85; cam.dof.aperture_blades = 9; cam.dof.aperture_rotation = 0.3

r = scene.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.threads_mode = 'FIXED'; r.threads = 3
c = scene.cycles; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
if 'band' in opt:
    i, n = map(int, opt['band'].split('/')); pad = 24 / H; r.use_border = True; r.use_crop_to_border = False; r.border_min_y, r.border_max_y = max(0, i / n - pad), min(1, (i + 1) / n + pad); out = out.replace('.exr', f'.{i}.exr')
r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.filepath = out; scene.view_settings.view_transform = 'Raw'
bpy.ops.render.render(write_still=True)
print('written', out)
