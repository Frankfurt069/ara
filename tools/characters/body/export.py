"""Game files from the fine mesh. run.sh export.py <id> <work dir> <out dir> [--look <picture dir> <texture dir>]
body_<id>.glb: skin with eyebrows, lashes, beard hairs (material skin) and eyes (material eye). body_<id>.lo.glb: the same without hairs, for far soldiers."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bodies import *; from mhlib import *
from scipy.spatial import cKDTree
ID, WORK, DST = sys.argv[1:4]; TRIS, LOW = 17000, 3800; rng = np.random.default_rng(5)
D = np.load(f'{WORK}/{ID}.npz'); bpy.ops.wm.open_mainfile(filepath=f'{WORK}/{ID}.blend'); body, rig = bpy.data.objects['body'], bpy.data.objects['rig']; names = list(D['names']); V, N, WW = D['V'], D['N'], D['W']; tree = cKDTree(V)
for o in list(bpy.data.objects):
    if o not in (body, rig): bpy.data.objects.remove(o)
ez = D['eyes'][:, 2].mean(); ey = D['eyes'][:, 1].mean(); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def setup(ob, nor, w):
    ob.vertex_groups.clear(); write_weights(ob, w, names); bind(ob, rig); ob.data.shade_smooth(); ob.data.normals_split_custom_set_from_vertices([Vector(n) for n in nor])
def reduced(name, tris):
    ob = body.copy(); ob.data = body.data.copy(); ob.name = name; bpy.context.collection.objects.link(ob); ob.vertex_groups.clear()
    exr = np.linalg.norm(V[:, None] - D['eyes'][None, :, :3], axis=2).min(1); f = (np.abs(V[:, 0]) < .2) * ss(ey - .075, ey - .035, V[:, 1]) * ss(ez - .10, ez - .085, V[:, 2]); keep = np.clip(.10 + .22 * f + .75 * (1 - ss(.018, .028, exr)) + .55 * (D['m_lips'] > .3) + .25 * D['m_ears'] + .10 * D['hand'], 0, 1)
    g = ob.vertex_groups.new(name='dec')
    for i, k in enumerate(keep): g.add([i], float(1 - k), 'REPLACE')
    ob.data.calc_loop_triangles(); ob.data.transform(Matrix.Scale(1000, 4)); m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = tris / len(ob.data.loop_triangles); m.vertex_group = 'dec'; m.vertex_group_factor = .002; apply_modifiers(ob); ob.data.transform(Matrix.Scale(.001, 4))
    c = np.array([v.co[:] for v in ob.data.vertices]); d, i = tree.query(c, k=3); w = 1 / (d + 1e-5); w /= w.sum(1, keepdims=True); nor = (N[i] * w[..., None]).sum(1); nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9); W_ = (WW[i] * w[..., None]).sum(1)
    setup(ob, nor, W_); ob.data.calc_loop_triangles(); print(name, 'triangles', len(ob.data.loop_triangles), 'face', sum(1 for t in ob.data.loop_triangles if t.center.y > ey - .055 and t.center.z > ez - .11), 'off mm', np.percentile(d[:, 0] * 1000, [50, 99, 100]).round(2)); return ob, nor, W_
def ribbons(H):
    """each hair: three quads would be too many, so two pieces: quad and tip"""
    n = len(H); p, nn, d, bend, L, w, kind, sh = H[:, :3], H[:, 3:6], H[:, 6:9], H[:, 9:12], H[:, 12:13], H[:, 13:14], H[:, 14], H[:, 15]; view = nn; side = np.cross(d, view); side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
    m = p + d * L * .5 + bend * L * .16; e = p + d * L * .97 + bend * L * .62; P = np.stack([p - side * w, p + side * w, m - side * w * .78, m + side * w * .78, e], 1).reshape(-1, 3); a = np.arange(n)[:, None] * 5; F = np.concatenate([a + [0, 1, 3], a + [0, 3, 2], a + [2, 3, 4]], 0)
    u0 = np.array([0, .3, .5])[kind.astype(int)]; uw = np.array([.3, .2, .5])[kind.astype(int)]; u = u0 + uw * (.04 + .92 * sh); UV = np.stack([np.stack([u - .0006, u * 0 + .002], 1), np.stack([u + .0006, u * 0 + .002], 1), np.stack([u - .0006, u * 0 + .006], 1), np.stack([u + .0006, u * 0 + .006], 1), np.stack([u, u * 0 + .010], 1)], 1).reshape(-1, 2)
    nor = nn * .75 + d * .10 + np.where(kind[:, None] == 1, np.array([[0, .6, 0]]), 0); nor /= np.linalg.norm(nor, axis=1, keepdims=True); return P, F, UV, np.repeat(nor, 5, 0), tree.query(np.repeat(p, 5, 0))[1]
def make(name, P, F, UV, nor, w, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], F.tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', UV[F.ravel()].ravel()); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.materials.append(mat); setup(ob, nor, w); return ob
def eyes(seg, rings):
    """eyeball front with a real cornea bulge, looking a little down like someone who watches the ground ahead"""
    PP, FF, UU, NN = [], [], [], []; quad = {'a': (0, .5), 'b': (.5, .5), 'c': (0, 0)}[ID]; full = np.radians(65)
    for s, (cx, cy, cz, R) in zip((-1, 1), D['eyes']):
        tilt = np.radians(-5.0); yaw = np.radians(1.2) * -s; f = np.array([math.sin(yaw), math.cos(yaw) * math.cos(tilt), math.sin(tilt)]); right = np.cross(f, [0, 0, 1.]); right /= np.linalg.norm(right); upv = np.cross(right, f); base = sum(len(x) for x in PP)
        limb = math.asin(6.3e-3 / R); rc = 8.3e-3; zc = R * math.cos(limb) - math.sqrt(rc * rc - (R * math.sin(limb)) ** 2); th = np.r_[0, np.linspace(limb * .22, limb, rings // 2), np.linspace(limb, full * .98, rings - rings // 2 + 1)[1:]]
        for i, t in enumerate(th):
            rad, dep = R * math.sin(t), R * math.cos(t)
            if t < limb: dep = zc + math.sqrt(rc * rc - rad * rad)
            for j in range(1 if i == 0 else seg):
                a = 2 * math.pi * j / seg; dr = right * math.cos(a) + upv * math.sin(a); PP.append((np.array([cx, cy, cz]) + dr * rad + f * dep)[None]); k = ss(limb * .86, limb * 1.12, np.float64(t)); n = (dr * rad + f * (dep - zc)) / rc * (1 - k) + (dr * math.sin(t) + f * math.cos(t)) * k; NN.append((n / np.linalg.norm(n))[None]); q = t / full * .98 * .25; UU.append([[quad[0] + .25 + q * math.cos(a), quad[1] + .25 + q * math.sin(a)]])
        idx = lambda i, j: base + (0 if i == 0 else 1 + (i - 1) * seg + j % seg)
        for i in range(len(th) - 1):
            for j in range(seg):
                if i == 0: FF.append((idx(0, 0), idx(1, j), idx(1, j + 1)))
                else: FF += [(idx(i, j), idx(i + 1, j), idx(i + 1, j + 1)), (idx(i, j), idx(i + 1, j + 1), idx(i, j + 1))]
    P, F, U_, N_ = np.concatenate(PP), np.array(FF), np.concatenate(UU), np.concatenate(NN); t = P[F]; g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); flip = (g * N_[F].mean(1)).sum(1) < 0; F[flip] = F[flip][:, ::-1]; w = np.zeros((len(P), len(names))); w[:, names.index('head')] = 1; return P, F, U_, N_, w
skin, eye = material('skin', (.55, .36, .28), .5), material('eye', (.5, .5, .5), .06)
hi, n1, w1 = reduced('skin', TRIS); H = D['hair']; P, F, U_, NN, src = ribbons(H); hr = make('hair', P, F, U_, NN, WW[src], skin); el = make('eyes', *eyes(32, 10), eye)
hi.data.materials.clear(); hi.data.materials.append(skin)
nor = np.concatenate([n1, NN]); ww = np.concatenate([w1, WW[src]]); bpy.ops.object.select_all(action='DESELECT'); hr.select_set(True); hi.select_set(True); bpy.context.view_layer.objects.active = hi; bpy.ops.object.join(); hi.name = 'body'; setup(hi, nor, ww)
print(ID, 'hair triangles', len(F), 'body vertices', len(hi.data.vertices)); body.name = 'fine'; hi.name = 'body'
lo, *_ = reduced('body_lo', LOW); lo.data.materials.clear(); lo.data.materials.append(skin); le = make('eyes_lo', *eyes(14, 5), eye); body.hide_render = lo.hide_render = le.hide_render = True
os.makedirs(DST, exist_ok=True); export(f'{DST}/body_{ID}.glb', [rig, hi, el]); export(f'{DST}/body_{ID}.lo.glb', [rig, lo, le])
if '--look' in sys.argv:
    pic, tx = sys.argv[sys.argv.index('--look') + 1:][:2]; os.makedirs(pic, exist_ok=True); t4 = f'{tx}/4k/skin_{ID}'; t4 = t4 if os.path.exists(t4 + '/color.webp') else f'{tx}/2k/skin_{ID}'
    for m, im in ((skin, {k: f'{t4}/{k}.webp' for k in ('color', 'normal', 'orm')}), (eye, {'color': f'{tx}/shared/eye.webp'})): material(m.name, images=im)
    b = next(n for n in skin.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Weight'].default_value = 0
    n = next(n for n in skin.node_tree.nodes if n.type == 'NORMAL_MAP'); n.inputs['Strength'].default_value = .6; z = ez - .03
    for nme, kw in {'f': dict(target=(0, .06, z), dist=.95, yaw=0, height=ez), 'q': dict(target=(0, .06, z), dist=.95, yaw=48, height=ez + .02), 'p': dict(target=(0, .03, z), dist=.95, yaw=95, height=ez), 'e': dict(target=(.012, .13, ez - .008), dist=.42, yaw=14, height=ez)}.items(): preview(f'{pic}/{ID}_{nme}.png', size=(760, 860) if nme != 'e' else (1100, 760), lens=85, samples=20, **kw)
    h_ = D['J_hand_r'][0]; m_ = D['J_middle_01_r'][0]; c = (h_ + m_) / 2; cam = None; preview(f'{pic}/{ID}_h.png', target=tuple(c + (m_ - h_) * .35), dist=.75, yaw=75, height=c[2] + .45, size=(760, 760), lens=85, samples=20)
