"""Step "uv" (Blender): thins the glove, cuts and unrolls everything, packs both hands into one square. Writes set-<name>.npz:
corner arrays P N UV, vertex numbers and the per-piece data the painter needs. Usage: uv.py glove | sleeve"""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
import bpy, pickle
from fields import *
def mesh_from(P, T):
    me = bpy.data.meshes.new('m'); me.from_pydata(np.asarray(P).tolist(), [], np.asarray(T).tolist()); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o
def decimate(P, T, target):
    o = mesh_from(P, T); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(T); m.use_collapse_triangulate = True; me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', Q); t = np.empty(len(me.polygons) * 3, 'i'); me.polygons.foreach_get('vertices', t); bpy.data.objects.remove(o); return Q.reshape(-1, 3).astype(float), t.reshape(-1, 3)
def split(T, chart):
    """Own vertices per chart. Returns source vertex per new vertex and triangles."""
    k = np.stack([np.repeat(chart, 3), T.ravel()], 1); u, inv = np.unique(k, axis=0, return_inverse=True); return u[:, 1], inv.reshape(-1, 3)
def ops(P, T, uv, fn):
    o = mesh_from(P, T); l = o.data.uv_layers.new(name='UVMap'); 
    if uv is not None: l.data.foreach_set('uv', uv[T.ravel()].astype('f').ravel())
    for x in bpy.data.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); fn(); bpy.ops.object.mode_set(mode='OBJECT'); r = np.empty(len(o.data.loops) * 2, 'f'); o.data.uv_layers.active.data.foreach_get('uv', r); out = np.zeros((len(P), 2)); out[T.ravel()] = r.reshape(-1, 2); bpy.data.objects.remove(o); return out
def area3(P, T): return np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
def area2(u, T): d, e = u[T[:, 1]] - u[T[:, 0]], u[T[:, 2]] - u[T[:, 0]]; return (d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]) / 2
def components(T, n):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]]); return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]
def unroll(p):
    """Millimetre UVs for one piece; adds src (vertex of the piece per UV vertex)."""
    P, T = p['P'], p['T']
    if 'st' in p: src, t = np.arange(len(P)), T; uv = p['st'].copy(); comp = p.get('chart', np.zeros(len(T), int)); src, t = split(T, comp); uv = p['st'][src]
    else:
        src, t = split(T, p['chart']); uv = ops(P[src], t, None, lambda: bpy.ops.uv.unwrap(method='MINIMUM_STRETCH' if p.get('stretch') else 'ANGLE_BASED', fill_holes=True, margin=0.0)); c = components(t, len(src)); fc = c[t[:, 0]]; k = c.max() + 1; a3 = np.bincount(fc, area3(P[src], t), k); s2 = area2(uv, t); a2 = np.bincount(fc, np.abs(s2), k); uv *= np.sqrt(a3 / np.maximum(a2, 1e-12))[c][:, None]; fl = np.bincount(fc, s2, k) < 0; uv[fl[c], 0] *= -1; r = np.abs(area2(uv, t)) / np.maximum(area3(P[src], t), 1e-6); print(p['name'], k, 'charts, stretch', np.round(np.percentile(r, [2, 25, 50, 75, 98]), 2))
    # the texture runs the right way round on the outside: positive area
    if area2(uv, t).sum() < 0: uv = uv * [-1, 1]
    return src, t, uv
def main(name, size):
    d = pickle.load(open(f'{WORK}/{"pieces" if name == "glove" else name}.pkl', 'rb')); pcs = d['pieces']; bpy.ops.wm.read_factory_settings(use_empty=True)
    for p in pcs:
        if p['name'] == 'glove':
            full = Lookup(p['P'], p['T']); Pd, Td = decimate(p['P'], p['T'], 28000); at = full.near(Pd); q = {k: at(p[k] if p[k].ndim > 1 else p[k][:, None]) for k in ('B', 'M', 'P0', 'N0', 'side', 'W')}; q['side'] = q['side'][:, 0]; q['M'] = norm(q['M']); q['N0'] = norm(q['N0']); p.update(q, P=Pd, T=Td)
            rig = Rig(Source()); F, t, th, r, _ = finger(rig, p['P0']); f3 = p['side'][Td].mean(1) > 0; tm = (F[Td] == 0).all(1) & (t[Td].min(1) > 38); ch = f3 * 1 + tm * 2; src, tt = split(Td, ch); c = components(tt, len(src)); fc = c[tt[:, 0]]; cnt = np.bincount(fc); 
            # crumbs along the cut lines join the other side
            small = cnt[fc] < 60; ch = np.where(small, ch ^ 1, ch); p['chart'] = ch; print('glove', len(Td), 'triangles, charts', np.bincount(ch), 'crumbs', small.sum())
    parts = []
    for i, p in enumerate(pcs): src, t, uv = unroll(p); parts.append((i, src, t, uv * p.get('dens', 1)))
    V = []; TT = []; U = []; off = 0; tag = []; X = 0
    for i, src, t, uv in parts:
        for s in pcs[i].get('sides', (0, 1)): lo = uv.min(0); V.append(uv - lo + [X, 0]); X += np.ptp(uv[:, 0]) + 3; TT.append(t + off); off += len(src); tag.append((i, s, len(src), len(t)))
    V = np.vstack(V); TT = np.vstack(TT); sc = 1 / np.sqrt(np.abs(area2(V, TT)).sum() / .62); w = ops(np.column_stack([V * sc, np.zeros(len(V))]), TT, V * sc, lambda: bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=6 / size, shape_method='CONCAVE')); lo, hi = w.min(0), w.max(0); w = (w - lo) / (hi - lo).max() * (1 - 8 / size) + 4 / size; px = np.sqrt(np.abs(area2(w, TT)).sum() / np.abs(area2(V, TT)).sum()) * size; print(f'{name}: {px:.2f} px per mm at {size}, {np.abs(area2(w, TT)).sum() * 100:.0f} % used, {len(TT)} triangles')
    w[:, 1] = 1 - w[:, 1]; out = []; a = b = 0
    for (i, s, n, m) in tag: src = parts[i][1]; out.append(dict(piece=i, side=s, src=src, T=TT[b:b + m] - a, uv=w[a:a + n])); a += n; b += m
    d['atlas'] = out; d['px'] = px; pickle.dump(d, open(f'{WORK}/{name}-uv.pkl', 'wb'))
if __name__ == '__main__': main(sys.argv[1], 4096 if sys.argv[1] == 'glove' else 4096)
