"""Shared Blender library: MakeHuman (CC0) base mesh -> shaped body + game rig + weights.

Run any pipeline script with
  /tmp/claude-0/s/922367658858/scratchpad/venv/bin/python -I src/characters/pipeline/<script>.py
Sources come from fetch_sources.sh. Output space in Blender: metres, Z up, soldier faces +Y, his left is -X.
After glTF export that is Y up, facing -Z (same as the camera and the weapons), right hand at +X.
"""
import bpy, bmesh, gzip, json, math, os
import numpy as np
from mathutils import Matrix, Vector

SRC = os.environ.get('ARA_MH_SRC', '/tmp/claude-0/s/922367658858/scratchpad/work/characters/src/raw')
MP = SRC + '/mpfb2/src/mpfb/data/'
TARGETS = MP + 'targets/'
HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.abspath(HERE + '/../../..')
OUT = PROJECT + '/public/models/characters'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def _load_obj():
    """verts (N,3) in OBJ space (decimetres, Y up), uvs, faces per group [(vertex ids, uv ids)]."""
    v, vt, groups, cur = [], [], {}, None
    for line in open(MP + '3dobjs/base.obj'):
        p = line.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': cur = groups.setdefault(p[1], [])
        elif p[0] == 'f':
            c = [q.split('/') for q in p[1:]]
            cur.append(([int(q[0]) - 1 for q in c], [int(q[1]) - 1 for q in c]))
    return np.array(v), np.array(vt), groups

class Human:
    """targets: {'macrodetails/caucasian-male-young': 1.0, 'head/head-oval': .3, ...}"""
    def __init__(self, targets, lift=0.022):
        """lift: boot sole thickness, the body stands this far above the ground."""
        self.lift = lift
        self.v, self.vt, self.groups = _load_obj()
        for name, w in targets.items(): self.apply(name, w)
        self.joints = {n: np.array(sorted({i for f, _ in fs for i in f})) for n, fs in self.groups.items() if n.startswith('joint')}
        self.ground = self.v[self.joints['joint-ground'], 1].mean()
        self.co = self.to_blender(self.v)

    def apply(self, name, w):
        if w == 0: return
        with gzip.open(TARGETS + name + '.target.gz', 'rt') as f:
            for line in f:
                p = line.split()
                if len(p) == 4 and p[0] != '#': self.v[int(p[0])] += w * np.array([float(p[1]), float(p[2]), float(p[3])])

    def to_blender(self, v):
        return np.stack([-v[:, 0], v[:, 2], v[:, 1] - self.ground], 1) * 0.1 + np.array([0, 0, self.lift])

    def mesh(self, name, groups, keep=None, source_uv=False):
        """Mesh object from OBJ groups. keep(face_vertex_ids) filters faces. Vertex attribute "mh" stores the source index."""
        faces = [f for g in groups for f in self.groups[g] if keep is None or keep(f[0])]
        used = sorted({i for f, _ in faces for i in f}); remap = {o: n for n, o in enumerate(used)}
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.co[used].tolist(), [], [[remap[i] for i in f] for f, _ in faces])
        uv = me.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', self.vt[[i for _, t in faces for i in t]].ravel())
        if source_uv: me.uv_layers.new(name='mhUV'); me.uv_layers['mhUV'].data.foreach_set('uv', self.vt[[i for _, t in faces for i in t]].ravel()); me.uv_layers.active = me.uv_layers['UVMap']
        at = me.attributes.new('mh', 'INT', 'POINT'); at.data.foreach_set('value', used)
        me.shade_smooth()
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        return ob

    def fitted(self, name, mhclo, keep_uv=None):
        """MakeHuman .mhclo asset (path below SRC) fitted to this body. keep_uv(u, v) drops faces, e.g. a transparent cornea."""
        path = SRC + '/' + mhclo; rows, scale, on = [], {}, False
        for line in open(path):
            p = line.split()
            if not p or p[0] == '#': continue
            if p[0] == 'obj_file': obj = os.path.join(os.path.dirname(path), p[1])
            elif p[0][1:] == '_scale': scale['xyz'.index(p[0][0])] = abs(self.v[int(p[1]), 'xyz'.index(p[0][0])] - self.v[int(p[2]), 'xyz'.index(p[0][0])]) / float(p[3])
            elif p[0] == 'verts': on = True
            elif on and p[0].lstrip('-').isdigit():
                q = [float(x) for x in p]; rows.append(q if len(q) == 9 else [q[0]] * 3 + [1, 0, 0, 0, 0, 0])
            elif on: break
        r = np.array(rows); ids = r[:, :3].astype(int); v = (self.v[ids] * r[:, 3:6, None]).sum(1) + r[:, 6:9] * [scale.get(i, 1) for i in range(3)]
        vt, faces = [], []
        for line in open(obj):
            p = line.split()
            if p and p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
            elif p and p[0] == 'f': c = [q.split('/') for q in p[1:]]; faces.append(([int(q[0]) - 1 for q in c], [int(q[1]) - 1 for q in c]))
        if keep_uv: faces = [f for f in faces if keep_uv(*np.mean([vt[i] for i in f[1]], 0))]
        used = sorted({i for f, _ in faces for i in f}); remap = {o: n for n, o in enumerate(used)}; me = bpy.data.meshes.new(name)
        me.from_pydata(self.to_blender(v)[used].tolist(), [], [[remap[i] for i in f] for f, _ in faces]); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array([vt[i] for _, t in faces for i in t]).ravel()); me.shade_smooth()
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob

    def armature(self, name='rig'):
        bones = json.load(open(MP + 'rigs/standard/rig.game_engine.json'))
        def at(e):
            if e.get('strategy') == 'VERTEX': return self.co[e['vertex_index']]
            if e.get('strategy') == 'MEAN': return self.co[e['vertex_indices']].mean(0)
            return self.co[self.joints[e['cube_name']]].mean(0)
        arm = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, arm); bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
        for n, b in bones.items():
            e = arm.edit_bones.new(n); e.head = at(b['head']); e.tail = at(b['tail'])
            if (e.tail - e.head).length < 1e-4: e.tail = e.head + Vector((0, 0, .05))
        for n, b in bones.items():
            if b['parent']: arm.edit_bones[n].parent = arm.edit_bones[b['parent']]
        # Same roll rule for every bone and every body, so one clip fits all variants: local X points to the soldier's right.
        for e in arm.edit_bones:
            y = (e.tail - e.head).normalized(); ref = Vector((1, 0, 0)) if abs(y.x) < .9 else Vector((0, 0, 1))
            e.align_roll(ref.cross(y).normalized())
        bpy.ops.object.mode_set(mode='OBJECT')
        return ob

    def weights(self):
        """(N, bones) weight matrix over all base vertices."""
        if not hasattr(self, '_w'):
            w = json.load(open(MP + 'rigs/standard/weights.game_engine.json'))['weights']
            self.bones = list(w); self._w = np.zeros((len(self.v), len(w)), np.float32)
            for j, n in enumerate(self.bones):
                if w[n]: a = np.array(w[n]); self._w[a[:, 0].astype(int), j] = a[:, 1]
        return self._w

    def skin(self, ob, rig):
        """Skin a mesh built by self.mesh() (uses the stored source index)."""
        w = self.weights(); ids = np.zeros(len(ob.data.vertices), int); ob.data.attributes['mh'].data.foreach_get('value', ids)
        write_weights(ob, w[ids], self.bones); bind(ob, rig)

def write_weights(ob, w, names, limit=4):
    w = np.array(w); order = np.argsort(-w, 1)[:, limit:]; np.put_along_axis(w, order, 0, 1)
    w[w < .01] = 0; w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
    ob.vertex_groups.clear()
    for j, n in enumerate(names):
        idx = np.nonzero(w[:, j])[0]
        if not len(idx): continue
        g = ob.vertex_groups.new(name=n)
        for i in idx: g.add([int(i)], float(w[i, j]), 'REPLACE')

def bind(ob, rig):
    ob.parent = rig
    if not any(m.type == 'ARMATURE' for m in ob.modifiers): m = ob.modifiers.new('rig', 'ARMATURE'); m.object = rig

def transfer_weights(src, ob, rig, names=None):
    """Nearest-surface weights from a skinned mesh; for clothing and gear that follow the body."""
    from mathutils.bvhtree import BVHTree
    names = names or [g.name for g in src.vertex_groups]; index = {g.index: names.index(g.name) for g in src.vertex_groups if g.name in names}
    W = np.zeros((len(src.data.vertices), len(names)))
    for v in src.data.vertices:
        for g in v.groups:
            if g.group in index: W[v.index, index[g.group]] = g.weight
    src.data.calc_loop_triangles(); tris = [tuple(t.vertices) for t in src.data.loop_triangles]
    pts = [src.matrix_world @ v.co for v in src.data.vertices]; tree = BVHTree.FromPolygons(pts, tris)
    from mathutils.interpolate import poly_3d_calc
    out = np.zeros((len(ob.data.vertices), len(names)))
    for v in ob.data.vertices:
        p, n, f, d = tree.find_nearest(ob.matrix_world @ v.co); t = tris[f]
        out[v.index] = np.array(poly_3d_calc([pts[i] for i in t], p)) @ W[list(t)]
    write_weights(ob, out, names); bind(ob, rig)

def soften_weights(ob, h, iterations=4):
    """For trousers: the seam between the legs follows the pelvis, then all weights are evened out along the cloth."""
    names = [g.name for g in ob.vertex_groups]; W = np.zeros((len(ob.data.vertices), len(names)))
    for v in ob.data.vertices:
        for g in v.groups: W[v.index, g.group] = g.weight
    co = np.array([v.co[:] for v in ob.data.vertices]); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    hip = float(h.co[h.joints['joint-pelvis']].mean(0)[2]); k = (1 - ss(.012, .06, np.abs(co[:, 0]))) * ss(hip - .24, hip - .13, co[:, 2]) * (1 - ss(hip, hip + .08, co[:, 2])); P = np.zeros(len(names)); P[names.index('pelvis')] = 1
    W = W * (1 - k[:, None]) + P * k[:, None]; e = np.array([x.vertices[:] for x in ob.data.edges]); n = np.bincount(e.ravel(), minlength=len(W))[:, None]
    for _ in range(iterations): S = np.zeros_like(W); np.add.at(S, e[:, 0], W[e[:, 1]]); np.add.at(S, e[:, 1], W[e[:, 0]]); W = W * .5 + S / np.maximum(n, 1) * .5
    write_weights(ob, W, names)

def rigid(ob, rig, bone):
    ob.vertex_groups.clear(); ob.vertex_groups.new(name=bone).add(range(len(ob.data.vertices)), 1, 'REPLACE'); bind(ob, rig)

def apply_modifiers(ob, skip=('ARMATURE',)):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        if m.type not in skip: bpy.ops.object.modifier_apply(modifier=m.name)

def material(name, color=(.5, .5, .5), rough=.8, metal=0, images=None):
    """images: {'color': path, 'normal': path, 'orm': path}"""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for kind, path in (images or {}).items():
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True)
        if kind == 'color': nt.links.new(t.outputs[0], b.inputs['Base Color']); continue
        t.image.colorspace_settings.name = 'Non-Color'
        if kind == 'normal': n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], b.inputs['Normal'])
        else:
            s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    return m

def export(path, objects, images=False):
    """Skinned GLB without animation. Materials keep only their name: the game assigns the textures (src/characters/materials.js)."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        if o.type == 'MESH':
            for n in [u.name for u in o.data.uv_layers if u.name != 'UVMap']: o.data.uv_layers.remove(o.data.uv_layers[n])
            for n in ('mh',): 
                if n in o.data.attributes: o.data.attributes.remove(o.data.attributes[n])
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_apply=False,
        export_tangents=False, export_skins=True, export_all_influences=False, export_def_bones=False, export_image_format='AUTO' if images else 'NONE')
    print('wrote', path, os.path.getsize(path) // 1024, 'KB', {o.name: len(o.data.vertices) for o in objects if o.type == 'MESH'})

def preview(path, target=(0, 0, 1), dist=4.2, yaw=25, height=1.3, size=(700, 1000), lens=70, samples=24):
    """Quick Cycles CPU picture. yaw 0 looks at the front."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.threads_mode = 'FIXED'; s.render.threads = 3
    s.render.resolution_x, s.render.resolution_y = size; s.view_settings.view_transform = 'AgX'
    w = s.world or bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.45, .52, .6, 1); bg.inputs[1].default_value = .55
    cam = bpy.data.objects.get('pcam') or bpy.data.objects.new('pcam', bpy.data.cameras.new('pcam')); sun = bpy.data.objects.get('psun')
    if cam.name not in s.collection.objects: s.collection.objects.link(cam)
    if not sun: sun = bpy.data.objects.new('psun', bpy.data.lights.new('psun', 'SUN')); s.collection.objects.link(sun)
    sun.data.energy = 3.2; sun.data.angle = .05; sun.data.color = (1, .87, .7); a = math.radians(yaw)
    cam.data.lens = lens; cam.location = Vector((math.sin(a) * dist, math.cos(a) * dist, height)); s.camera = cam
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sun.rotation_euler = (math.radians(52), 0, math.radians(140 - yaw))
    s.render.filepath = path; bpy.ops.render.render(write_still=True)
