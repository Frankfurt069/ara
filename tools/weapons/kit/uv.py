"""UVs: flat faces are projected without distortion, turned and rounded strips (attribute `hint`) are unrolled, everything is packed at the wanted density."""
import bpy, bmesh, math, heapq, time, json
import numpy as np
from .model import SPECIAL
def _adj(P, piece):
    q = np.round(P.reshape(-1, 3), 3); _, i = np.unique(np.column_stack([q, np.repeat(piece, 3)]), axis=0, return_inverse=True); i = i.reshape(-1, 3); e = np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]]); e.sort(1); t = np.tile(np.arange(len(P)), 3); s = np.tile(np.zeros(len(P), int), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, t = e[o], t[o]
    same = (e[1:] == e[:-1]).all(1); cnt = np.diff(np.flatnonzero(np.r_[True, ~same, True])); start = np.flatnonzero(np.r_[True, ~same]); two = start[cnt == 2]; return i, np.stack([t[two], t[two + 1]], 1), e[two]
def _split(verts_of_tri, chart):
    """New vertex numbers so that charts do not share vertices."""
    k = np.stack([np.repeat(chart, 3), verts_of_tri.ravel()], 1); u, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return first, inv.reshape(-1, 3)
def _seam(vi, chart, q):
    """Cut closed strips open: corners of the last quarter get their own vertices where they meet the first quarter."""
    k = vi.ravel() + (vi.max() + 1) * np.repeat(chart, 3); Q = np.repeat(q, 3); u, inv = np.unique(k, return_inverse=True); a, b = np.bincount(inv, Q == 0) > 0, np.bincount(inv, Q == 3) > 0; return np.where((a & b)[inv] & (Q == 3), vi.ravel() + vi.max() + 1, vi.ravel()).reshape(-1, 3)
def _mesh(co, tri, uv=None):
    me = bpy.data.meshes.new('u'); me.from_pydata(co.tolist(), [], tri.tolist()); o = bpy.data.objects.new('u', me); bpy.context.scene.collection.objects.link(o); l = me.uv_layers.new(name='UVMap')
    if uv is not None: l.data.foreach_set('uv', uv[tri.ravel()].astype('f').ravel())
    bpy.context.view_layer.objects.active = o; o.select_set(True); return o
def _edit(o, fn):
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); fn(); bpy.ops.object.mode_set(mode='OBJECT'); u = np.empty(len(o.data.loops) * 2, 'f'); o.data.uv_layers.active.data.foreach_get('uv', u); bpy.data.objects.remove(o); return u.reshape(-1, 3, 2).astype('f8')
def charts(P, piece, fid, hint):
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(n, axis=1) + 1e-12; n /= a[:, None]; a /= 2; vi, A, E = _adj(P, piece); cosang = (n[A[:, 0]] * n[A[:, 1]]).sum(1); el = np.linalg.norm(P.reshape(-1, 3)[_first(vi)][E[:, 0]] - P.reshape(-1, 3)[_first(vi)][E[:, 1]], axis=1)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    m = len(P); chart = np.full(m, -1); h, q = hint // 4, hint % 4; x, y = A[:, 0], A[:, 1]
    ok = (h[x] == h[y]) & (h[x] > 0) & (cosang > 0.42) & (np.abs(q[x] - q[y]) != 3); _, c = connected_components(coo_matrix((np.ones(ok.sum()), (x[ok], y[ok])), (m, m)), directed=False); s = h > 0; chart[s] = c[s]; rolled = s.copy()
    nb = [[] for _ in range(m)]
    for (i, j), g, L in zip(A, cosang, el): nb[i].append((j, L)); nb[j].append((i, L))
    fa = np.bincount(fid, a); seeds = np.argsort(-(fa[fid] + a * 1e-3)); nxt = m
    for s in seeds:
        if chart[s] >= 0: continue
        chart[s] = nxt; st = [s]; sn = n[s]
        while st:
            i = st.pop()
            for j, _ in nb[i]:
                if chart[j] < 0 and n[j] @ sn > 0.60: chart[j] = nxt; st.append(j)
        nxt += 1
    # slivers join the neighbour they share the longest border with
    for _ in range(4):
        u, inv = np.unique(chart, return_inverse=True); ar = np.bincount(inv, a); mn = np.stack([np.bincount(inv, a * n[:, k]) for k in range(3)], 1); small = ar < np.maximum(1.2, 0); border = {}
        if not small.any(): break
        for (i, j), L in zip(A, el):
            p, r = inv[i], inv[j]
            if p != r:
                if small[p]: border.setdefault(p, {}); border[p][r] = border[p].get(r, 0) + L
                if small[r]: border.setdefault(r, {}); border[r][p] = border[r].get(p, 0) + L
        rl = np.zeros(len(u), bool); rl[inv[rolled]] = True; new = np.arange(len(u)); ch = 0
        for p, d in sorted(border.items(), key=lambda t: ar[t[0]]):
            r = max(d, key=d.get)
            if new[r] != r: continue
            if rl[r] or mn[p] @ mn[r] > 0.3 * np.linalg.norm(mn[p]) * np.linalg.norm(mn[r]): new[p] = r; ch += 1
        chart = new[inv]; rolled = rolled | rl[chart] if False else np.isin(chart, np.flatnonzero(rl))
        if not ch: break
    u, chart = np.unique(chart, return_inverse=True); q = np.where(h > 0, q, -1)
    for _ in range(6):                                                              # slivers take the quarter of their neighbour
        k = (chart[x] == chart[y]) & rolled[x]; i, j = x[k & (q[x] < 0) & (q[y] >= 0)], y[k & (q[x] < 0) & (q[y] >= 0)]; q[i] = q[j]; i, j = y[k & (q[y] < 0) & (q[x] >= 0)], x[k & (q[y] < 0) & (q[x] >= 0)]; q[i] = q[j]
    return chart, rolled, n, a, np.where(rolled[:, None], _seam(vi, chart, np.where(rolled, q, 1)), vi)
def _first(vi): f = np.zeros(vi.max() + 1, int); f[vi.ravel()] = np.arange(vi.size); return f
def project(P, chart, n, a):
    """Flat projection along each chart's mean normal, u axis along the gun when possible."""
    k = chart.max() + 1; m = np.stack([np.bincount(chart, a * n[:, i], k) for i in range(3)], 1); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-20; ref = np.where((np.abs(m[:, 1]) < 0.9)[:, None], [[0, 1, 0]], [[1, 0, 0]]).astype('f8'); U = ref - m * (ref * m).sum(1, keepdims=True); U /= np.linalg.norm(U, axis=1, keepdims=True); W = np.cross(m, U)
    return np.stack([(P * U[chart][:, None]).sum(2), (P * W[chart][:, None]).sum(2)], 2)
def _same_uv(vi, uv): _, inv = np.unique(np.column_stack([vi.ravel(), np.round(uv.reshape(-1, 2), 3)]), axis=0, return_inverse=True); return inv.reshape(-1, 3)
def _overlap(w, ck, k):
    """Share of texels covered twice, per chart, at 2 px per mm."""
    from .bake import raster
    out = np.zeros(k)
    ids = np.unique(ck); lo = np.full((k, 2), 1e9); np.minimum.at(lo, np.repeat(ck, 3), w.reshape(-1, 2)); hi = np.full((k, 2), -1e9); np.maximum.at(hi, np.repeat(ck, 3), w.reshape(-1, 2)); ext = (hi - lo) * 2 + 4; order = ids[np.argsort(-ext[ids, 1])]; pos = np.zeros((k, 2)); x = y = row = 0; W = int(max(2048, ext[ids, 0].max() + 2))
    for c in order:
        if x + ext[c, 0] > W: x = 0; y += row; row = 0
        pos[c] = x, y; x += ext[c, 0]; row = max(row, ext[c, 1])
    H = int(max(W, y + row + 2)); _, _, tw = raster((w - lo[ck][:, None]) * 2 + pos[ck][:, None], H); s = np.abs(signed(w)) * 4; tot = np.bincount(ck, s, k); return np.bincount(ck[tw], minlength=k) / 2 / np.maximum(tot, 1)
def signed(uv): d, e = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; return 0.5 * (d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0])
def run(m):
    d, j = m.load(False); P, piece = d['P'], d['piece']; pcs = j['pieces']; bpy.ops.wm.read_factory_settings(use_empty=True); special = np.array([p['mat'] in SPECIAL for p in pcs])[piece]; t0 = time.time()
    first = {}; twin = np.full(len(pcs), -1)
    for p in pcs:
        if p['twin']:
            f = first.setdefault(p['twin'], p['i']); nf, np_ = (piece == f).sum(), (piece == p['i']).sum()
            if f != p['i']: twin[p['i']] = f if nf == np_ else -1; nf == np_ or print(f'WARNING twin "{p["twin"]}": {p["label"]} has other triangles than {pcs[f]["label"]}, gets its own texture')
    use = ~special & (twin[piece] < 0); ix = np.flatnonzero(use); Q = P[ix]; chart, rolled, n, a, vi = charts(Q, piece[ix], d['fid'][ix], d['hint'][ix]); uv = project(Q, chart, n, a); print(f'{len(ix)} triangles, {chart.max() + 1} charts, {len(np.unique(chart[rolled]))} unrolled, {time.time() - t0:.0f} s', flush=True)
    r = np.flatnonzero(rolled)
    if len(r):
        fi, tr = _split(vi[r], chart[r]); o = _mesh(Q[r].reshape(-1, 3)[fi], tr); w = _edit(o, lambda: bpy.ops.uv.unwrap(method='ANGLE_BASED', fill_holes=True, margin=0.0));
        ck = chart[r]; k = chart.max() + 1; sa = signed(w); s3 = np.bincount(ck, a[r], k); s2 = np.bincount(ck, np.abs(sa), k); flip = np.bincount(ck, np.minimum(sa, 0), k) < -0.5 * s2; w *= np.sqrt(s3 / np.maximum(s2, 1e-12))[ck][:, None, None]; w[flip[ck], :, 0] *= -1
        sa = signed(w); bad = (sa < a[r] * 0.25) | (sa > a[r] * 4) | ~np.isfinite(w).all((1, 2)); share = np.bincount(ck, a[r] * bad, k) / np.maximum(s3, 1e-12); w = _straight(w, Q[r], ck); lap = _overlap(w, ck, k); fail = (share > 0.12) | (lap > 0.01); good = ~fail[ck]; uv[r[good]] = w[good]; g = r[~good]
        if len(g):                                                                  # strips that do not unroll cleanly: flat pieces instead
            c2, _, n2, _, v2 = charts(Q[g], piece[ix][g] * 1, d['fid'][ix][g], np.zeros(len(g), int)); uv[g] = project(Q[g], c2, n2, a[g]); chart[g] = c2 + chart.max() + 1; vi[g] = v2 + vi.max() + 1; print(f'{int(fail.sum())} strips did not unroll cleanly, split into {c2.max() + 1} flat charts'); _, chart = np.unique(chart, return_inverse=True)
    dens = np.array([p['dens'] for p in pcs])[piece[ix]]; dc = np.zeros(chart.max() + 1); dc[chart] = dens; uv *= dc[chart][:, None, None]; area = np.bincount(chart, np.abs(signed(uv)), chart.max() + 1).sum(); s = math.sqrt(0.6 / area); print(f'packing {chart.max() + 1} charts', flush=True)
    fi, tr = _split(_same_uv(vi, uv), chart); flat = uv.reshape(-1, 2)[fi] * s; o = _mesh(np.column_stack([flat, np.zeros(len(flat))]), tr, flat); pad = 3 / m.size
    w = _edit(o, lambda: bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=pad, shape_method='CONCAVE')); lo, hi = w.min((0, 1)), w.max((0, 1)); w = (w - lo) / max(hi - lo) * (1 - 2 * pad) + pad
    UV = np.zeros((len(P), 3, 2)); UV[ix] = w; px = np.sqrt(np.abs(signed(w)).sum() / (a * dens ** 2).sum()) * m.size
    for i, f in enumerate(twin):
        if f >= 0: UV[piece == i] = UV[piece == f]
    for i in np.unique(piece[special]):                                            # lenses and reticles: simple front view 0..1
        k = piece == i; q = P[k][..., [0, 2]]; b = q.min((0, 1)); UV[k] = (q - b) / np.maximum(q.max((0, 1)) - b, 1e-6)
    UV[..., 1] = 1 - UV[..., 1]                                                    # rows from the top, as in the picture files and in glTF
    d['UV'] = UV; d['baked'] = use; d['chart'] = np.full(len(P), -1); d['chart'][ix] = chart; np.savez(f'{m.work}/uv.npz', **d); fill = np.abs(signed(w)).sum(); print(f'{px:.2f} px per mm at {m.size} (wanted {m.density}); atlas filled {fill * 100:.0f} %; {time.time() - t0:.0f} s')
    if px < m.density * 0.8: print('NOTE: density is low. Lower dens on hidden sides, use twin= for repeated parts, set tp=False/remove what nobody sees.')
def _straight(w, P, chart):
    """Turn unrolled charts so that their main direction lies along u or v."""
    k = chart.max() + 1; e = np.concatenate([w[:, [1, 2, 0]] - w]).reshape(-1, 2); c = np.repeat(chart, 3); L = np.hypot(e[:, 0], e[:, 1]) ** 2; an = np.arctan2(e[:, 1], e[:, 0]) * 4; t = np.arctan2(np.bincount(c, L * np.sin(an), k), np.bincount(c, L * np.cos(an), k)) / 4; cs, sn = np.cos(-t)[chart][:, None], np.sin(-t)[chart][:, None]; return np.stack([w[..., 0] * cs - w[..., 1] * sn, w[..., 0] * sn + w[..., 1] * cs], 2)
