"""Step 4: the mesh. Right-triangulated nets over both grids; a triangle is split until its error is small as seen from the refinery (LOD follows the distance),
then everything no eye inside the map can see is dropped. Writes public/vista/terrain/{mesh,heights}.bin.   mesh.py [error=0.001]"""
import json, math, sys, numpy as np, numba as nb
from common import *
import surface as S
SECT = {'near': 5, 'far': 8}; OUT = f'{ROOT}/public/vista/terrain'

@nb.njit(parallel=True, cache=True)
def nodes(G, x0, z0, size, n, foot, isfar):
    h = np.empty((n, n), nb.float64)
    for j in nb.prange(n):
        for i in range(n):
            x = x0 + size * i / (n - 1); z = z0 + size * j / (n - 1); v = S.height(G[0], G[1], G[5], min(max(x, -FAR + 1), FAR - 1), min(max(z, -FAR + 1), FAR - 1), foot)
            if isfar and S.inside(x, z, 12.0): v -= 7
            if not isfar and x > 41.5 and x < 60 and abs(z) < 37: v = min(v, -7.0)
            h[j, i] = max(v, WATER - 9)
    return h

@nb.njit(cache=True)
def errors(h, x0, z0, size):
    n = h.shape[0]; g = n - 1; E = np.zeros(n * n, nb.float32); total = g * g * 2 - 2; last = total - g * g; cell = size / g
    for t in range(total - 1, -1, -1):
        k = t + 2; ax = ay = bx = by = cx = cy = 0
        if k & 1: bx = by = cx = g
        else: ax = ay = cy = g
        k >>= 1
        while k > 1:
            mx = (ax + bx) >> 1; my = (ay + by) >> 1
            if k & 1: bx = ax; by = ay; ax = cx; ay = cy
            else: ax = bx; ay = by; bx = cx; by = cy
            cx = mx; cy = my; k >>= 1
        mx = (ax + bx) >> 1; my = (ay + by) >> 1; px = x0 + mx * cell; pz = z0 + my * cell; dx = max(abs(px) - 44, 0.0); dz = max(abs(pz) - 34, 0.0); d = max(math.sqrt(dx * dx + dz * dz), 25.0)
        lo = max(h[ay, ax], h[by, bx], h[my, mx]); e = abs((h[ay, ax] + h[by, bx]) / 2 - h[my, mx]) / d
        if lo < WATER - 1.2: e = 0.0
        q = my * n + mx; E[q] = max(E[q], e)
        if t < last:
            l = ((ay + cy) >> 1) * n + ((ax + cx) >> 1); r = ((by + cy) >> 1) * n + ((bx + cx) >> 1); E[q] = max(E[q], E[l], E[r])
    return E

@nb.njit(cache=True)
def extract(E, n, tol):
    g = n - 1; st = np.empty((4096, 6), nb.int32); out = np.empty((4000000, 3), nb.int32); c = 0; s = 0; st[0] = np.array([0, 0, g, g, g, 0]); st[1] = np.array([g, g, 0, 0, 0, g]); s = 2
    while s:
        s -= 1; ax, ay, bx, by, cx, cy = st[s]; mx = (ax + bx) >> 1; my = (ay + by) >> 1
        if abs(ax - cx) + abs(ay - cy) > 1 and E[my * n + mx] > tol:
            st[s] = np.array([cx, cy, ax, ay, mx, my]); st[s + 1] = np.array([bx, by, cx, cy, mx, my]); s += 2
        else: out[c, 0] = ay * n + ax; out[c, 1] = by * n + bx; out[c, 2] = cy * n + cx; c += 1
    return out[:c].copy()

NA, ND = 2048, 640; GEO = (20000 / 40) ** (1 / ND)
@nb.njit(parallel=True, cache=True)
def horizon(G, ex, ey, ez):
    """highest elevation seen so far for every azimuth and distance bin"""
    out = np.empty((NA, ND), nb.float32)
    for a in nb.prange(NA):
        ca = math.cos((a + 0.5) / NA * 2 * math.pi); sa = math.sin((a + 0.5) / NA * 2 * math.pi); m = -2.0
        for k in range(ND):
            d = 40 * GEO ** k; out[a, k] = m; x = ex + ca * d; z = ez + sa * d
            if abs(x) < FAR - 40 and abs(z) < FAR - 40 and not (abs(x) < 46 and abs(z) < 36): m = max(m, math.atan2(max(S.height(G[0], G[1], G[5], x, z, 20.0), WATER) - ey, d))
    return out

def visible(P, tri, tables, margin=math.radians(0.22)):
    keep = np.zeros(len(tri), bool); V = P[tri]; V = np.concatenate([V, V.mean(1, keepdims=True), (V + np.roll(V, 1, 1)) / 2], 1)
    for (ex, ey, ez), tb in tables:
        d = np.hypot(V[..., 0] - ex, V[..., 2] - ez); el = np.arctan2(V[..., 1] - ey, np.maximum(d, 1)); az = (np.arctan2(V[..., 2] - ez, V[..., 0] - ex) / (2 * np.pi) * NA).astype(int) % NA; k = np.clip((np.log(np.maximum(d.min(1, keepdims=True), 40) * 0.985 / 40) / np.log(GEO)).astype(int), 0, ND - 1)
        keep |= (el >= np.minimum(tb[az, k], tb[(az + 1) % NA, k]) - margin).any(1)
    return keep

def main():
    tol = next((float(v[6:]) for v in sys.argv if v.startswith('error=')), 0.001); G, T = S.load(); eyes = [(x, 13.0, z) for x in (-44, 0, 44) for z in (-34, 0, 34)] + [(43, 1.6, 0), (-12, 6.6, -1.4)]; tables = [(e, horizon(G, *e)) for e in eyes]; meta = {'parts': []}; blob = []; at = 0
    for name, x0, z0, size, n, foot in [('near', NX0 + 4, NZ0 + 4, NS - 8, 2049, 2.0), ('far', -FAR + 8, -FAR + 8, 2 * FAR - 16, 2049, 6.0)]:
        h = nodes(G, x0, z0, size, n, foot, name == 'far'); tri = extract(errors(h, x0, z0, size), n, tol if name == 'near' else tol * 0.75); all_ = len(tri); i, j = tri % n, tri // n; P = np.empty((n * n, 3), np.float32); gx, gz = np.meshgrid(np.arange(n), np.arange(n)); P[:, 0] = (x0 + gx * size / (n - 1)).ravel(); P[:, 2] = (z0 + gz * size / (n - 1)).ravel(); P[:, 1] = h.ravel(); V = P[tri]
        ok = V[..., 1].max(1) > WATER - 1.2; inm = (np.abs(V[..., 0]) < 43) & (np.abs(V[..., 2]) < 33.5); ok &= ~inm.all(1)
        if name == 'far': rin = (V[..., 0] > NX0 + 30) & (V[..., 2] > NZ0 + 30) & (V[..., 0] < NX0 + NS - 30) & (V[..., 2] < NZ0 + NS - 30); ok &= ~rin.all(1)
        tri = tri[ok]; tri = tri[visible(P, tri, tables)]; V = P[tri]; print(name, 'triangles', all_, '->', len(tri)); cr = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); fl = cr[:, 1] < 0; tri[fl] = tri[fl][:, ::-1]
        c = P[tri].mean(1); sec = np.floor((np.arctan2(c[:, 2], c[:, 0]) / (2 * np.pi) + 1) * SECT[name] + 0.5).astype(int) % SECT[name]; lo, hi = WATER - 10, float(h.max()) + 1
        for s in range(SECT[name]):
            t = tri[sec == s]
            if not len(t): continue
            u, inv = np.unique(t, return_inverse=True); inv = inv.reshape(-1, 3); order = np.argsort(np.hypot(*P[u][inv].mean(1)[:, [0, 2]].T)); inv = inv[order]      # front to back
            _, first = np.unique(inv, return_index=True); rank = np.argsort(first); remap = np.empty(len(u), int); remap[rank] = np.arange(len(u)); inv = remap[inv]; u = u[rank]
            v = np.stack([u % n, u // n, np.clip((P[u][:, 1] - lo) / (hi - lo) * 65535, 0, 65535)], 1).astype('<u2').tobytes(); wide = len(u) > 65535; ib = inv.astype('<u4' if wide else '<u2').tobytes(); v += b'\0' * (-len(v) % 4); ib += b'\0' * (-len(ib) % 4)
            meta['parts'].append({'ring': name, 'azimuth': s / SECT[name] * 2 * math.pi, 'vertices': len(u), 'indices': int(inv.size), 'wide': wide, 'at': at, 'x0': x0, 'z0': z0, 'cell': size / (n - 1), 'lo': lo, 'hi': hi}); blob += [v, ib]; at += len(v) + len(ib)
    open(f'{OUT}/mesh.bin', 'wb').write(b''.join(blob)); json.dump(meta, open(f'{OUT}/mesh.json', 'w')); print('mesh', round(at / 1e6, 2), 'MB, triangles', sum(p['indices'] for p in meta['parts']) // 3, 'vertices', sum(p['vertices'] for p in meta['parts']))
    # heights and ground classes for the other parts of the vista: near 961 x 961 (4 m), far 513 x 513 (54.7 m)
    out = []
    for x0, z0, size, n in [(NX0, NZ0, NS, 961), (-FAR, -FAR, 2 * FAR, 513)]: h, c = ground(G, x0, z0, size, n); out += [np.clip((h + 64) * 16, 0, 65535).astype('<u2').tobytes(), c.tobytes()]
    b = b''.join(p + b'\0' * (-len(p) % 2) for p in out); open(f'{OUT}/heights.bin', 'wb').write(b); print('heights', len(b) / 1e6)

@nb.njit(parallel=True, cache=True)
def ground(G, x0, z0, size, n):
    hf, hn, df, dn, af, slf, sln, vf, vn, hbf, hbn, mm, pan, town, road = G; H = np.empty((n, n), nb.float32); C = np.empty((n, n), nb.uint8)
    for j in nb.prange(n):
        w = np.empty(10)
        for i in range(n):
            x = min(max(x0 + size * i / (n - 1), -FAR + 20), FAR - 20); z = min(max(z0 + size * j / (n - 1), -FAR + 20), FAR - 20); near = S.inside(x, z, 4.0); h = S.height(hf, hn, slf, x, z, 2.0); H[j, i] = h; sl = gs = S.gn(sln, x, z) if near else S.gf(slf, x, z)
            S.weights(x, z, h, sl, gs, S.gn(dn, x, z) if near else S.gf(df, x, z), S.gf(af, x, z), S.gn(mm, x, z) if near else 0.0, S.gn(town, x, z) if near else 0.0, S.gn(road, x, z) if near else 0.0, w)
            C[j, i] = 0 if h < WATER else 4 if w[6] > 0.5 else 5 if w[7] > 0.5 else 6 if w[5] > 0.5 else 1 if w[0] > 0.5 else 3 if w[3] > 0.45 else 8 if w[8] > 0.5 else 7 if w[4] > 0.5 else 2
    return H, C
if __name__ == '__main__': main()
