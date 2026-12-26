"""Texture tools of the arms: rasteriser, height to normal, scans, weaves, seams with real stitches. Plain numpy."""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
from fields import *
SCANS = '/tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven/textures'
def raster(px, res):
    """px (n, 3, 2) in pixels, row 0 on top -> texel number, triangle, weights. One texel of border is added by the caller through dilation."""
    lo = np.maximum(np.ceil(px.min(1) - .5).astype('i8'), 0); hi = np.minimum(np.floor(px.max(1) - .5).astype('i8'), res - 1); w = hi - lo + 1; ok = np.flatnonzero((w > 0).all(1)); n = w[ok, 0] * w[ok, 1]; I, TT, BB = [], [], []
    for part in np.array_split(ok, int(n.sum() // 3e6) + 1):
        k = w[part, 0] * w[part, 1]; t = np.repeat(part, k); o = np.arange(len(t)) - np.repeat(np.cumsum(k) - k, k); W = w[t, 0]; x, y = lo[t, 0] + o % W, lo[t, 1] + o // W; X, Y = x + .5, y + .5; a, b, c = px[t, 0], px[t, 1], px[t, 2]; D = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); D = np.where(np.abs(D) < 1e-12, 1e-12, D)
        u = ((b[:, 0] - X) * (c[:, 1] - Y) - (b[:, 1] - Y) * (c[:, 0] - X)) / D; v = ((c[:, 0] - X) * (a[:, 1] - Y) - (c[:, 1] - Y) * (a[:, 0] - X)) / D; m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6); I.append((y[m] * res + x[m])); TT.append(t[m]); BB.append(np.stack([u[m], v[m], 1 - u[m] - v[m]], 1).astype('f4'))
    I, TT, BB = np.concatenate(I), np.concatenate(TT), np.concatenate(BB); _, f = np.unique(I, return_index=True); return I[f], TT[f], BB[f]
def tangents(P, N, uv, T):
    """Per UV vertex, glTF rule (green up): xyz and sign."""
    e1, e2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]; a, b = uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]; det = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; sg = np.where(det < 0, -1., 1.); t = (e1 * b[:, 1:] - e2 * a[:, 1:]) * sg[:, None]; S = np.zeros_like(P); s = np.zeros(len(P))
    for k in range(3): np.add.at(S, T[:, k], t); np.add.at(s, T[:, k], sg)
    S -= N * dot(S, N)[:, None]; return np.column_stack([norm(S), -np.sign(np.where(s == 0, 1, s))])
def scan(name, map_='color', size=2048):
    from PIL import Image
    im = Image.open(f'{SCANS}/{name}/{map_}.jpg'); a = np.asarray(im.convert('L' if map_ == 'height' else 'RGB').resize((size, size), Image.LANCZOS), 'f4') / 255; return a[..., None] if a.ndim == 2 else a
def bilinear(img, u, v):
    n = img.shape[0]; x, y = (u % 1) * n - .5, (v % 1) * n - .5; i, j = np.floor(x).astype(int), np.floor(y).astype(int); f, g = (x - i)[:, None].astype('f4'), (y - j)[:, None].astype('f4'); a, b, c, d = i % n, (i + 1) % n, j % n, (j + 1) % n; return (img[c, a] * (1 - f) + img[c, b] * f) * (1 - g) + (img[d, a] * (1 - f) + img[d, b] * f) * g
def triplanar(img, P, N, mm):
    w = np.abs(N) ** 5; w = (w / w.sum(1, keepdims=True)).astype('f4'); out = np.zeros((len(P), img.shape[2]), 'f4')
    for k, (a, b) in enumerate(((1, 2), (0, 2), (0, 1))): m = w[:, k] > .01; out[m] += bilinear(img, P[m, a] / mm + .37 * k, P[m, b] / mm + .11 * k) * w[m, k:k + 1]
    return out / np.maximum(np.where(w > .01, w, 0).sum(1, keepdims=True), 1e-3)
def weave(u, v, p, kind='plain'):
    """Threads over and under. Returns height 0..1 and a number per thread for colour."""
    a, b = u / p, v / p; i, j = np.floor(a).astype(int), np.floor(b).astype(int); f, g = a - i - .5, b - j - .5; over = (i + j) % 2 == 0 if kind == 'plain' else (i + 2 * j) % 4 < 2 if kind == 'basket' else (i + j) % 4 < 2
    ro = lambda across, along: np.sqrt(np.clip(1 - (across / .54) ** 2, 0, 1)) * (.62 + .38 * np.cos(np.pi * along)); up, dn = ro(f, g), ro(g, f); h = np.where(over, np.maximum(up, dn * .45), np.maximum(dn, up * .45)); idn = np.where(over, i * 7919, j * 6037 + 5); return h, (np.abs(np.sin(idn * 12.9898) * 43758.5453) % 1)
def ripple(u, v, p, seed=0): return weave(u, v, p)
def chains(P, T, phi, keep):
    """Zero lines of phi (one value per vertex) as polylines of 3D points. keep: per triangle."""
    s = phi[T] > 0; c = s.sum(1); t = np.flatnonzero((c > 0) & (c < 3) & keep); nb, pt = {}, {}
    for f in t:
        ks = []
        for k in range(3):
            a, b = T[f, k], T[f, (k + 1) % 3]
            if (phi[a] > 0) != (phi[b] > 0):
                e = (min(a, b), max(a, b)); ks.append(e)
                if e not in pt: x, y = phi[e[0]], phi[e[1]]; w = x / (x - y); pt[e] = P[e[0]] * (1 - w) + P[e[1]] * w
        if len(ks) == 2: nb.setdefault(ks[0], []).append(ks[1]); nb.setdefault(ks[1], []).append(ks[0])
    seen, out = set(), []
    for start in sorted(nb, key=lambda e: len(nb[e])):
        if start in seen: continue
        line = [start]; seen.add(start); cur = start
        while True:
            n = next((x for x in nb[cur] if x not in seen), None)
            if n is None: break
            line.append(n); seen.add(n); cur = n
        if len(line) > 3 and line[0] in nb[line[-1]]: line.append(line[0])
        out.append(np.array([pt[e] for e in line]))
    return out
def resample(L, step, soft=3):
    q = L.copy(); closed = np.allclose(L[0], L[-1])
    for _ in range(soft):
        if closed: r = q[:-1]; r = (np.roll(r, 1, 0) + np.roll(r, -1, 0) + 2 * r) / 4; q = np.vstack([r, r[:1]])
        elif len(q) > 2: q[1:-1] = (q[:-2] + q[2:] + 2 * q[1:-1]) / 4
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    if d[-1] < step * 2: return np.zeros((0, 3)), np.zeros((0, 3))
    n = max(2, int(d[-1] / step)); x = (np.arange(n) + .5) * d[-1] / n; p = np.stack([np.interp(x, d, q[:, k]) for k in range(3)], 1); e = d[-1] / n * .5; r = lambda o: np.stack([np.interp(np.clip(x + o, 0, d[-1]), d, q[:, k]) for k in range(3)], 1); return p, norm(r(e) - r(-e))
class Seams:
    """Collects seam lines and stitches, then answers for texels."""
    def __init__(s, P, T): s.P, s.T = P, T; s.lines, s.st, s.sd, s.tone = [], [], [], []
    def curve(s, phi, keep): L = chains(s.P, s.T, phi, keep); p = [resample(l, .3)[0] for l in L]; p = [x for x in p if len(x) > 12]; return np.vstack(p) if p else np.zeros((0, 3))
    def seam(s, phi, keep, rows=(1.8,), step=2.7, depth=1.0, tone=0):
        """A joined edge at phi = 0, stitches in rows at that distance on the positive (or negative) side."""
        c = s.curve(phi, keep)
        if not len(c): return
        if depth: s.lines.append((c, depth))
        d = cKDTree(c).query(s.P)[0] * np.where(phi > 0, 1, -1)
        for r in rows: s.stitches(d - r, keep, step, tone)
    def stitches(s, phi, keep, step=2.7, tone=0):
        for l in chains(s.P, s.T, phi, keep):
            p, d = resample(l, step, 4)
            if len(p) > 3: s.st.append(p); s.sd.append(d); s.tone.append(np.full(len(p), tone))
    def done(s): s.lt = [(cKDTree(c), d) for c, d in s.lines]; s.st, s.sd, s.tone = np.vstack(s.st), np.vstack(s.sd), np.concatenate(s.tone); s.tree = cKDTree(s.st); print('stitches', len(s.st)); return s
    def at(s, P, N, half=.98, wide=.40):
        """Groove height, stitch height, stitch mask, tone"""
        g = np.zeros(len(P), 'f4')
        for t, dep in s.lt: d = t.query(P, distance_upper_bound=5)[0]; d = np.where(np.isfinite(d), d, 9); g += dep * (-.62 * np.exp(-(d / .42) ** 2) + .30 * np.exp(-((d - 1.25) / .8) ** 2))
        d, i = s.tree.query(P, k=2, distance_upper_bound=2.6); far = ~np.isfinite(d); i = np.where(far, 0, i); H = np.zeros(len(P)); M = np.zeros(len(P)); dent = np.zeros(len(P)); tone = s.tone[i[:, 0]]
        for k in range(2): q = P - s.st[i[:, k]]; a = dot(q, s.sd[i[:, k]]); c = dot(q, np.cross(N, s.sd[i[:, k]])); a, c = a + c * .16, c; e = 1 - (np.abs(a) / half) ** 2.6 - (c / wide) ** 2; e = np.where(far[:, k], -1, e); twist = 1 + .10 * np.sin((a * 1.0 + c * 1.6) * 2 * np.pi / .42); H = np.maximum(H, .34 * np.sqrt(np.clip(e, 0, 1)) * twist); M = np.maximum(M, ss(-.15, .15, e)); dent = np.maximum(dent, np.where(far[:, k], 0, np.exp(-(c / .75) ** 2) * np.exp(-(np.maximum(np.abs(a) - half, 0) / .35) ** 2)))
        return g - .22 * dent, H, M, tone
def slope(h, on, t, pu, pv, nf, res, box):
    """Surface gradient of the height h (texel list) as 3D vectors. pu, pv = how the surface runs per texel (per triangle), nf = facet normal."""
    y, x = on // res - box[0], on % res - box[1]; H = np.full((box[2], box[3]), np.nan, 'f4'); H[y, x] = h; pad = np.pad(H, 1, constant_values=np.nan)
    def diff(a, b): c = H; f, g = a - c, c - b; r = np.where(np.isnan(f), g, np.where(np.isnan(g), f, (f + g) / 2)); return np.nan_to_num(r)[y, x]
    hu = diff(pad[1:-1, 2:], pad[1:-1, :-2]); hv = diff(pad[2:, 1:-1], pad[:-2, 1:-1]); U, V, n = pu[t], pv[t], nf[t]; c1, c2 = np.cross(V, n), np.cross(n, U); det = dot(np.cross(U, V), n); det = np.where(np.abs(det) < 1e-9, 1e-9, det); return (c1 * hu[:, None] + c2 * hv[:, None]) / det[:, None]
def blurred(a, on, res, box, sigma):
    """Blur of a texel list inside its island area."""
    from scipy.ndimage import gaussian_filter
    y, x = on // res - box[0], on % res - box[1]; A = np.zeros((box[2], box[3]), 'f4'); K = A.copy(); A[y, x] = a; K[y, x] = 1; return (gaussian_filter(A, sigma) / np.maximum(gaussian_filter(K, sigma), 1e-3))[y, x]
def openness(P, N, step=1.6, R=16):
    """Rough ambient occlusion per point: how much neighbouring surface stands above it."""
    k = np.unique(np.round(P / step).astype(int), axis=0, return_index=True)[1]; Q, M = P[k], N[k]; t = cKDTree(Q); d, i = t.query(P + N * .4, k=160, distance_upper_bound=R); bad = ~np.isfinite(d); i = np.where(bad, 0, i); v = Q[i] - P[:, None]; L = np.linalg.norm(v, axis=2) + .5; up = (v * N[:, None]).sum(2) / L; face = np.clip(-(M[i] * v).sum(2) / L, 0, 1); w = np.where(bad, 0, np.clip(up - .12, 0, 1) * (.25 + .75 * face) * step * step / (L * L)); return np.exp(-w.sum(1) * .75)
