"""Shape of one man: head, neck, hands as a fine mesh with weights and a texture layout, eyes, lashes, eyebrows, beard hairs.
run.sh shape.py <id> <work dir>   ->  <work dir>/<id>.npz (read by paint.py and export.py) and a clay picture"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bodies import *; from mhlib import *
from mathutils.bvhtree import BVHTree
from PIL import Image
ID, WORK = sys.argv[1], sys.argv[2]; os.makedirs(WORK, exist_ok=True); rng = np.random.default_rng(ord(ID))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
STRIP = .016                                                                     # lowest rows of the atlas hold the hair colours

reset(); h = Human(BODIES[ID]); rig = h.armature(); Wt = h.weights(); B = h.bones; top = h.co[:13380, 2].max()
src_uv = {}
for f, t in h.groups['body']:
    for i, k in zip(f, t): src_uv.setdefault(i, h.vt[k])
def mask(name):
    im = np.asarray(Image.open(MP + f'textures/mpfb_{name}.jpg').convert('L'), np.float32) / 255; n = im.shape[0]
    return lambda uv: im[np.clip(((1 - uv[..., 1]) * n).astype(int), 0, n - 1), np.clip((uv[..., 0] * n).astype(int), 0, n - 1)]
M = {k: mask(k) for k in ('ears', 'lips', 'inside-mouth', 'eyelids', 'fingernails')}
handw = Wt[:, [i for i, n in enumerate(B) if n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]].sum(1); headw = Wt[:, [B.index('head'), B.index('neck_01')]].sum(1)
wrist = np.array([rig.data.bones['hand_l'].head_local, rig.data.bones['hand_r'].head_local]); neck = np.array(rig.data.bones['neck_01'].head_local)
fuv = {tuple(f): h.vt[t].mean(0) for f, t in h.groups['body']}
lipz = np.mean([h.co[i, 2] for i, uv in src_uv.items() if M['lips'](uv) > .8]); lipy = max(h.co[i, 1] for i, uv in src_uv.items() if M['lips'](uv) > .8)
def keep(f):
    c = h.co[f].mean(0)
    if M['inside-mouth'](fuv[tuple(f)]) > .5: return c[1] > lipy - .017 and abs(c[2] - lipz) < .012
    if any(headw[i] > .30 for i in f): return True
    if any(handw[i] > .35 for i in f) or np.linalg.norm(wrist - c, axis=1).min() < .09: return True
    return abs(c[0]) < .115 and c[2] > neck[2] - .075 and handw[f].max() < .01            # a little of the shoulders, so that no collar shows a gap
body = h.mesh('body', ['body'], keep, source_uv=True); h.skin(body, rig); body.modifiers.clear(); body.parent = None
me = body.data; ids = np.zeros(len(me.vertices), int); me.attributes['mh'].data.foreach_get('value', ids)

# --- texture layout: seam along the back of the head, rings around the ears, the hands as MakeHuman cut them
bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv['mhUV']; base0 = _load_obj()[0] if '_load_obj' in globals() else __import__('mhlib')._load_obj()[0]
cuv = [np.mean([l[uvl].uv[:] for l in f.loops], 0) for f in bm.faces]; ear = np.array([M['ears'](u) > .5 for u in cuv]); mouth = np.array([M['inside-mouth'](u) > .5 for u in cuv]); mhx = base0[ids, 0]; mhv = base0[ids]
onhand = np.array([handw[[ids[v.index] for v in f.verts]].mean() > .02 or abs(f.calc_center_median().x) > .2 for f in bm.faces])
eyel = h.co[h.joints['joint-l-eye']].mean(0); crown = eyel[2] + .055
bm.faces.ensure_lookup_table()
fc = np.array([f.calc_center_median()[:] for f in bm.faces]); chin = min(h.co[h.joints['joint-mouth']].mean(0)[2], lipz) - .046                 # the face gets its own large piece of the picture
face = (fc[:, 1] > eyel[1] - .060) & (fc[:, 2] < eyel[2] + .068) & (fc[:, 2] > chin) & ~ear & ~mouth & ~onhand
for _ in range(2):                                                                   # straighten the border
    nb = [np.mean([face[g.index] for e in f.edges for g in e.link_faces if g != f] or [0]) for f in bm.faces]; face = np.where(np.array(nb) > .55, True, np.where(np.array(nb) < .45, False, face)) & ~ear & ~mouth & ~onhand
throat = ~face & ~ear & ~mouth & ~onhand & (fc[:, 2] < chin + .012 + np.clip(eyel[1] - .075 - fc[:, 1], 0, 1) * .55)
for e in bm.edges:
    fs = [f.index for f in e.link_faces]
    if len(fs) < 2: continue
    a, b = fs[:2]; s = ear[a] != ear[b] or mouth[a] != mouth[b] or face[a] != face[b] or throat[a] != throat[b]
    if onhand[a] or onhand[b]:
        la, lb = [next(l for l in f.loops if l.edge == e) for f in e.link_faces[:2]]; s |= (la[uvl].uv - lb.link_loop_next[uvl].uv).length > 1e-5 or (la.link_loop_next[uvl].uv - lb[uvl].uv).length > 1e-5
    else:
        i, j = e.verts[0].index, e.verts[1].index; c = (e.verts[0].co + e.verts[1].co) / 2
        s |= abs(mhx[i]) < 1e-3 and abs(mhx[j]) < 1e-3 and (c.y < eyel[1] - .11 or (c.z > top - .03 and c.y < eyel[1] - .06))
    e.seam = bool(s)
bm.to_mesh(me); region = np.where(onhand, 2, np.where(ear, 1, np.where(mouth, 3, np.where(face, 0, 4)))); bm.free()
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body; me.uv_layers.active = me.uv_layers['UVMap']
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.003); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.minimize_stretch(fill_holes=False, blend=0, iterations=120); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
uv = me.uv_layers['UVMap'].data
for p in me.polygons:
    k = (1.9, 1.35, .80, .5, .80)[region[p.index]]
    for l in p.loop_indices: uv[l].uv = uv[l].uv * k
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0035, rotate=True, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
for l in uv: l.uv = Vector((l.uv.x, STRIP + l.uv.y * (1 - STRIP)))

# --- fine mesh
at = me.attributes.new('hand', 'FLOAT', 'POINT'); at.data.foreach_set('value', handw[ids].astype(np.float32))
m = body.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2; m.uv_smooth = 'PRESERVE_BOUNDARIES'; apply_modifiers(body); me = body.data; n = len(me.vertices)
V = np.zeros(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
L = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', L); suv = np.zeros(len(L) * 2); me.uv_layers['mhUV'].data.foreach_get('uv', suv); suv = suv.reshape(-1, 2); vuv = np.zeros((n, 2)); vuv[L] = suv
mk = {k: M[k](vuv) for k in M}

# --- eyes
eyes = {}
for s, name in ((-1, 'l'), (1, 'r')):
    c = h.co[h.joints[f'joint-{name}-eye']].mean(0); eyes[name] = (np.array([c[0], c[1] - .0004, c[2] - .0003]), .01535)
ez, ey = eyes['l'][0][2], eyes['l'][0][1]

# --- sculpting on top of the shape targets
outer = (mk['inside-mouth'] < .5) & (mk['lips'] > .4); inner = mk['inside-mouth'] > .5
lip = V[outer]; mx = np.abs(lip[:, 0]).max(); mz = lip[:, 2].mean()
rim = V[(np.abs(V[:, 0]) < mx) & (np.abs(V[:, 2] - lipz) < .008) & ((mk['lips'] > .3) | inner) & (V[:, 1] > lipy - .010)]
def line(x):                                                                       # upper and lower edge of the slit between the lips
    q = rim[np.abs(rim[:, 0] - x) < .0022]
    if len(q) < 4: return None
    z = np.sort(q[q[:, 1] > q[:, 1].max() - .0075][:, 2]); g = np.diff(z); k = g.argmax(); return z[k], z[k + 1]
xs = np.linspace(-mx * .92, mx * .92, 27); gap = [(x, *line(x)) for x in xs if line(x)]; gap = np.array([g for g in gap if g[2] - g[1] < .006])
gx, lo, hi = gap.T; from scipy.ndimage import gaussian_filter1d as gf
lo, hi = gf(lo, 1.2, mode='nearest'), gf(hi, 1.2, mode='nearest'); mid = (lo + hi) / 2 - .0002
lm, lw = np.interp(V[:, 0], gx, mid), np.interp(V[:, 0], gx, (hi - lo) / 2) + .00025
front = ss(lipy - .035, lipy - .020, V[:, 1]) * (1 - ss(mx * .9, mx * 1.25, np.abs(V[:, 0]))); d = V[:, 2] - lm
V[:, 2] -= np.sign(d) * lw * np.exp(-(d / .009) ** 2) * front                       # closes the mouth
hd = V[:, 2] > ez - .16; r2 = ((V[:, 0] / .075) ** 2 + ((V[:, 1] - (ey - .085)) / .085) ** 2)
V[:, 2] += .0075 * ss(ez + .055, ez + .105, V[:, 2]) * np.exp(-r2)                    # MakeHuman skulls are flat on top
print(ID, 'mouth gap mm', np.round((hi - lo) * 1000, 1)[::4], 'half width', round(mx * 1000, 1), 'verts', n)
me.vertices.foreach_set('co', V.ravel()); me.update(); me.shade_smooth()
N = np.zeros(n * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
me.calc_loop_triangles(); LT = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', LT); LT = LT.reshape(-1, 3); T = L[LT]
UV = np.zeros(len(L) * 2); me.uv_layers['UVMap'].data.foreach_get('uv', UV); UV = UV.reshape(-1, 2)

# --- weights of the fine mesh
names = [g.name for g in body.vertex_groups]; WW = np.zeros((n, len(names)), np.float32)
for v in me.vertices:
    for g in v.groups: WW[v.index, g.group] = g.weight
tree = BVHTree.FromPolygons([Vector(p) for p in V], [tuple(t) for t in T])
def near(p): q, nn, f, dist = tree.find_nearest(Vector(p)); return np.array(q), np.array(nn), f
def frontal(x, z):
    r = tree.ray_cast(Vector((x, ey + .08, z)), Vector((0, -1, 0))); return (np.array(r[0]), N[T[r[2]]].mean(0)) if r[0] else None

# --- hairs: root, direction, length, width, kind (0 brow, 1 lash, 2 beard). Each becomes a curved ribbon of two pieces.
H = []
def hair(p, nn, d, bend, length, width, kind, shade): H.append((*p, *nn, *d, *bend, length, width, kind, shade))
nrm = lambda a: a / max(np.linalg.norm(a), 1e-9)
BROW = {'a': (1.0, 1.0, 300), 'b': (.85, .8, 280), 'c': (1.15, 1.15, 330)}[ID]
brow = []
for s, name in ((-1, 'l'), (1, 'r')):
    c = eyes[name][0]
    for k in range(BROW[2]):
        t = rng.random() ** 1.05; x = -.0165 + t * .047; mid_ = np.interp(t, [0, .15, .55, .8, 1], [.0145, .0165, .0205, .0190, .0140]); half = np.interp(t, [0, .1, .4, .7, 1], [.0030, .0044, .0038, .0026, .0008]) * BROW[1]
        w = np.clip(rng.normal(0, .55), -1.15, 1.15); f = frontal(c[0] + s * x, c[2] + mid_ + w * half + rng.normal(0, .0003))
        if f is None: continue
        p, nn = f; up = np.interp(t, [0, .12, .4, 1], [1.5, .75, .12, -.30]) - w * .35 * (1 - t); d = np.array([s * 1.0, 0, up + rng.normal(0, .14)]); d = nrm(d - nn * d.dot(nn)); d = nrm(d + nn * rng.uniform(.12, .32))
        hair(p, nn, d, np.array([0, 0, -.10 if w > 0 else .06]) - nn * .22, rng.uniform(.0060, .0092) * np.interp(t, [0, .1, .8, 1], [.6, 1, .9, .6]) * BROW[0], rng.uniform(.00012, .00018), 0, rng.random()); brow.append(p)
    for up, count, L0 in ((True, 130, .0072), (False, 70, .0038)):                 # lashes, from the lid edge
        g = h.groups[f'helper-{name}-eyelashes-{2 if up else 1}']; u = np.array(sorted({i for a, _ in g for i in a})); q = h.co[u]; r = np.linalg.norm(q - c, axis=1); xk = s * (q[:, 0] - c[0]); rows = []
        for a in np.linspace(xk.min() + .0025, xk.max() - .003, 14):
            m_ = np.abs(xk - a) < .0022
            if m_.sum() < 2: continue
            z = q[m_]; o = np.argsort(np.linalg.norm(z - c, axis=1)); rows.append((a, z[o[0]], z[o[-1]]))
        a = np.array([x[0] for x in rows]); R0 = gf(np.array([x[1] for x in rows]), .8, axis=0, mode='nearest')
        for k in range(count):
            t = rng.random(); x = a[0] + t * (a[-1] - a[0]); p = np.array([np.interp(x, a, R0[:, j]) for j in range(3)]); p, nn, _ = near(p)
            out = nrm(p - c); fan = np.array([s * np.interp(t, [0, .3, 1], [-.35, .05, .85]), 0, 0]); d = nrm(out * 1.0 + fan + np.array([0, .25, .05 if up else -.5]) + rng.normal(0, .07, 3))
            hair(p, nrm(d * -.2 + np.array([0, .8, .3 if up else -.3])), d, np.array([0, 0, .85 if up else -.35]), L0 * rng.uniform(.65, 1.1) * np.interp(t, [0, .25, .8, 1], [.55, .85, 1.1, .85]), rng.uniform(.00010, .00015), 1, rng.random())
eyeR = h.co[h.joints['joint-head']].mean(0)
tri3 = V[T]; area = np.linalg.norm(np.cross(tri3[:, 1] - tri3[:, 0], tri3[:, 2] - tri3[:, 0]), axis=1) / 2
def beardmask(P, lipm, earm):
    """where a beard grows: jaw, chin, upper lip, a little of the neck"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; mz_ = mid.mean(); chinz = mz_ - .055
    lineup = np.interp(x, [0, .022, .034, .050, .066, .085], [mz_ + .0165, mz_ + .0145, mz_ - .004, mz_ + .000, mz_ + .020, mz_ + .055]); up_ = 1 - ss(-.005, .005, z - lineup)
    low = ss(chinz - .040, chinz - .012, z + .10 * np.clip(ey - .050 - y, 0, 1)); side = ss(ey - .108, ey - .094, y); nose_ = 1 - (x < .012) * ss(mz_ + .0125, mz_ + .016, z)
    soul = 1 - .85 * np.exp(-((x - .013) / .005) ** 2 - ((z - (mz_ - .015)) / .006) ** 2)
    return np.clip(up_ * low * side * nose_ * soul * (1 - ss(.15, .5, lipm)) * (1 - ss(.1, .4, earm)), 0, 1)
bmask = beardmask(V, mk['lips'] + mk['inside-mouth'], mk['ears'])
if ID == 'c':
    w = bmask[T].mean(1) * area; w[N[T][:, :, 2].mean(1) < -.93] *= .5; f = rng.choice(len(T), 5200, p=w / w.sum()); b = rng.random((len(f), 2)); b = np.where(b.sum(1, keepdims=True) > 1, 1 - b, b); bb = np.c_[1 - b.sum(1), b]
    for k, t in enumerate(f):
        p = bb[k] @ V[T[t]]; nn = nrm(bb[k] @ N[T[t]]); g = np.array([np.sign(p[0]) * .25 * ss(.0, .02, abs(p[0])), .15, -1.]) + rng.normal(0, .22, 3); g = nrm(g - nn * g.dot(nn)); d = nrm(g + nn * rng.uniform(.35, .8))
        hair(p - nn * .0002, nn, d, g * .5 - nn * .3, rng.uniform(.0036, .0066) * (.5 + .5 * bmask[T[t]].mean()), rng.uniform(.00022, .00032), 2, rng.random())
H = np.array(H)

# --- ambient occlusion of the fine mesh, eyes included
import bpy as _b
ball = []
for name, (c, r) in eyes.items(): _b.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=c); ball.append(_b.context.object)
size = 2048; s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.render.threads_mode = 'FIXED'; s.render.threads = 3
me.uv_layers.remove(me.uv_layers['mhUV']); me.materials.clear(); mt = material('skin', (.55, .36, .28), .5); me.materials.append(mt); img = bpy.data.images.new('ao', size, size, float_buffer=True); node = mt.node_tree.nodes.new('ShaderNodeTexImage'); node.image = img; mt.node_tree.nodes.active = node
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body; s.render.bake.margin = 6; s.world = s.world or bpy.data.worlds.new('w'); s.world.light_settings.distance = .06; bpy.ops.object.bake(type='AO')
from scipy.ndimage import gaussian_filter
ao = gaussian_filter(np.array(img.pixels[:], np.float32).reshape(size, size, 4)[::-1, :, 0], 1.6)

J = {n_: np.array([b.head_local[:], b.tail_local[:]]) for n_, b in rig.data.bones.items()}
np.savez(f'{WORK}/{ID}.npz', V=V, N=N, T=T, LT=LT, L=L, UV=UV, W=WW, names=np.array(names), hair=H, ao=ao, beard=bmask, lines=np.c_[gx, mid], mx=mx, lipy=lipy, top=top, hand=np.where(np.abs(V[:, 0]) > .2, 1., 0), eyes=np.array([[*eyes[k][0], eyes[k][1]] for k in 'lr']), **{'m_' + k.replace('-', '_'): v for k, v in mk.items()}, **{'J_' + k: v for k, v in J.items()})
bpy.ops.wm.save_as_mainfile(filepath=f'{WORK}/{ID}.blend')
im = Image.new('L', (1024, 1024)); from PIL import ImageDraw; d = ImageDraw.Draw(im)
for t in LT[::1]: d.polygon([(u * 1024, (1 - v) * 1024) for u, v in UV[t]], outline=130)
im.save(f'{WORK}/{ID}_uv.png'); mm = np.linalg.norm(np.cross(*(V[T][:, k] - V[T][:, 0] for k in (1, 2))), axis=1) / 2; q1, q2 = UV[LT][:, 1] - UV[LT][:, 0], UV[LT][:, 2] - UV[LT][:, 0]; a2 = np.abs(q1[:, 0] * q2[:, 1] - q1[:, 1] * q2[:, 0]) / 2; dens = np.sqrt(a2 / np.maximum(mm, 1e-14)) * 4096 / 1000
c3 = V[T].mean(1); hd = (c3[:, 2] > ez - .1) & (c3[:, 1] > ey - .05); print('px per mm at 4K, face: ', np.percentile(dens[hd], [5, 25, 50, 75, 95]).round(2), 'rest', np.percentile(dens[~hd], [5, 50, 95]).round(2), 'hairs', len(H), 'uv used', a2.sum().round(3))
for a in (0, 50): preview(f'{WORK}/{ID}_clay{a}.png', target=(0, .06, ez - .03), dist=.95, yaw=a, height=ez, size=(640, 720), lens=85, samples=12)
