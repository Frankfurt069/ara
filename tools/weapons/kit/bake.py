"""Everything the painter needs per texel: position, normals, tangent frame (exact, own rasteriser), shadows, hollows and edges (Cycles), rounding of hard edges."""
import bpy, math, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
def raster(px, res):
    """px: (n, 3, 2) corner positions in pixels, row 0 at the top. Returns triangle number per texel (-1 = none) and two barycentric weights."""
    tid = np.full(res * res, -1, 'i4'); B = np.zeros((res * res, 2), 'f4'); lo = np.maximum(np.ceil(px.min(1) - 0.5).astype('i8'), 0); hi = np.minimum(np.floor(px.max(1) - 0.5).astype('i8'), res - 1); w = hi - lo + 1; ok = (w > 0).all(1); n = np.where(ok, w[:, 0] * w[:, 1], 0); order = np.flatnonzero(n); twice = []
    d = (px[:, 1, 0] - px[:, 0, 0]) * (px[:, 2, 1] - px[:, 0, 1]) - (px[:, 1, 1] - px[:, 0, 1]) * (px[:, 2, 0] - px[:, 0, 0]); cum = np.cumsum(n[order]); parts = np.split(order, np.flatnonzero(np.diff(cum // 3_000_000)) + 1)
    def go(ix):
        k = n[ix]; t = np.repeat(ix, k); o = np.arange(len(t)) - np.repeat(np.cumsum(k) - k, k); W = w[t, 0]; x, y = lo[t, 0] + o % W, lo[t, 1] + o // W; X, Y = x + 0.5, y + 0.5; a, b, c = px[t, 0], px[t, 1], px[t, 2]; D = d[t]; D = np.where(np.abs(D) < 1e-12, 1e-12, D)
        u = ((b[:, 0] - X) * (c[:, 1] - Y) - (b[:, 1] - Y) * (c[:, 0] - X)) / D; v = ((c[:, 0] - X) * (a[:, 1] - Y) - (c[:, 1] - Y) * (a[:, 0] - X)) / D; m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6); return (y[m] * res + x[m]), t[m], np.stack([u[m], v[m]], 1).astype('f4')
    with ThreadPoolExecutor(3) as ex:
        for i, t, b in ex.map(go, parts): k = tid[i] >= 0; k |= np.bincount(i, minlength=1)[i] > 1 if len(i) else k; twice.append(t[k]); tid[i] = t; B[i] = b
    return tid, B, np.concatenate(twice) if twice else np.zeros(0, int)
def tangents(P, N, UV):
    """Corner tangents (xyz, w) as glTF wants them: +Y of the normal map points up in the picture. Averaged over corners that share position, normal and UV."""
    e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; a, b = UV[:, 1] - UV[:, 0], UV[:, 2] - UV[:, 0]; det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; sg = np.where(det < 0, -1.0, 1.0); T = (e1 * b[:, 1:2] - e2 * a[:, 1:2]) * sg[:, None]
    key = np.column_stack([np.round(P.reshape(-1, 3), 3), np.round(N.reshape(-1, 3), 2), np.round(UV.reshape(-1, 2), 6), np.repeat(sg, 3)]); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); C = np.repeat(T, 3, 0); S = np.stack([np.bincount(inv, C[:, k]) for k in range(3)], 1)[inv]; n = N.reshape(-1, 3); S -= n * (S * n).sum(1, keepdims=True); L = np.linalg.norm(S, axis=1, keepdims=True)
    alt = np.cross(n, np.where(np.abs(n[:, :1]) < 0.9, [[1, 0, 0]], [[0, 1, 0]])); S = np.where(L > 1e-9, S / np.maximum(L, 1e-12), alt / np.linalg.norm(alt, axis=1, keepdims=True)); w = -np.repeat(sg, 3)   # v runs down, so the bitangent (up) needs the opposite sign
    return np.column_stack([S, w]).reshape(-1, 3, 4)
def _scene(P, UV, res, name):
    n = len(P); me = bpy.data.meshes.new(name); me.vertices.add(3 * n); me.vertices.foreach_set('co', P.astype('f').ravel()); me.loops.add(3 * n); me.loops.foreach_set('vertex_index', np.arange(3 * n, dtype='i4')); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, 3 * n, 3, dtype='i4')); l = me.uv_layers.new(name='UVMap')
    uv = UV.reshape(-1, 2).copy(); uv[:, 1] = 1 - uv[:, 1]; l.data.foreach_set('uv', uv.astype('f').ravel()); me.update(); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def _cycles(o, nodes, res, spp):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = spp; S.cycles.use_adaptive_sampling = False; S.cycles.use_denoising = False; S.render.threads_mode = 'FIXED'; S.render.threads = 4; im = bpy.data.images.new('b', res, res, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0)
    m = bpy.data.materials.new('b'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new; out, em, cb, ti = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'), N('ShaderNodeCombineColor'), N('ShaderNodeTexImage'); ti.image = im; L(cb.outputs[0], em.inputs[0]); L(em.outputs[0], out.inputs[0])
    for i, (dist, inside) in enumerate(nodes): a = N('ShaderNodeAmbientOcclusion'); a.samples = 1; a.inside = inside; a.inputs['Distance'].default_value = dist; L(a.outputs['AO'], cb.inputs[i])
    o.data.materials.clear(); o.data.materials.append(m); nt.nodes.active = ti; ti.select = True
    for x in bpy.data.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o; S.render.bake.margin = 0; bpy.ops.object.bake(type='EMIT', margin=0, use_clear=False); a = np.empty(res * res * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(res, res, 4)[::-1].copy(); bpy.data.images.remove(im); bpy.data.objects.remove(o); return a
def _fill(a, mask, sigma=0.95):
    """Blur inside the islands only and carry values over their borders."""
    from scipy.ndimage import gaussian_filter, distance_transform_edt
    k = mask.astype('f'); w = gaussian_filter(k, sigma); out = np.stack([gaussian_filter(a[..., i] * k, sigma) for i in range(a.shape[2])], 2) / np.maximum(w, 1e-4)[..., None]; far = w < 0.02; i = distance_transform_edt(far, return_distances=False, return_indices=True); return out[i[0], i[1]]
def run(m, opt):
    t0 = time.time(); d, j = m.load(); res = j['size'] // (4 if 'quick' in opt else 1); half = res // 2; P, N, UV, piece = d['P'], d['N'], d['UV'], d['piece']; T = tangents(P, N, UV); np.save(f'{m.work}/tan.npy', T.astype('f4')); b = d['baked']; ix = np.flatnonzero(b); tid, B, double = raster(UV[ix] * res, res); on = np.flatnonzero(tid >= 0); t = ix[tid[on]]; B = B[on]; w = np.column_stack([B, 1 - B.sum(1)]).astype('f4')
    mix = lambda A: np.einsum('ij,ijk->ik', w, A[t].astype('f4')); pos = mix(P); nor = mix(N); nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9; tan = mix(T[..., :3]); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9; sg = T[t, 0, 3].astype('i1'); pid = piece[t]
    print(f'{len(on) / res / res * 100:.0f} % of the atlas used, {len(double)} texels covered twice, {time.time() - t0:.0f} s', flush=True); len(double) > len(on) * 0.002 and print('WARNING: overlapping UVs in ' + ', '.join(f'{j["pieces"][i]["label"]} {c}' for i, c in sorted(enumerate(np.bincount(piece[ix[double]], minlength=len(j['pieces']))), key=lambda t: -t[1])[:6] if c))
    nn = _round(m, d, j, pos, nor, pid, t, P); print(f'edges rounded, {time.time() - t0:.0f} s', flush=True)
    # shadows: moving nodes and separate files do not shade each other
    pcs = j['pieces']; grp = {}; g = np.array([grp.setdefault((p['file'], p['node'] if j['files'][p['file']]['nodes'][p['node']]['moves'] else ''), len(grp)) for p in pcs]); solid = np.array([p['mat'] not in ('glass', 'reticle') for p in pcs]); bpy.ops.wm.read_factory_settings(use_empty=True); keep = solid[piece]
    A = P[keep] + (g[piece[keep]] * 4000.0)[:, None, None] * np.array([1, 0, 0]); u = UV[keep].copy(); off = ~b[keep]; u[off] = -5; spp = 6 if 'quick' in opt else 14; a1 = _cycles(_scene(A, u, half, 'a'), [(38, False), (3.0, False)], half, spp); print(f'shadows, {time.time() - t0:.0f} s', flush=True)
    C = P[b] + (piece[b] % 40 * 900.0)[:, None, None] * np.array([1, 0, 0]) + (piece[b] // 40 * 900.0)[:, None, None] * np.array([0, 0, 1]); a2 = _cycles(_scene(C, UV[b], half, 'e'), [(1.3, True), (1.2, False), (5, True)], half, spp); print(f'edges, {time.time() - t0:.0f} s', flush=True)
    mask = a1[..., 3] > 0.5; a = _fill(np.dstack([a1[..., :2], a2[..., :3]]), mask); y, x = on // res, on % res; from scipy.ndimage import map_coordinates; q = np.stack([(y + 0.5) / 2 - 0.5, (x + 0.5) / 2 - 0.5]); S = np.stack([map_coordinates(a[..., i], q, order=1, mode='nearest') for i in range(5)], 1).astype('f4')
    np.savez(f'{m.work}/bake.npz', res=res, on=on.astype('i4'), pid=pid.astype('i4'), pos=pos, nor=nor, nn=nn, tan=tan, sg=sg, ao=S[:, 0], cav=S[:, 1], edge=1 - S[:, 2], conc=1 - S[:, 3], bulk=1 - S[:, 4]); print(f'baked, {time.time() - t0:.0f} s')
def _round(m, d, j, pos, nor, pid, t, P):
    """Bend the normals next to hard edges as a small radius would. Exact distances to the edges of the same piece."""
    from scipy.spatial import cKDTree
    E, ep = d['edges'], d['ep']; R = np.array([p['edge'] for p in j['pieces']]); tw = np.zeros(len(R), bool); out = nor.copy(); seen = set()
    for p in j['pieces']:
        if p['twin'] and p['twin'] in seen: tw[p['i']] = True
        seen.add(p['twin'])
    k = ~tw[ep] & (R[ep] > 0) if len(ep) else np.zeros(0, bool); E, ep = E[k], ep[k]
    if not len(E): return out
    L = np.linalg.norm(E[:, 3:6] - E[:, :3], axis=1); step = 0.12; n = np.maximum(1, np.ceil(L / step).astype(int)); i = np.repeat(np.arange(len(E)), n); f = (np.arange(len(i)) - np.repeat(np.cumsum(n) - n, n) + 0.5) / n[i]; Q = E[i, :3] + (E[i, 3:6] - E[i, :3]) * f[:, None]; shift = lambda p: p[:, None] * np.array([[5000.0, 0, 0]])   # keeps pieces apart in one tree
    tree = cKDTree(Q + shift(ep[i])); fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-20; rmax = R.max() * 1.05
    def go(s):
        dist, q = tree.query(pos[s].astype('f8') + shift(pid[s]), distance_upper_bound=rmax); h = np.isfinite(dist); s = np.arange(s.start, s.stop)[h] if isinstance(s, slice) else s[h]; e = i[q[h]]; p = pos[s]; a = E[e, :3]; v = E[e, 3:6] - a; f = np.clip(((p - a) * v).sum(1) / np.maximum((v * v).sum(1), 1e-12), 0, 1); D = np.linalg.norm(p - a - v * f[:, None], axis=1); r = R[pid[s]]
        A, B = E[e, 6:9], E[e, 9:12]; F = fn[t[s]]; near = np.maximum((F * A).sum(1), (F * B).sum(1)) > 0.93; mid = A + B; mid /= np.linalg.norm(mid, axis=1, keepdims=True) + 1e-9; w = np.clip(1 - D / np.maximum(r, 1e-6), 0, 1) * near; w = np.sin(w * PI2); x = nor[s] * (1 - w)[:, None] + mid * w[:, None]; return s, (x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-9)).astype('f4')
    PI2 = math.pi / 2; N = len(pos); c = 400_000
    with ThreadPoolExecutor(4) as ex:
        for s, x in ex.map(go, [slice(a, min(a + c, N)) for a in range(0, N, c)]): out[s] = x
    return out
