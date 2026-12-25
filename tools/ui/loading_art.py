"""Key art of the loading screen: the yard of the salt works after rain, low sun behind the salt heap. Rendered with Cycles.

python -I tools/ui/loading_art.py <project> <scene.blend> [--soldier posed.glb] [--at x,y,degrees]
  loading_art_render.py renders the scene in strips, loading_art_pack.py joins, denoises, grades and writes WebP
  --soldier  posed figure as GLB in metres, standing on the origin and facing -Z (tools/ui/loading_soldier.mjs writes it)
Blender axes: +X right, +Y away from the camera, +Z up. All surfaces use the game's own PBR sets in public/textures.
"""
import bpy, bmesh, os, sys, math, random
import numpy as np
from mathutils import Vector, Matrix, Euler, noise

argv = sys.argv[1:]; project, out = argv[:2]
opt = {argv[i][2:]: argv[i + 1] for i in range(2, len(argv), 2)}
W, H = 3840, 1648; random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
SUN = math.radians(7.5)  # azimuth to the right of the view axis (+Y)
SUN_EL = math.radians(8.5)

# ---------------------------------------------------------------- materials
images = {}
def image(path, data):
    if (path, data) not in images:
        im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; images[path, data] = im
    return images[path, data]
class Nodes:
    def __init__(self, name): self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.b = self.t.nodes['Principled BSDF']
    def n(self, kind, **kw):
        x = self.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def link(self, a, b): self.t.links.new(a, b); return b
    def math(self, op, a, b=0.0, clamp=False):
        x = self.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: self.link(v, x.inputs[i])
        return x.outputs[0]
    def mix(self, a, b, f, blend='MIX'):
        x = self.n('Mix', data_type='RGBA', blend_type=blend)
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            elif isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: self.link(v, x.inputs[i])
        return x.outputs[2]
    def noise(self, scale, detail=8, rough=0.6, stretch=(1, 1, 1), lo=0.4, hi=0.6, space='Object'):
        co = self.n('TexCoord'); mp = self.n('Mapping'); mp.inputs['Scale'].default_value = stretch; x = self.n('TexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough
        self.link(co.outputs[space], mp.inputs[0]); self.link(mp.outputs[0], x.inputs['Vector']); r = self.n('MapRange', clamp=True, interpolation_type='SMOOTHSTEP'); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; self.link(x.outputs[0], r.inputs[0]); return r.outputs[0]
def pbr(name, tset, tile, tint=None, metal=None, rough=1.0, bump=1.0, grime=0.0, streak=0.0, sss=0.0, wet=False, gain=1.0):
    k = Nodes(name); co = k.n('TexCoord'); mp = k.n('Mapping'); mp.inputs['Scale'].default_value = (1 / tile,) * 3; k.link(co.outputs['Object'], mp.inputs[0])
    def tex(kind, data):
        x = k.n('TexImage', projection='BOX', projection_blend=0.12, interpolation='Cubic'); x.image = image(f'{project}/public/textures/{tset}/{kind}.webp', data); k.link(mp.outputs[0], x.inputs[0]); return x.outputs[0]
    col, orm, nor = tex('color', False), tex('orm', True), tex('normal', True); sp = k.n('SeparateColor'); k.link(orm, sp.inputs[0])
    if tint: col = k.mix(col, tuple(c * gain for c in tint), 1.0, 'MULTIPLY')
    ro = k.math('MULTIPLY', sp.outputs[1], rough, True); strength = bump
    if grime: col = k.mix(col, k.mix(col, (0.16, 0.12, 0.09), 1.0, 'MULTIPLY'), k.math('MULTIPLY', k.noise(0.9, stretch=(1, 1, 0.5)), grime))
    if streak:  # rain and rust running down
        col = k.mix(col, k.mix(col, (0.30, 0.17, 0.09), 1.0, 'MULTIPLY'), k.math('MULTIPLY', k.noise(2.4, stretch=(1, 1, 0.07), lo=0.48, hi=0.66), streak))
    nm = k.n('NormalMap'); nm.inputs[0].default_value = strength; k.link(nor, nm.inputs[1]); normal = nm.outputs[0]
    if wet:  # puddles in the low spots, damp round them
        base = k.noise(0.23, 5, 0.55, lo=0.0, hi=1.0); low = k.math('ADD', base, k.math('MULTIPLY', k.math('SUBTRACT', sp.outputs[1], 0.8), 0.10))
        def ramp(lo, hi):
            r = k.n('MapRange', clamp=True, interpolation_type='SMOOTHSTEP'); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; k.link(low, r.inputs[0]); return r.outputs[0]
        pool, damp = ramp(0.51, 0.545), ramp(0.22, 0.5)
        col = k.mix(col, k.mix(col, (0.42, 0.42, 0.44), 1.0, 'MULTIPLY'), damp); col = k.mix(col, k.mix(col, (0.45, 0.42, 0.38), 1.0, 'MULTIPLY'), pool)
        ro = k.math('SUBTRACT', ro, k.math('MULTIPLY', damp, 0.42), True); m1 = k.n('Mix', data_type='FLOAT'); k.link(pool, m1.inputs[0]); k.link(ro, m1.inputs[2]); m1.inputs[3].default_value = 0.025; ro = m1.outputs[0]
        flat = k.n('NewGeometry').outputs['Normal']; m2 = k.n('Mix', data_type='VECTOR'); k.link(pool, m2.inputs[0]); k.link(normal, m2.inputs[4]); k.link(flat, m2.inputs[5]); normal = m2.outputs[1]
    k.link(col, k.b.inputs['Base Color']); k.link(ro, k.b.inputs['Roughness']); k.link(normal, k.b.inputs['Normal'])
    if metal is None: k.link(sp.outputs[2], k.b.inputs['Metallic'])
    else: k.b.inputs['Metallic'].default_value = metal
    if sss: k.b.inputs['Subsurface Weight'].default_value = sss; k.b.inputs['Subsurface Radius'].default_value = (0.25, 0.2, 0.16); k.b.inputs['Subsurface Scale'].default_value = 0.35
    return k.m
def plain(name, color=(0.5,) * 3, rough=0.5, metal=0.0, emit=None, power=0.0):
    k = Nodes(name); k.b.inputs['Base Color'].default_value = (*color, 1); k.b.inputs['Roughness'].default_value = rough; k.b.inputs['Metallic'].default_value = metal
    if emit: k.b.inputs['Emission Color'].default_value = (*emit, 1); k.b.inputs['Emission Strength'].default_value = power
    return k.m
def lit_pane(name, power):  # dirty glass with a lamp somewhere behind it
    k = Nodes(name); k.b.inputs['Base Color'].default_value = (0.02, 0.025, 0.025, 1); k.b.inputs['Roughness'].default_value = 0.12
    k.b.inputs['Emission Color'].default_value = (1.0, 0.50, 0.19, 1); k.link(k.math('MULTIPLY', k.noise(0.7, 6, 0.65, lo=0.25, hi=0.8, space='Object'), power), k.b.inputs['Emission Strength']); return k.m

M = dict(
    ground=pbr('ground', 'Asphalt031', 2.4, wet=True, metal=0, tint=(0.8, 0.78, 0.76)), pad=pbr('pad', 'Concrete047A', 2.6, metal=0, tint=(0.62, 0.61, 0.58), rough=0.75, grime=0.7),
    brick=pbr('brick', 'Bricks097', 2.2, metal=0, tint=(0.75, 0.70, 0.66), grime=0.7, streak=0.6, rough=0.85), brick2=pbr('brick2', 'Bricks104', 2.6, metal=0, tint=(0.7, 0.66, 0.62), grime=0.6),
    concrete=pbr('concrete', 'Concrete034', 2.4, metal=0, tint=(0.72, 0.71, 0.68), grime=0.75, streak=0.7, rough=0.8), white=pbr('white', 'Plaster007', 2.0, metal=0, tint=(0.8, 0.8, 0.78), grime=0.6, streak=0.8),
    salt=pbr('salt', 'Ground054', 1.5, metal=0, sss=0.35, bump=0.7), steel=pbr('steel', 'Metal049A', 1.1, metal=0.7, tint=(0.33, 0.33, 0.33), rough=1.0, grime=0.5), rust=pbr('rust', 'Metal055A', 1.2, tint=(0.62, 0.52, 0.46)),
    teal=pbr('teal', 'Metal063', 1.6, metal=0.05, tint=(0.12, 0.60, 0.56), streak=0.95, grime=0.5, rough=0.8), ochre=pbr('ochre', 'Metal063', 1.6, metal=0.05, tint=(0.62, 0.25, 0.07), streak=0.95, grime=0.5, rough=0.8), roof=pbr('roof', 'Metal055A', 2.4, tint=(0.4, 0.38, 0.37)),
    wood=pbr('wood', 'Wood094', 1.1, metal=0, tint=(0.55, 0.47, 0.4), grime=0.5), dark=plain('dark', (0.025, 0.027, 0.028), 0.55, 0.4), rubber=plain('rubber', (0.012,) * 3, 0.7), rail=plain('rail', (0.55, 0.5, 0.46), 0.2, 1.0),
    glass=plain('glass', (0.015, 0.02, 0.022), 0.06), hole=plain('hole', (0.004,) * 3, 1.0), lit=lit_pane('lit', 5.0), lit2=lit_pane('lit2', 11.0), lamp=plain('lamp', emit=(1.0, 0.62, 0.30), power=260), red=plain('red', emit=(1.0, 0.09, 0.03), power=90),
)
# The salt set: the scan gives relief only: brighten it to salt
def whiten(m, lo, hi):
    t = m.node_tree; b = t.nodes['Principled BSDF']; src = b.inputs['Base Color'].links[0].from_socket; bw = t.nodes.new('ShaderNodeRGBToBW'); r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value, r.inputs[2].default_value = 0.0, 0.35; r.inputs[3].default_value, r.inputs[4].default_value = lo, hi; c = t.nodes.new('ShaderNodeCombineColor')
    t.links.new(src, bw.inputs[0]); t.links.new(bw.outputs[0], r.inputs[0]); [t.links.new(r.outputs[0], c.inputs[i]) for i in range(3)]
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (1.0, 0.985, 0.96, 1); t.links.new(c.outputs[0], mx.inputs[6]); t.links.new(mx.outputs[2], b.inputs['Base Color'])
whiten(M['salt'], 0.55, 0.92)

# ---------------------------------------------------------------- shapes: many small parts are collected per material and become one mesh
class Bag:
    def __init__(self): self.v, self.f = {}, {}
    def add(self, mat, bm, m=None):
        v, f = self.v.setdefault(mat, []), self.f.setdefault(mat, []); n = len(v); bm.verts.index_update()
        v += [tuple(m @ x.co if m else x.co) for x in bm.verts]; f += [tuple(x.index + n for x in q.verts) for q in bm.faces]; bm.free()
    def box(self, mat, size, at, rot=(0, 0, 0), bevel=0.012, mtx=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, verts=bm.verts, vec=size)
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.3), segments=2, profile=0.6, affect='EDGES')
        m = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4(); self.add(mat, bm, mtx @ m if mtx else m)
    def rod(self, mat, r, a, b, seg=12, r2=None, mtx=None):
        a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); self.add(mat, bm, mtx @ m if mtx else m)
    def quad(self, mat, pts): v = self.v.setdefault(mat, []); n = len(v); v += [tuple(p) for p in pts]; self.f.setdefault(mat, []).append(tuple(range(n, n + len(pts))))
    def flush(self, name):
        for mat in self.v:
            me = bpy.data.meshes.new(f'{name}_{mat}'); me.from_pydata(self.v[mat], [], self.f[mat]); me.materials.append(M[mat]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(me.name, me); scene.collection.objects.link(o); me.set_sharp_from_angle(angle=math.radians(35))
        self.v, self.f = {}, {}
def crumbs(name, items):  # many small lumps of salt: (x, y, z, size, stretch)
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0); bm.verts.index_update(); ico = np.array([x.co[:] for x in bm.verts]); tri = np.array([[x.index for x in q.verts] for q in bm.faces]); bm.free(); g = np.random.default_rng(3); vs, fs = [], []
    for i, (x, y, z, s, k) in enumerate(items): vs.append(ico * g.uniform(0.7, 1.2, (len(ico), 1)) * (s, s, s * k) + (x, y, z)); fs.append(tri + i * len(ico))
    me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(vs).tolist(), [], np.concatenate(fs).tolist()); me.materials.append(M['salt']); scene.collection.objects.link(bpy.data.objects.new(name, me))
def grid(name, mat, nx, ny, fn):
    v = [fn(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]; f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(M[mat]); me.polygons.foreach_set('use_smooth', [True] * len(f)); o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); return o
b = Bag()

# Ground: gently uneven asphalt, so the water has places to stand, rails and a drain running towards the heap.
grid('ground', 'ground', 260, 300, lambda u, v: ((u - 0.5) * 90, -3 + 95 * v ** 1.6, 0.035 * noise.noise(Vector(((u - 0.5) * 22, 26 * v ** 1.6, 3)))))
def track(x0, y0, x1, y1, gauge=1.0):
    d = Vector((x1 - x0, y1 - y0, 0)); a = math.atan2(d.y, d.x); n = Vector((-math.sin(a), math.cos(a), 0)); c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0))
    for s in (-1, 1): p = c + n * s * gauge / 2; b.box('rail', (d.length, 0.055, 0.05), (p.x, p.y, 0.035), (0, 0, a), 0.008); b.box('steel', (d.length, 0.02, 0.04), tuple(p - n * s * 0.075 + Vector((0, 0, 0.028))), (0, 0, a), 0.004)
track(-2.6, -2.0, 1.4, 26.0)
b.flush('track')

# Salt heaps with run-off gullies and a loose foot.
def heap(name, cx, cy, r, h, seed, n=420):
    def fn(u, v):
        x, y = (u * 2 - 1) * 1.35, (v * 2 - 1) * 1.35; q = math.hypot(x, y); a = math.atan2(y, x); wob = 1 + 0.10 * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, seed))) + 0.05 * noise.noise(Vector((math.cos(a) * 4, math.sin(a) * 4, seed + 5)))
        k = q / wob; z = max(0.0, 1 - k) if k > 0.12 else 0.88 + 0.6 * (0.12 ** 2 - k * k) / 0.12 * 0.8; z = z ** 1.06 * h
        slope = min(1, max(0, (1.02 - k) * 5)); z += slope * (0.24 * h / 5 * noise.fractal(Vector((math.cos(a) * 7, math.sin(a) * 7, k * 1.6 + seed)), 1.0, 2.1, 4) + 0.10 * noise.fractal(Vector((x * 6, y * 6, seed + 9)), 0.9, 2.0, 6))
        if k > 0.9: z += max(0, 0.06 * (1.3 - k) / 0.4) * (1 + noise.noise(Vector((x * 24, y * 24, seed)))) * 1.0 - 0.03
        return (cx + x * r, cy + y * r, z)
    grid(name, 'salt', n, n, fn)
heap('heap1', 6.2, 25.5, 8.6, 5.6, 2.0, 520); heap('heap2', -2.2, 35.0, 6.5, 3.7, 7.0, 260); heap('heap3', 16.5, 20.0, 4.6, 2.5, 4.0, 260)
items = []  # lumps that rolled off
for i in range(1400):
    t = random.uniform(0, 6.28); hx, hy, hr = random.choice(((6.2, 25.5, 8.6), (6.2, 25.5, 8.6), (16.5, 20.0, 4.6), (-2.2, 35, 6.5))); d = hr * (0.95 + abs(random.gauss(0, 0.16))); q = random.uniform(0.012, 0.06) * (1.6 if random.random() < 0.08 else 1); items.append((hx + math.cos(t) * d, hy + math.sin(t) * d, q * 0.5, q, 0.8))
crumbs('lumps', items)

# Siedehalle on the left, its long wall running away from the camera. Local x = along the wall (+Y world), wall face at world x = X.
X, Y0, Y1, HW = -8.2, -4.0, 40.0, 8.6
def wx(along, up, out=0.0): return (X + out, along, up)
wins = [(2.0 + i * 4.6, 1.5, 2.9, 4.9) for i in range(8)]; gate = (15.0, 0.0, 4.0, 4.3); wins = [w for w in wins if not (w[0] < gate[0] + gate[2] + 0.4 and w[0] + w[2] > gate[0] - 0.4)]
holes = sorted([*wins, gate]); at = Y0
for a, z, w, h in holes:
    if a > at: b.box('brick', (0.5, a - at, HW), wx((a + at) / 2, HW / 2, -0.25), bevel=0)
    if z > 0: b.box('brick', (0.5, w, z), wx(a + w / 2, z / 2, -0.25), bevel=0)
    b.box('brick', (0.5, w, HW - z - h), wx(a + w / 2, (HW + z + h) / 2, -0.25), bevel=0); b.box('concrete', (0.62, w + 0.5, 0.36), wx(a + w / 2, z + h + 0.18, -0.2), bevel=0.02)
    if z > 0: b.box('concrete', (0.70, w + 0.3, 0.14), wx(a + w / 2, z - 0.05, -0.16), bevel=0.02)
    at = a + w
b.box('brick', (0.5, Y1 - at, HW), wx((Y1 + at) / 2, HW / 2, -0.25), bevel=0)
for i in range(11): b.box('brick', (0.24, 0.62, HW - 0.7), wx(-0.3 + i * 4.6 - 0.55, (HW - 0.7) / 2, 0.12), bevel=0.012); b.box('concrete', (0.34, 0.74, 0.16), wx(-0.3 + i * 4.6 - 0.55, HW - 0.62, 0.13), bevel=0.02)
for z, d in ((HW - 0.32, 0.12), (HW - 0.12, 0.22), (HW + 0.06, 0.32)): b.box('brick2' if z < HW - 0.2 else 'concrete', (0.5 + d, Y1 - Y0, 0.2), wx((Y0 + Y1) / 2, z, -0.25 + d / 2), bevel=0.012)
b.rod('steel', 0.1, wx(Y0, HW + 0.2, 0.36), wx(Y1, HW + 0.2, 0.36), 14); b.quad('roof', [wx(Y0, HW + 0.22, 0.3), wx(Y1, HW + 0.22, 0.3), wx(Y1, HW + 4.0, -7), wx(Y0, HW + 4.0, -7)])
for y in (0.9, 10.2, 23.9, 33.2): b.rod('steel', 0.065, wx(y, 0.1, 0.34), wx(y, HW + 0.15, 0.34), 12); [b.box('steel', (0.2, 0.2, 0.05), wx(y, z, 0.32), bevel=0.01) for z in (0.6, 2.6, 4.6, 6.6)]
for a, z, w, h in wins:  # many-paned steel windows, some panes gone, warm light in the hall
    nx, nz, pw, ph = 5, 8, w / 5, h / 8; glow = 0.92 if 9 < a < 30 else 0.55
    for i in range(nx + 1): b.box('dark', (0.07, 0.045 if i % nx else 0.09, h), wx(a + i * pw, z + h / 2, -0.24), bevel=0.006)
    for j in range(nz + 1): b.box('dark', (0.07, w, 0.045 if j % 4 else 0.08), wx(a + w / 2, z + j * ph, -0.24), bevel=0.006)
    for i in range(nx):
        for j in range(nz):
            t = random.random(); m = 'hole' if t < 0.10 else ('lit2' if random.random() < 0.25 else 'lit') if random.random() < glow else 'glass'; tilt = random.uniform(-0.006, 0.006); y0, y1, z0, z1 = a + i * pw, a + (i + 1) * pw, z + j * ph, z + (j + 1) * ph
            b.quad(m, [wx(y0, z0, -0.25 + tilt), wx(y1, z0, -0.25 - tilt), wx(y1, z1, -0.25 + tilt), wx(y0, z1, -0.25 - tilt)])
a, z, w, h = gate  # sliding gate, half open
for i in range(18): b.box('teal', (0.05, 0.2, h - 0.1), wx(a - 1.6 + i * 0.205, h / 2, 0.08 + 0.018 * (i % 2)), bevel=0.012)
for zz in (0.35, 2.1, 3.95): b.box('teal', (0.05, 3.7, 0.16), wx(a + 0.15, zz, 0.135), bevel=0.01)
b.box('steel', (0.14, 8.4, 0.16), wx(a + 0.6, h + 0.16, 0.12), bevel=0.02); b.box('concrete', (0.5, 0.35, h), wx(a - 0.1, h / 2, -0.2), bevel=0.03); b.box('concrete', (0.5, 0.35, h), wx(a + w + 0.1, h / 2, -0.2), bevel=0.03)
b.box('pad', (12, 12, 0.1), (X - 6.3, 17, 0.02), bevel=0); b.box('brick2', (0.3, 14, 8), (X - 9, 17, 4), bevel=0)
# Steam pipes on brackets along the wall, valves, lamps.
for zz, r, m, off in ((6.95, 0.17, 'steel', 0.55), (7.4, 0.11, 'rust', 0.5)):
    if zz == 7.4: continue
    b.rod(m, r, wx(Y0, zz, off), wx(Y1, zz, off), 20)
    for i in range(16): b.rod(m, r * 1.35, wx(-1 + i * 2.6, zz, off), wx(-0.93 + i * 2.6, zz, off), 20); b.box('dark', (0.6, 0.06, 0.06), wx(0.4 + i * 2.6, zz - r - 0.04, 0.3), bevel=0.01)
lamps = []
for y in (7.0, 14.2, 21.4, 30.6): b.rod('dark', 0.025, wx(y, 5.0, 0), wx(y, 5.3, 0.55)); b.rod('teal', 0.2, wx(y, 5.18, 0.62), wx(y, 5.32, 0.62), 24, r2=0.05); b.rod('lamp', 0.055, wx(y, 5.10, 0.62), wx(y, 5.18, 0.62)); lamps.append(wx(y, 5.0, 0.62))
b.flush('hall')

# Conveyor bridge: lattice girder from the hall to the tower on the right, head above the big heap.
def lattice(p, q, wd, ht, n, m='rust', chord=0.09, web=0.055, deck=True):
    p, q = Vector(p), Vector(q); d = (q - p); L = d.length; side = d.cross(Vector((0, 0, 1))).normalized() * wd / 2; up = Vector((0, 0, ht)); at = lambda i: p + d * i / n; ang = math.atan2(d.y, d.x); pitch = -math.asin(d.z / L)
    for s in (-1, 1):
        for u in (0, 1): b.box(m, (L, chord, chord), tuple((p + q) / 2 + side * s + up * u), (0, pitch, ang), 0.01)
        for i in range(n + 1):
            b.rod(m, web * 0.7, at(i) + side * s, at(i) + side * s + up, 6)
            if i < n: e, f = (0, 1) if i % 2 else (1, 0); b.rod(m, web * 0.62, at(i) + side * s + up * e, at(i + 1) + side * s + up * f, 6)
    for i in range(n + 1): b.rod(m, web * 0.6, at(i) - side, at(i) + side, 6); b.rod(m, web * 0.6, at(i) - side + up, at(i) + side + up, 6)
    if deck: b.box('steel', (L, wd * 0.92, 0.04), tuple((p + q) / 2 + Vector((0, 0, 0.09))), (0, pitch, ang), 0.004)
BZ = 7.2; P, Q = (X, 22.0, BZ), (5.6, 25.3, BZ + 1.5); lattice(P, Q, 1.9, 1.75, 11)
lattice((5.2, 25.2, BZ + 1.45), (21, 29.0, BZ + 3.0), 1.9, 1.75, 12)
def tower(x, y, z, w=1.7, n=4, m='rust'):
    for sx in (-1, 1):
        for sy in (-1, 1): b.box(m, (0.13, 0.13, z), (x + sx * w / 2, y + sy * w / 2, z / 2), bevel=0.012); b.box('concrete', (0.5, 0.5, 0.4), (x + sx * w / 2, y + sy * w / 2, 0.15), bevel=0.03)
    for i in range(n):
        z0, z1 = z * i / n, z * (i + 1) / n
        for s in (-1, 1): b.rod(m, 0.032, (x - w / 2, y + s * w / 2, z0), (x + w / 2, y + s * w / 2, z1), 6); b.rod(m, 0.032, (x + w / 2, y + s * w / 2, z0), (x - w / 2, y + s * w / 2, z1), 6); b.rod(m, 0.032, (x + s * w / 2, y - w / 2, z0), (x + s * w / 2, y + w / 2, z1), 6); b.box(m, (w, 0.08, 0.08), (x, y + s * w / 2, z1), bevel=0.01); b.box(m, (0.08, w, 0.08), (x + s * w / 2, y, z1), bevel=0.01)
tower(-2.4, 23.4, BZ + 0.55); tower(14.6, 27.4, BZ + 2.3, n=5)
b.box('teal', (2.7, 2.6, 2.5), (5.4, 25.2, BZ + 2.75), (0, 0, 0.23), 0.03); b.box('roof', (3.2, 3.1, 0.12), (5.4, 25.2, BZ + 4.1), (0, 0.05, 0.23), 0.02); b.box('dark', (0.8, 0.8, 0.9), (5.4, 25.0, BZ + 1.1), (0, 0, 0.23), 0.03); b.box('lit2', (0.9, 0.03, 0.7), (5.05, 23.86, BZ + 3.0), (0, 0, 0.23), 0); b.rod('red', 0.05, (5.4, 25.2, BZ + 4.6), (5.4, 25.2, BZ + 4.72)); b.rod('dark', 0.02, (5.4, 25.2, BZ + 4.1), (5.4, 25.2, BZ + 4.6))
b.flush('bridge')
items = []  # salt still trickling from the head
for i in range(4200): t = random.random() ** 0.7; q = 0.05 + 0.18 * t; items.append((5.4 + random.gauss(0, q), 25.0 + random.gauss(0, q), BZ + 0.7 - t * (BZ + 0.7 - 5.4), random.uniform(0.006, 0.018), 3.5))
crumbs('fall', items)

# Containers on the right.
def container(mat, x, y, z, rot, doors=True):
    T = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z'); L, D, Hc = 6.06, 2.44, 2.59
    for sx in (-1, 1):
        for sy in (-1, 1): b.box(mat, (0.16, 0.16, Hc), (sx * (L / 2 - 0.08), sy * (D / 2 - 0.08), Hc / 2), mtx=T); [b.box('dark', (0.18, 0.17, 0.12), (sx * (L / 2 - 0.085), sy * (D / 2 - 0.08), zz), mtx=T, bevel=0.015) for zz in (0.06, Hc - 0.06)]
        for zz in (0.09, Hc - 0.07): b.box(mat, (0.1, D, 0.14), (sx * (L / 2 - 0.06), 0, zz), mtx=T)
    for sy in (-1, 1):
        for zz in (0.09, Hc - 0.07): b.box(mat, (L, 0.09, 0.14), (0, sy * (D / 2 - 0.05), zz), mtx=T)
        n = 21; y0 = sy * (D / 2 - 0.06); pts = []
        for i in range(n): x0 = -L / 2 + 0.16 + i * (L - 0.32) / n; s = (L - 0.32) / n; pts += [(x0, 0), (x0 + s * 0.28, 0), (x0 + s * 0.42, -0.045), (x0 + s * 0.82, -0.045), (x0 + s * 0.96, 0)]
        pts.append((L / 2 - 0.16, 0)); at = [[tuple(T @ Vector((px, y0 + sy * d, zz))) for px, d in pts] for zz in (0.14, Hc - 0.12)]
        for i in range(len(pts) - 1): f = [at[0][i], at[0][i + 1], at[1][i + 1], at[1][i]]; b.quad(mat, f if sy < 0 else f[::-1])
    b.box(mat, (L - 0.2, D - 0.1, 0.05), (0, 0, Hc - 0.05), mtx=T); b.box('dark', (L - 0.3, D - 0.35, 0.1), (0, 0, 0.12), mtx=T)
    for sx in (-1, 1): b.box(mat, (0.05, D - 0.3, Hc - 0.25), (sx * (L / 2 - 0.07), 0, Hc / 2), mtx=T)
    for yy in (-0.85, -0.35, 0.35, 0.85): b.rod('steel', 0.02, (-L / 2 - 0.03, yy, 0.15), (-L / 2 - 0.03, yy, Hc - 0.15), 10, mtx=T); [b.box('steel', (0.05, 0.12, 0.05), (-L / 2 - 0.02, yy, q), mtx=T, bevel=0.008) for q in (0.35, 0.95, 1.6, 2.25)]; b.box('steel', (0.03, 0.36, 0.035), (-L / 2 - 0.05, yy + 0.12, 1.05), mtx=T, bevel=0.008)
    b.box('dark', (0.02, 0.02, Hc - 0.3), (-L / 2 - 0.04 + 0.01, 0, Hc / 2), mtx=T, bevel=0)
container('teal', 9.6, 12.2, 0.02, 1.32); container('ochre', 9.9, 12.4, 2.62, 1.40); container('rust', 13.4, 17.6, 0.02, 1.0); container('teal', -4.6, 30.5, 0.02, 0.25)
# Concrete barriers, pallets with sacks, barrels.
def barrier(x, y, rot, mat='white'):
    T = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rot, 4, 'Z'); bm = bmesh.new(); prof = [(-0.3, 0), (-0.3, 0.12), (-0.13, 0.42), (-0.1, 0.95), (0.1, 0.95), (0.13, 0.42), (0.3, 0.12), (0.3, 0)]; r0 = [bm.verts.new((-1.2, p, q)) for p, q in prof]; r1 = [bm.verts.new((1.2, p, q)) for p, q in prof]
    for i in range(7): bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
    bm.faces.new(r0[::-1]); bm.faces.new(r1); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.018, segments=2, affect='EDGES'); b.add(mat, bm, T)
    for s in (-0.7, 0.7): b.rod('rust', 0.014, T @ Vector((s, 0, 0.93)), T @ Vector((s, 0, 1.03)), 8); b.rod('rust', 0.014, T @ Vector((s, 0, 1.03)), T @ Vector((s + 0.13, 0, 0.94)), 8)
barrier(-6.0, 10.6, 0.1); barrier(-3.4, 11.3, 0.28); barrier(5.2, 15.4, -0.25); barrier(7.3, 8.0, 1.2)
def barrel(x, y, m, h=0.88, r=0.29):
    b.rod(m, r, (x, y, 0.02), (x, y, h), 40); [b.rod(m, r * 1.035, (x, y, zz - 0.012), (x, y, zz + 0.012), 40) for zz in (0.03, 0.3, 0.59, h - 0.01)]; b.rod('dark', 0.03, (x + 0.16, y, h), (x + 0.16, y, h + 0.02), 12)
for x, y, m in ((-6.4, 12.6, 'teal'), (-5.75, 12.9, 'rust'), (-6.2, 13.3, 'ochre'), (7.0, 13.9, 'rust'), (6.5, 14.4, 'teal')): barrel(x, y, m)
def pallet(x, y, rot, n):
    for k in range(n):
        T = Matrix.Translation((x, y, 0.03 + k * 0.145)) @ Matrix.Rotation(rot + k * 0.03, 4, 'Z')
        for i in range(7): b.box('wood', (1.2, 0.1, 0.022), (0, -0.36 + i * 0.12, 0.125), mtx=T, bevel=0.004)
        for i in (-1, 0, 1): b.box('wood', (0.1, 0.8, 0.08), (i * 0.54, 0, 0.07), mtx=T, bevel=0.004); b.box('wood', (0.1, 0.8, 0.02), (i * 0.54, 0, 0.012), mtx=T, bevel=0.004)
pallet(-6.6, 7.2, 0.3, 6); pallet(3.6, 17.2, 0.9, 3); b.flush('yard')

# Far away: chimney, works, tanks, cranes, masts. They only read as shapes in the haze.
b.rod('brick2', 1.9, (-6.5, 74, 0), (-6.5, 74, 34), 40, r2=1.15); [b.rod('concrete', 1.3 + 0.02 * i, (-6.5, 74, 34 - i * 0.45), (-6.5, 74, 34.25 - i * 0.45), 40) for i in range(3)]
for x, y, w, h, d in ((-22, 66, 20, 13, 12), (3, 82, 26, 9, 14), (30, 70, 22, 15, 14), (48, 78, 18, 10, 14)):
    b.box('brick2', (w, d, h), (x, y, h / 2), bevel=0)
    for i in range(int(w / 4)): x0 = x - w / 2 + i * 4; q = [p for p in ((x0, y - d / 2, h), (x0 + 4, y - d / 2, h), (x0 + 0.4, y - d / 2, h + 2.2), (x0, y + d / 2, h), (x0 + 4, y + d / 2, h), (x0 + 0.4, y + d / 2, h + 2.2))]; [b.quad('roof', [q[k] for k in f]) for f in ((0, 1, 2), (1, 4, 5, 2), (0, 2, 5, 3), (3, 5, 4))]
for x, y, r, h in ((19, 60, 3.6, 12), (26.6, 61, 3.4, 12), (-13, 56, 2.6, 15)): b.rod('concrete', r, (x, y, 0), (x, y, h), 48); b.rod('roof', r, (x, y, h), (x, y, h + 1.4), 48, r2=0.4); [b.rod('steel', r * 1.01, (x, y, z), (x, y, z + 0.12), 48) for z in (2, 5, 8, 11)]
lattice((22, 60, 14.2), (-13, 56, 16.4), 1.6, 1.6, 26, deck=False)
for x, y, z in ((36, 95, 30), (13, 110, 26)):  # harbour cranes
    tower(x, y, z * 0.62, 3.2, 6, 'steel'); lattice((x + 5, y, z * 0.64), (x - 15, y, z), 1.2, 1.2, 18, 'steel', deck=False); b.box('steel', (3, 2.6, 2.6), (x + 3, y, z * 0.64), bevel=0.05); b.rod('dark', 0.05, (x - 15, y, z), (x - 15, y, z * 0.35), 6)
for i, (x, y) in enumerate(((1.2, 46), (10.5, 52))): b.rod('wood', 0.13, (x, y, 0), (x, y, 9.5), 12, r2=0.1); b.box('wood', (2.2, 0.12, 0.12), (x, y, 8.9), bevel=0.01)
for s in (-0.9, 0, 0.9):
    pts = [Vector((-8 + s * 0.1, 40, 8.6)), Vector((1.2 + s, 46, 9.0)), Vector((10.5 + s, 52, 9.0)), Vector((26 + s, 62, 9.4))]
    for p, q in zip(pts, pts[1:]):
        prev = p
        for k in range(1, 13): t = k / 12; r = p.lerp(q, t); r.z -= 1.0 * 4 * t * (1 - t) * 0.7; b.rod('dark', 0.018, prev, r, 5); prev = r
b.flush('far')

if 'soldier' in opt:
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=opt['soldier']); new = [o for o in bpy.data.objects if o not in before]; e = bpy.data.objects.new('soldier', None); scene.collection.objects.link(e); feet = []; bpy.context.view_layer.update()
    for o in new:
        if o.parent is None: o.parent = e
        if o.type != 'MESH': continue
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free()
        k = o.name.split('.')[0]; tset = k.split(':')[-1]; folder = f'{project}/public/models/characters/textures/2k/{tset}'; o.data.materials.clear(); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); feet.append(min((o.matrix_world @ v.co).z for v in o.data.vertices))
        if not os.path.exists(folder + '/color.webp'): o.data.materials.append(plain(k, (0.02, 0.021, 0.022), 0.42, 0.5)); o.data.set_sharp_from_angle(angle=math.radians(40)); continue
        m = Nodes(k); img = {}
        for kind in ('color', 'orm', 'normal'): t = m.n('TexImage', interpolation='Cubic'); t.image = image(f'{folder}/{kind}.webp', kind != 'color'); img[kind] = t.outputs[0]
        sp = m.n('SeparateColor'); m.link(img['orm'], sp.inputs[0]); nm = m.n('NormalMap'); nm.inputs[0].default_value = 1.3; m.link(img['normal'], nm.inputs[1]); m.link(img['color'], m.b.inputs['Base Color']); m.link(sp.outputs[1], m.b.inputs['Roughness']); m.link(sp.outputs[2], m.b.inputs['Metallic']); m.link(nm.outputs[0], m.b.inputs['Normal'])
        if 'skin' not in k: m.b.inputs['Sheen Weight'].default_value = 0.25; m.b.inputs['Sheen Roughness'].default_value = 0.4  # cloth catches the low sun at its edges
        o.data.materials.append(m.m)
    x, y, turn = map(float, opt.get('at', '1.0,10.6,-62').split(',')); v = ((y + 3) / 95) ** (1 / 1.6); floor = 0.035 * noise.noise(Vector((x / 90 * 22, 26 * v ** 1.6, 3))); e.location = (x, y, floor - min(feet)); e.rotation_euler = (0, 0, math.radians(turn))

# ---------------------------------------------------------------- light
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True; nt = world.node_tree; env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(f'{project}/public/hdri/kloppenheim_06_puresky_2k.hdr'); env.interpolation = 'Cubic'; co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.vector_type = 'POINT'
nt.links.new(co.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], env.inputs[0]); nt.links.new(env.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = 0.85
u = 0.6128; a = (u - 0.5) * 2 * math.pi  # blender: u = 0.5 - atan2(y, x) / 2pi ... direction of the sun in the picture
sun_dir = -a; mp.inputs['Rotation'].default_value = (0, 0, sun_dir - (math.pi / 2 - SUN))
s = bpy.data.lights.new('sun', 'SUN'); s.energy = 9.0; s.angle = math.radians(0.9); s.color = (1.0, 0.60, 0.30); so = bpy.data.objects.new('sun', s); scene.collection.objects.link(so)
d = Vector((math.sin(SUN) * math.cos(SUN_EL), math.cos(SUN) * math.cos(SUN_EL), math.sin(SUN_EL))); so.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
for p in lamps:
    l = bpy.data.lights.new('l', 'POINT'); l.energy = 170; l.color = (1.0, 0.56, 0.25); l.shadow_soft_size = 0.12; o = bpy.data.objects.new('l', l); o.location = p; scene.collection.objects.link(o)
l = bpy.data.lights.new('in', 'AREA'); l.energy = 1500; l.color = (1.0, 0.58, 0.28); l.size = 5; o = bpy.data.objects.new('in', l); o.location = (X - 3.5, 18.5, 6); o.rotation_euler = (0, 0.5, 0); scene.collection.objects.link(o)

cam = bpy.data.cameras.new('c'); cam.lens = 25; cam.shift_y = 0.034;  # the screen shows the picture above the salt plate only
cam.dof.use_dof = True; cam.dof.focus_distance = 14; cam.dof.aperture_fstop = 5.6; co = bpy.data.objects.new('c', cam); co.location = (0.2, 0, 0.92); co.rotation_euler = (Vector((0.9, 20, 3.05)) - co.location).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(co); scene.camera = co

bpy.ops.wm.save_as_mainfile(filepath=out)
from bpy_extras.object_utils import world_to_camera_view
scene.render.resolution_x, scene.render.resolution_y = W, H; bpy.context.view_layer.update(); p = world_to_camera_view(scene, co, co.location + d * 500); print('SUN', round(p.x, 4), round(1 - p.y, 4))  # loading_art_pack.py wants the place of the sun for glow and shafts
