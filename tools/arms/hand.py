"""Right hand and forearm of the CC0 MakeHuman body: shape, joints, skin weights. Everything in hand space, millimetres:
   origin = wrist joint, +Y along the fingers, +Z out of the back of the hand, +X to the little finger side (right hand, palm down)."""
import sys; sys.path.insert(0, '/home/user/ara/src/characters/pipeline')
import numpy as np
from mhlib import *
from presets import macro
WORK = '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/arms'
FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky']
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
class Hand:
    def __init__(s):
        t = macro(muscle=.8, weight=.52, height=.12)
        t.update({'hands/r-hand-fingers-diameter-incr': .25})
        h = s.h = Human(t); w = h.weights(); names = h.bones
        import json
        rig = json.load(open(MP + 'rigs/standard/rig.game_engine.json'))
        def at(e):
            if e.get('strategy') == 'VERTEX': return h.co[e['vertex_index']]
            if e.get('strategy') == 'MEAN': return h.co[e['vertex_indices']].mean(0)
            return h.co[h.joints[e['cube_name']]].mean(0)
        J = {b: (at(rig[b]['head']), at(rig[b]['tail'])) for b in rig}
        wrist = J['hand_r'][0]; mid = J['middle_01_r'][0]; idx = J['index_01_r'][0]; pk = J['pinky_01_r'][0]
        y = unit(mid - wrist); x = pk - idx; z = unit(np.cross(x, y)); x = np.cross(y, z)
        s.R = np.stack([x, y, z]); s.o = wrist; f = lambda p: (np.asarray(p) - wrist) @ s.R.T * 1000
        s.J = {b: (f(a), f(c)) for b, (a, c) in J.items()}
        s.co = f(h.co); s.w = w; s.names = names
        arm = [names.index(n) for n in names if n.endswith('_r') and any(k in n for k in FINGERS + ['hand', 'lowerarm', 'upperarm'])]
        keep = w[:, arm].sum(1) > .5
        fs = [q for q, _ in h.groups['body'] if all(keep[i] for i in q)]
        used = sorted({i for q in fs for i in q}); m = {o: n for n, o in enumerate(used)}
        s.v = s.co[used]; s.f = [[m[i] for i in q] for q in fs]; s.vw = w[used]
def clay(path, obs, views, size=(900, 900), spp=16):
    import bpy
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.render.threads_mode = 'FIXED'; s.render.threads = 3; s.render.resolution_x, s.render.resolution_y = size
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.clip_start = 1; cam.data.clip_end = 1e5
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.5, .56, .64, 1); bg.inputs[1].default_value = .5
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.collection.objects.link(sun); sun.data.energy = 3; sun.data.angle = .1
    for n, (eye, to, up, w_) in views.items():
        eye, to = Vector(eye), Vector(to); q = (to - eye).to_track_quat('-Z', 'Y'); cam.location = eye; z = (eye - to).normalized(); x = Vector(up).cross(z).normalized(); yy = z.cross(x)
        cam.matrix_world = Matrix(((x.x, yy.x, z.x, eye.x), (x.y, yy.y, z.y, eye.y), (x.z, yy.z, z.z, eye.z), (0, 0, 0, 1))); cam.data.type = 'ORTHO'; cam.data.ortho_scale = w_
        l = (z + yy * .9 - x * .8).normalized(); sun.rotation_euler = (l).to_track_quat('Z', 'Y').to_euler(); s.render.filepath = f'{path}/{n}.png'; bpy.ops.render.render(write_still=True)
def tomesh(name, v, f):
    import bpy
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, q)) for q in f]); me.shade_smooth(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
if __name__ == '__main__':
    reset(); H = Hand(); print(len(H.v), len(H.f), H.v.min(0), H.v.max(0))
    for b in H.J:
        if b.endswith('_r') and (any(k in b for k in FINGERS) or 'arm' in b or 'hand' in b): print(b, *[np.round(p, 1) for p in H.J[b]])
    o = tomesh('hand', H.v, H.f); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2
    clay(WORK, [o], {'raw_top': ((0, 90, 500), (0, 90, 0), (0, 1, 0), 260), 'raw_palm': ((0, 90, -500), (0, 90, 0), (0, 1, 0), 260), 'raw_side': ((-500, 90, 0), (0, 90, 0), (0, 0, 1), 260)})
