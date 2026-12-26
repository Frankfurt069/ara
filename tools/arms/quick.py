"""Fast grey or textured picture of triangle meshes, plain numpy: for checks without a renderer."""
import numpy as np
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def shot(P, N, T, eye, to, up, width, size=900, col=None, light=(-.5, .5, .75), persp=False, attr=None):
    """Orthographic, or perspective with width = picture width at the target. Returns (size, size, 3) and, with attr, interpolated attributes."""
    eye, to = np.array(eye, float), np.array(to, float); z = nrm(eye - to); x = nrm(np.cross(up, z)); y = np.cross(z, x); q = P - to; D = np.linalg.norm(eye - to); c = np.stack([q @ x, q @ y, q @ z], 1); k = D / np.maximum(D - c[:, 2], 1) if persp else np.ones(len(P)); s = np.stack([(c[:, 0] * k / width + .5) * size, (.5 - c[:, 1] * k / width) * size], 1); zz = c[:, 2]
    L = nrm(np.array(light) @ np.array([x, y, z])); f = s[T]; lo = np.maximum(np.floor(f.min(1)).astype(int), 0); hi = np.minimum(np.ceil(f.max(1)).astype(int), size - 1); a, b, cc = f[:, 0], f[:, 1], f[:, 2]; det = (b[:, 0] - a[:, 0]) * (cc[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (cc[:, 0] - a[:, 0]); ok = np.flatnonzero((det < 0) & (hi >= lo).all(1)); w = hi - lo + 1; n = (w[ok, 0] * w[ok, 1])
    Z = np.full(size * size, -1e9); I = np.full(size * size, -1); BU = np.zeros((size * size, 2))
    for part in np.array_split(ok, max(1, int(n.sum() // 4e6) + 1)):
        m = w[part, 0] * w[part, 1]; t = np.repeat(part, m); o = np.arange(len(t)) - np.repeat(np.cumsum(m) - m, m); X = lo[t, 0] + o % w[t, 0]; Y = lo[t, 1] + o // w[t, 0]; px, py = X + .5, Y + .5; u = ((cc[t, 1] - a[t, 1]) * (px - a[t, 0]) - (cc[t, 0] - a[t, 0]) * (py - a[t, 1])) / det[t]; v = ((b[t, 0] - a[t, 0]) * (py - a[t, 1]) - (b[t, 1] - a[t, 1]) * (px - a[t, 0])) / det[t]; g = (u >= 0) & (v >= 0) & (u + v <= 1); t, u, v, i = t[g], u[g], v[g], (Y * size + X)[g]; d = zz[T[t, 0]] * (1 - u - v) + zz[T[t, 1]] * u + zz[T[t, 2]] * v; o = np.argsort(d, kind='stable'); i, d, t, u, v = i[o], d[o], t[o], u[o], v[o]; last = np.zeros(size * size, int) - 1; last[i] = np.arange(len(i)); j = last[last >= 0]; g = d[j] > Z[i[j]]; j = j[g]; Z[i[j]] = d[j]; I[i[j]] = t[j]; BU[i[j]] = np.stack([u[j], v[j]], 1)
    on = I >= 0; t = I[on]; B = np.column_stack([1 - BU[on].sum(1), BU[on]]); mix = lambda A: (A[T[t]] * B[..., None]).sum(1); nn = nrm(mix(N)); C = np.array([.62, .62, .62]) if col is None else mix(col); sh = np.clip(nn @ L, 0, 1); amb = .30 + .16 * (nn @ y); h = nrm(L + z); sp = np.clip(nn @ h, 0, 1) ** 40 * .12; img = np.full((size * size, 3), [.24, .27, .31]); img[on] = np.clip((sh * .85 + amb)[:, None] * C + sp[:, None], 0, 1) ** (1 / 1.8); img = img.reshape(size, size, 3)
    return (img, on, t, B) if attr else img
def save(path, ims, cols=2):
    from PIL import Image
    r = [np.concatenate(ims[i:i + cols] + [np.zeros_like(ims[0])] * (cols - len(ims[i:i + cols])), 1) for i in range(0, len(ims), cols)]; Image.fromarray((np.concatenate(r) * 255).astype('u1')).save(path)
