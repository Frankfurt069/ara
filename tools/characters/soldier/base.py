"""The man himself: uniform, boots, gloves, balaclava, eyes. High mesh and light mesh with weights and UVs in one atlas -> <W>/base.blend"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import uvtools as U, design
from scipy.spatial import cKDTree
MAT = ['cloth', 'boot', 'tongue', 'sole', 'lace', 'ring', 'glove', 'knit', 'skin', 'eye']
reset(); h = human(); L = h.lift; J = lambda n: joint(h, n); rig = h.armature(); full = h.mesh('full', ['body']); h.skin(full, rig); skin = h.mesh('collider', ['helper-tights'])
def setmat(ob, ids): ob.data.attributes.new('mat', 'INT', 'FACE').data.foreach_set('value', np.asarray(ids, np.int32) if np.ndim(ids) else np.full(len(ob.data.polygons), ids, np.int32)); return ob
def hullify(X, z0, z1, k, sel=None):
    """Cloth spans hollows of the body: every slice moves towards its convex outline."""
    from scipy.spatial import ConvexHull
    Y = X.copy(); on = (X[:, 2] > z0 - .02) & (X[:, 2] < z1 + .02) & (np.abs(X[:, 0]) < .3) if sel is None else sel
    for z in np.arange(z0, z1, .01):
        m = on & (np.abs(X[:, 2] - z) < .012); i = np.flatnonzero(on & (X[:, 2] >= z) & (X[:, 2] < z + .01))
        if m.sum() < 9 or not len(i): continue
        q = X[m, :2]; c = np.array([0, (q[:, 1].max() + q[:, 1].min()) / 2]); hq = q[ConvexHull(q).vertices] - c; e = np.roll(hq, -1, 0) - hq; p = X[i, :2] - c; r = np.linalg.norm(p, axis=1); d = p / r[:, None]
        cr = hq[None, :, 0] * e[None, :, 1] - hq[None, :, 1] * e[None, :, 0]; dn = d[:, None, 0] * e[None, :, 1] - d[:, None, 1] * e[None, :, 0]; t = np.where(np.abs(dn) > 1e-12, cr / np.where(np.abs(dn) > 1e-12, dn, 1), 1e9); s = np.where(np.abs(e[None, :, 0]) > np.abs(e[None, :, 1]), (d[:, None, 0] * t - hq[None, :, 0]) / np.where(np.abs(e[None, :, 0]) > 1e-12, e[None, :, 0], 1), (d[:, None, 1] * t - hq[None, :, 1]) / np.where(np.abs(e[None, :, 1]) > 1e-12, e[None, :, 1], 1)); t = np.where((s >= -1e-6) & (s <= 1 + 1e-6) & (t > 0), t, 1e9).min(1); R = np.where(t < 1, t, r); w = k * float(ss(z0 - .001, z0 + .04, z + .005) if z0 < .93 else 1) * float(ss(z1, z1 - .06, z)); Y[i, :2] = c + d * (r + (R - r) * w)[:, None]
    return Y
def load(name): d = np.load(f'{W}/{name}.npz'); return d['V'], [tuple(f) for f in d['F']] + [tuple(f) for f in d['T']]
def mid_eye():
    e = h.fitted('tmp', 'makehuman/makehuman/data/eyes/high-poly/high-poly.mhclo'); c = coords(e); r = c[c[:, 0] > 0].mean(0); bpy.data.objects.remove(e); return r
def folds(ob, kind):
    """Creases where joints bend and where cloth piles up: thin ridges across the limb, on top of the simulated drape."""
    X = coords(ob); N = vnormals(ob); D = np.zeros(len(X)); limbs = [('r-upper-leg', 'r-knee', 'r-ankle'), ('l-upper-leg', 'l-knee', 'l-ankle')] if kind == 't' else [('r-shoulder', 'r-elbow', 'r-hand'), ('l-shoulder', 'l-elbow', 'l-hand')]
    for i, (a, b, c) in enumerate(limbs):
        a, b, c = J(a), J(b), J(c); t, q, d = limb_frame(X, a, b, c); lu = np.linalg.norm(b - a); lv = np.linalg.norm(c - b); on = (np.sign(X[:, 0]) == np.sign(a[0])) & (np.abs(X[:, 0]) > (.0 if kind == 't' else abs(a[0]) - .03)); f = unit(X - q); y = f[:, 1]
        g = lambda m, s: np.exp(-((t - m) / s) ** 2)
        if kind == 't': m = .85 * g(lu, .085) * (.45 + .55 * ss(.4, -.6, y)) + .55 * g(.10, .07) * ss(-.2, .5, y) + .9 * ss(lu + .16, lu + .30, t) + .16
        else: m = .95 * g(lu, .075) * (.4 + .6 * ss(-.4, .5, y)) + .8 * ss(lu + lv * .55, lu + lv * .9, t) + .45 * g(.02, .06) + .16
        for k in np.flatnonzero(on & (m > .02)):
            p = X[k]; tt = t[k] + .030 * f[k, 0] * np.sin(3 * i + 9 * t[k]) + .018 * f[k, 1]; v = Vector((tt * 25, f[k, 0] * 1.15 + i * 9, f[k, 1] * 1.15)); w = mnoise.noise(Vector((tt * 9, f[k, 0] * 1.4, f[k, 1] * 1.4 + 20 + i))) * .5
            r = (1 - min(1, abs(mnoise.noise(v + Vector((w, w, 0)))) * 2.6)) ** 1.6; r2 = (1 - min(1, abs(mnoise.noise(v * 1.9 + Vector((4, w, 7)))) * 2.6)) ** 2; D[k] = m[k] * (.0085 * r + .0032 * r2 - .003)
    X += N * D[:, None]; X = laplace(X, edges(ob), 2, .5); set_coords(ob, X)
# ---------------------------------------------------------------- boots
bd = dict(np.load(W + '/boot.npz')); boots = {}
q = bd['V'][(bd['V'][:, 2] < 12)]; rows = []                                     # the plate between the lugs, else one looks into the boot from below
for y in np.linspace(q[:, 1].min() + 3, q[:, 1].max() - 3, 44):
    e = q[np.abs(q[:, 1] - y) < 5, 0]; a, b = e.min() + 2.5, e.max() - 2.5; rows.append([[a + (b - a) * t, y, 5.5] for t in np.linspace(0, 1, 9)])
G = np.array(rows); i = np.arange(43 * 9).reshape(43, 9)[:, :8].ravel(); n0 = len(bd['V']); f = np.concatenate([np.stack([i, i + 9, i + 1], 1), np.stack([i + 1, i + 9, i + 10], 1)]) + n0
bd['V'] = np.vstack([bd['V'], G.reshape(-1, 3)]); bd['F'] = np.vstack([bd['F'], f]); bd['M'] = np.concatenate([bd['M'], np.full(len(f), 2)])
for s, k in (('r', 1), ('l', -1)):
    B = rig.data.bones; a, b = np.array(B['foot_' + s].head_local), np.array(B['ball_' + s].head_local); d = b - a; t = math.atan2(d[0] * k, d[1]); V = bd['V'] / 1000 * [1, 1, 1]; c, q = math.cos(t), math.sin(t); X = np.stack([V[:, 0] * c + V[:, 1] * q, -V[:, 0] * q + V[:, 1] * c, V[:, 2]], 1) * [k, 1, 1]; X[:, :2] += a[:2]
    F = bd['F'] if k > 0 else bd['F'][:, ::-1]; boots[s] = setmat(make('boot_' + s, X, F), np.array([1, 2, 3, 4, 5])[bd['M']]); print('boot', s, 'heading', math.degrees(t), 'ankle to ball', np.linalg.norm(d[:2]))
# ---------------------------------------------------------------- trousers: drawn in over the boot shaft
V, F = load('trousers'); V = hullify(V, .90, 1.075, .85); tr = make('trousers', V, F); bs = {s: tree(boots[s]) for s in 'lr'}
bm = bmesh.new(); bm.from_mesh(tr.data); low = [e for e in bm.edges if e.is_boundary and e.verts[0].co.z < .4]
for f_in, dz in ((.10, -.012), (.45, -.022), (1.0, -.026), (1.12, -.016)):
    r = bmesh.ops.extrude_edge_only(bm, edges=low); vs = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; low = [e for e in r['geom'] if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]
    if f_in == .10: org = {v: v.co.copy() for v in vs}
    else: org = {v: min(prev, key=lambda p: (p[0] - v.co).length_squared)[1] for v in vs}
    prev = []
    for v in vs:
        o = org[v]; s = 'r' if o.x > 0 else 'l'; c = np.array(rig.data.bones['foot_' + s].head_local); ctr = Vector((c[0], c[1] - .003, o.z + dz - .012)); dr = Vector((o.x - ctr.x, o.y - ctr.y, 0)); hit = bs[s].ray_cast(ctr + dr.normalized() * .12, -dr.normalized()); rb = .12 - hit[3] + .002 if hit[0] else .05
        v.co = ctr + dr.normalized() * (dr.length + (rb - dr.length) * f_in); v.co.z = o.z + dz; prev.append((v.co.copy(), o))
bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(tr.data); bm.free()
# ---------------------------------------------------------------- jacket: flat below the vest, outside of the trousers, thick hem
V, F = load('jacket'); ja = make('jacket', V, F); bisect(ja, (0, 0, .945), (0, 0, -1)); st = tree(skin); tt = tree(tr); X = hullify(coords(ja), .94, 1.12, .9)
for s in 'lr':                                                                  # buttoned cuffs close round the glove
    a, b, c = J(s + '-shoulder'), J(s + '-elbow'), J(s + '-hand'); t, q, d = limb_frame(X, a, b, c); lu, lv = np.linalg.norm(b - a), np.linalg.norm(c - b); m = (np.sign(X[:, 0]) == np.sign(a[0])) & (np.abs(X[:, 0]) > abs(a[0])); r = np.linalg.norm(X - q, axis=1); k = ss(lu + lv * .74, lu + lv * .92, t) * m; tg = np.minimum(r, .0405 + .10 * (r - r[m & (t > lu + lv * .9)].mean())); X = q + (X - q) * (1 + (tg / np.maximum(r, 1e-6) - 1) * k)[:, None]
def clear(X, t, gap, top=9):
    for i, p in enumerate(X):
        if p[2] > top: continue
        q, n, f, d = t.find_nearest(Vector(p)); s = (Vector(p) - q).dot(n)
        if s < gap: X[i] = np.array(Vector(p) + n * (gap - s))
    return X
for i, p in enumerate(X):
    if abs(p[0]) < .20 and 1.0 < p[2] < 1.47:
        q, n, f, d = st.find_nearest(Vector(p)); lim = .0085
        if d > lim: X[i] = np.array(q + (Vector(p) - q) * (lim / d))
X = laplace(X, edges(ja), 2, .5, (np.abs(X[:, 0]) < .2) * 1.); X = clear(X, tt, .005, 1.05); X = laplace(X, edges(ja), 2, .5, X[:, 2] < 1.06); X = clear(X, tt, .003, 1.05); set_coords(ja, X)
bm = bmesh.new(); bm.from_mesh(ja.data); e = [x for x in bm.edges if x.is_boundary]                       # turned-in hem at the waist, cuffs and collar
for k in (.004, .016):
    r = bmesh.ops.extrude_edge_only(bm, edges=e); vs = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; e = [x for x in r['geom'] if isinstance(x, bmesh.types.BMEdge) and x.is_boundary]; bm.normal_update()
    for v in vs:
        q, n, f, d = (st if v.co.z > 1.0 or abs(v.co.x) > .25 else tt).find_nearest(v.co); v.co -= n * (.003 if k < .01 else .001); inward = Vector((0, 0, 1)) if abs(v.co.x) < .25 and v.co.z < 1 else Vector((0, 0, -1)) if v.co.z > 1.4 else (Vector((math.copysign(.18, v.co.x), 0, 1.43)) - v.co).normalized(); v.co += inward * (k if k > .01 else 0)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(ja.data); bm.free(); folds(tr, 't'); folds(ja, 'j'); JP = {n: J(n) for n in design.JOINTS}; np.savez(W + '/joints.npz', **JP, eye=[*mid_eye()]); [set_coords(o, coords(o) + vnormals(o) * design.relief(design.cut(coords(o), JP))[:, None]) for o in (tr, ja)]; [setmat(o, 0) for o in (tr, ja)]
bpy.data.objects.remove(tr) if False else None
drop = [v.index for v in tr.data.vertices if v.co.z > 1.03]; bm = bmesh.new(); bm.from_mesh(tr.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in drop], context='VERTS'); bm.to_mesh(tr.data); bm.free()
# ---------------------------------------------------------------- gloves and head from the body
w = h.weights(); hw = w[:, [i for i, n in enumerate(h.bones) if n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]].sum(1); hd = w[:, [h.bones.index(n) for n in ('head', 'neck_01')]].sum(1); wr = {s: np.array(rig.data.bones['hand_' + s].head_local) for s in 'lr'}
gl = h.mesh('gloves', ['body'], lambda f: max(hw[i] for i in f) > .3 or min(np.linalg.norm(h.co[f].mean(0) - wr[s]) for s in 'lr') < .085); g2 = subdivided(gl, 2, 'gloves_hi'); X = coords(g2); N = vnormals(g2); X0 = X.copy(); X = laplace(X, edges(g2), 3, .5) + N * .0019
for s in 'lr':
    B = rig.data.bones
    for f in ('index', 'middle', 'ring', 'pinky'):                                                        # padded knuckles, seams at the finger joints
        a = np.array(B[f'{f}_01_{s}'].head_local); b = np.array(B[f'{f}_01_{s}'].tail_local); up = unit(np.cross(unit(b - a), unit(np.array(B[f'index_01_{s}'].head_local) - np.array(B[f'pinky_01_{s}'].head_local)))); up = up * (1 if up[2] > 0 else -1); c = a + up * .010
        X += N * (.0030 * ss(.0135, .0105, np.linalg.norm(X0 - c, axis=1)))[:, None]
    ax = unit(np.array(B['hand_' + s].head_local) - np.array(B['lowerarm_' + s].head_local)); t = (X0 - wr[s]) @ ax; m = np.linalg.norm(X0 - wr[s], axis=1) < .12; X += N * (m * (.0022 * ss(-.018, -.022, t) * ss(-.052, -.048, t) - .0006 * np.exp(-((t + .008) / .004) ** 2)))[:, None]      # strap
set_coords(g2, X); setmat(g2, 6)
hm = h.mesh('head', ['body'], lambda f: max(hd[i] for i in f) > .30 or (abs(h.co[f].mean(0)[0]) < .12 and h.co[f].mean(0)[2] > 1.44 and hw[f].max() < .01), source_uv=False); h2 = subdivided(hm, 1, 'head_hi'); X = coords(h2); N = vnormals(h2)
eyes = h.fitted('eyes', 'makehuman/makehuman/data/eyes/high-poly/high-poly.mhclo', lambda u, v: not (u > .87 and v < .14)); ec = coords(eyes); ey = {s: ec[ec[:, 0] * k > 0].mean(0) for s, k in (('r', 1), ('l', -1))}; mid = (ey['r'] + ey['l']) / 2; half = abs(ey['r'][0])
q = np.stack([X[:, 0] / (half + .030), (X[:, 2] - mid[2] - .002 - .010 * np.exp(-(X[:, 0] / .018) ** 2) * (X[:, 2] < mid[2])) / .021], 1); r = (np.abs(q[:, 0]) ** 3.2 + np.abs(q[:, 1]) ** 3.2) ** (1 / 3.2); k = ss(1.0, 1.10, r) + (X[:, 1] < mid[1] - .035); k = np.clip(k, 0, 1)
S = laplace(X, edges(h2), 40, .5); S2 = laplace(X, edges(h2), 22, .5); Y = X * (1 - k[:, None]) + (np.where((np.abs(X[:, 0]) > .06)[:, None], S, S2) + N * .0035) * k[:, None]; Y += N * (.0016 * ss(1.02, 1.08, r) * ss(1.30, 1.22, r) * (X[:, 1] > mid[1] - .03))[:, None]; out = ((Y - X) * N).sum(1); Y += N * (np.maximum(.0022 - out, 0) * k)[:, None]
wob = np.array([mnoise.noise(Vector((p[0] * 18, p[1] * 18, p[2] * 70))) for p in Y]); Y += N * (wob * .0030 * k * ss(mid[2] - .075, mid[2] - .13, Y[:, 2]))[:, None]; set_coords(h2, Y); kf = np.array([np.mean([k[i] for i in p.vertices]) for p in h2.data.polygons]); setmat(h2, np.where(kf > .5, 7, 8))
eyes.data.uv_layers.active.name = 'UVMap'; setmat(eyes, 9)
for o, g in ((tr, 0), (ja, 0), (boots['r'], 1), (boots['l'], 1), (g2, 2), (h2, 3), (eyes, 3)): o.data.attributes.new('grp', 'INT', 'FACE').data.foreach_set('value', np.full(len(o.data.polygons), g, np.int32))
# ---------------------------------------------------------------- light meshes, weights, unwrap
def stiffen(o):
    """Cloth under the plates moves with the plates (same rule as in export.py), boots never lose their foot."""
    names = [b.name for b in rig.data.bones]; Wt = np.zeros((len(o.data.vertices), len(names))); vg = [g.name for g in o.vertex_groups]
    for v in o.data.vertices:
        for g in v.groups: Wt[v.index, names.index(vg[g.group])] = g.weight
    X = coords(o)
    if 'boot' in o.name: bad = Wt.sum(1) < .5; Wt[bad] = 0; Wt[bad, names.index(('ball_' if False else 'foot_') + o.name[-1])] = 1; print('boot points without weight', bad.sum())
    else: k = ss(.165, .125, np.abs(X[:, 0])) * ss(1.10, 1.17, X[:, 2]) * ss(1.50, 1.44, X[:, 2]) * .92; pl = np.zeros(len(names)); pl[names.index('spine_02')] = .3; pl[names.index('spine_03')] = .7; Wt = Wt * (1 - k[:, None]) + pl * k[:, None]
    write_weights(o, Wt, names)
def low(ob, n, name): o = copy(ob, name); return decimate(o, n)
hi = [tr, ja, boots['r'], boots['l'], g2, h2, eyes]; tgt = [3900, 5700, 1700, 1700, 2900, 1500, 260]; lo = [low(o, n, 'lo_' + o.name) for o, n in zip(hi, tgt)]; print([(o.name, len(tris(o))) for o in lo])
for o in lo:
    n = o.name
    if n == 'lo_jacket':                                                       # nobody sees the cloth below the plates
        X = coords(o); hid = ((np.abs(X[:, 0]) < .124) & (X[:, 2] > 1.178) & (X[:, 2] < np.where(np.abs(X[:, 0]) < .055, 1.412, 1.445))) | ((np.abs(X[:, 0]) < .19) & (X[:, 2] > 1.185) & (X[:, 2] < 1.278)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(hid[v.index] for v in f.verts)], context='FACES'); bm.to_mesh(o.data); bm.free()
    if n == 'lo_eyes': rigid(o, rig, 'head'); continue
    for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
    o.data.uv_layers.new(name='UVMap')
    if 'boot' in n: transfer_weights(full, o, rig, [x + '_' + n[-1] for x in ('calf', 'foot', 'ball')]); stiffen(o)
    elif 'head' in n: transfer_weights(full, o, rig, ['head', 'neck_01', 'spine_03', 'clavicle_l', 'clavicle_r'])
    elif 'gloves' in n: transfer_weights(full, o, rig)
    else: transfer_weights(full, o, rig, [b.name for b in rig.data.bones if not b.name.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'head', 'foot', 'ball'))]); soften_weights(o, h, 5); n == 'lo_jacket' and stiffen(o)
    if n in ('lo_trousers', 'lo_jacket'): U.unwrap(o, U.face_regions(o, h), rig)
    else: U.smart(o, 72 if 'head' in n else 66)
scale = {'lo_trousers': 1, 'lo_jacket': 1.05, 'lo_boot_r': 1.05, 'lo_boot_l': 1.05, 'lo_gloves': 1.25, 'lo_head': 1.7, 'lo_eyes': 1.6}
bm = bmesh.new(); bm.from_mesh(lo[-1].data); uvl = bm.loops.layers.uv.active; src = bm.loops.layers.float_vector.new('suv'); [lp.__setitem__(src, Vector((*lp[uvl].uv, 0))) for f in bm.faces for lp in f.loops]; bm.to_mesh(lo[-1].data); bm.free()
for o in lo: o.data.attributes.new('dens', 'FLOAT', 'FACE').data.foreach_set('value', np.full(len(o.data.polygons), scale[o.name.replace('_hi','')], 'f'))
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in lo]; bpy.context.view_layer.objects.active = lo[0]; bpy.ops.object.join(); base = lo[0]; base.name = 'base'
def pack(ob, margin=.0022):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    n = len(ob.data.loops); a = np.zeros(n * 2); u = ob.data.uv_layers['UVMap'].data; u.foreach_get('uv', a); d = np.zeros(len(ob.data.polygons)); ob.data.attributes['dens'].data.foreach_get('value', d); lt = np.zeros(len(d), int); ob.data.polygons.foreach_get('loop_total', lt); a = a.reshape(-1, 2) * np.repeat(d, lt)[:, None]; u.foreach_set('uv', a.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=margin, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
pack(base); print('base', len(tris(base)), 'atlas metres', U.texel_metres(base))
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in hi]; bpy.context.view_layer.objects.active = hi[0]; bpy.ops.object.join(); hi[0].name = 'base_hi'; print('hi', len(tris(hi[0])))
for o in list(bpy.data.objects):
    if o.name not in ('base', 'base_hi', 'rig', 'full'): bpy.data.objects.remove(o)
full.hide_render = True; bpy.ops.wm.save_as_mainfile(filepath=W + '/base.blend')
cols = {}
for o, dx in ((base, 0), (hi[0], 0)):
    o.data.materials.clear(); [o.data.materials.append(material(MAT[i], c, .8)) for i, c in enumerate([(.17, .18, .13), (.08, .06, .045), (.10, .08, .06), (.02, .02, .02), (.05, .045, .03), (.1, .1, .1), (.05, .05, .045), (.03, .03, .03), (.5, .33, .25), (.6, .6, .6)])]
    m = np.zeros(len(o.data.polygons), np.int32); o.data.attributes['mat'].data.foreach_get('value', m); o.data.polygons.foreach_set('material_index', m)
for n, o in (('hi', hi[0]), ('lo', base)):
    base.hide_render = o is not base; hi[0].hide_render = o is base; preview(f'{W}/base_{n}.png', target=(0, 0, .93), dist=5.2, size=(900, 900), samples=8, yaw=25 if n == 'hi' else 200)
hi[0].hide_render = False; base.hide_render = True; preview(f'{W}/base_head.png', target=(0, .05, 1.62), dist=1.3, height=1.62, size=(700, 700), samples=8); preview(f'{W}/base_hand.png', target=tuple(np.array(rig.data.bones['hand_r'].tail_local)), dist=1.3, height=1.3, yaw=40, size=(700, 700), samples=8)
