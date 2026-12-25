"""Step 1: height fields. Uplift map -> stream power erosion (Braun and Willett's implicit scheme) -> fine near grid with cliffs, salt terraces and level sites."""
import heapq, time, numpy as np, numba as nb
from scipy import ndimage as nd
from PIL import Image, ImageDraw
from common import *

@nb.njit(cache=True)
def flood(h, base):
    """priority flood: lakes are filled with a tiny slope, so every cell drains to the sea"""
    n, m = h.shape; out = h.copy(); done = base.copy(); q = [(0.0, 0, 0)]; q.pop()
    for j in range(n):
        for i in range(m):
            if done[j, i]:
                if (j > 0 and not base[j-1, i]) or (j < n-1 and not base[j+1, i]) or (i > 0 and not base[j, i-1]) or (i < m-1 and not base[j, i+1]): heapq.heappush(q, (out[j, i], j, i))
            elif j in (0, n-1) or i in (0, m-1): done[j, i] = True; heapq.heappush(q, (out[j, i], j, i))
    while q:
        v, j, i = heapq.heappop(q)
        for dj in range(-1, 2):
            for di in range(-1, 2):
                a = j + dj; b = i + di
                if a < 0 or b < 0 or a >= n or b >= m or done[a, b]: continue
                done[a, b] = True; out[a, b] = max(out[a, b], v + 0.004); heapq.heappush(q, (out[a, b], a, b))
    return out

@nb.njit(cache=True)
def step(h, base, up, kf, tal, dx, dt):
    n, m = h.shape; N = n * m; rec = np.empty(N, nb.int32); dist = np.empty(N, nb.float32); H = h.ravel()
    for j in range(n):
        for i in range(m):
            k = j * m + i; best = 0.0; rec[k] = k; dist[k] = dx
            if base[j, i] or j in (0, n-1) or i in (0, m-1): continue
            for dj in range(-1, 2):
                for di in range(-1, 2):
                    if dj == 0 and di == 0: continue
                    q = (j + dj) * m + i + di; d = dx * (1.41421356 if dj and di else 1.0); s = (H[k] - H[q]) / d
                    if s > best: best = s; rec[k] = q; dist[k] = d
    order = np.argsort(H); A = np.full(N, dx * dx)
    for t in range(N - 1, -1, -1):
        k = order[t]
        if rec[k] != k: A[rec[k]] += A[k]
    B = base.ravel(); U = up.ravel(); K = kf.ravel(); T = tal.ravel()
    for t in range(N):
        k = order[t]; r = rec[k]
        if B[k]: continue
        v = H[k] + U[k] * dt
        if r != k:
            F = K[k] * dt * np.sqrt(A[k]) / dist[k]; v = (v + F * H[r]) / (1 + F); v = min(v, H[r] + T[k] * dist[k])
        H[k] = v
    return A.copy().reshape(n, m)

def grids(n, x0, z0, size): a = x0 + (np.arange(n) + 0.5) * size / n; b = z0 + (np.arange(n) + 0.5) * size / n; return np.meshgrid(a, b)

@nb.njit(parallel=True, cache=True)
def field(X, Z, kind, scale, s, o, gain):
    out = np.empty(X.shape, nb.float32)
    for j in nb.prange(X.shape[0]):
        for i in range(X.shape[1]):
            x = X[j, i] / scale; z = Z[j, i] / scale
            out[j, i] = fbm(x, z, s, o, gain) if kind == 0 else ridge(x, z, s, o, gain)
    return out

def coast(n, x0, z0, size, warp=True):
    """signed distance to the shore, positive on land, metres. Drawn 1:1 on the target grid."""
    pad = 60; f = n / size; im = Image.new('L', (n + 2 * pad, n + 2 * pad)); d = ImageDraw.Draw(im); q = lambda p: ((p[0] * 1000 - x0) * f + pad, (p[1] * 1000 - z0) * f + pad)
    P = np.array(COAST); t = np.arange(len(P)); from_ = np.linspace(0, len(P) - 1, 900)   # Catmull-Rom through the control points
    k = np.clip(np.floor(from_).astype(int), 0, len(P) - 2); u = (from_ - k)[:, None]; g = lambda i: P[np.clip(i, 0, len(P) - 1)]
    S = 0.5 * (2 * g(k) + (g(k+1) - g(k-1)) * u + (2 * g(k-1) - 5 * g(k) + 4 * g(k+1) - g(k+2)) * u**2 + (3 * g(k) - g(k-1) - 3 * g(k+1) + g(k+2)) * u**3)
    d.polygon([q(p) for p in S] + [q(p) for p in [(15, -15), (-15, -15), (-15, 15)]], fill=255)
    for x, z, r, h in ISLANDS:
        pts = [(x + np.cos(a) * r * (1 + 0.32 * np.sin(2 * a + x * 9) + 0.18 * np.sin(5 * a + z * 7)), z + np.sin(a) * r * (0.62 + 0.2 * np.cos(3 * a + x))) for a in np.linspace(0, 6.283, 60)[:-1]]; d.polygon([q(p) for p in pts], fill=255)
    L = np.asarray(im) > 127; e = (nd.distance_transform_edt(L) - nd.distance_transform_edt(~L)) / f
    X, Z = grids(n, x0, z0, size)
    if warp:                                    # ragged shore, except along the quay
        q0 = 1 - np.exp(-((X - 43) ** 2 + (np.maximum(np.abs(Z) - 90, 0)) ** 2) / 90 ** 2); q0 *= 1 - 0.85 * np.exp(-((X - 1060) / 230) ** 2 - ((Z + 300) / 130) ** 2); a = (field(X, Z, 0, 420, 5, 6, 0.6) * 120 + field(X, Z, 0, 95, 15, 5, 0.6) * 42) * q0; b = (field(X, Z, 0, 420, 25, 6, 0.6) * 120 + field(X, Z, 0, 95, 35, 5, 0.6) * 42) * q0
        e = nd.map_coordinates(e, [np.arange(n)[:, None] + pad + b * f, np.arange(n)[None] + pad + a * f], order=1, mode='nearest')
    else: e = e[pad:-pad, pad:-pad]
    return e.astype(np.float32), X, Z

blob = lambda X, Z, x, z, rx, rz: np.exp(-(((X - x) / rx) ** 2 + ((Z - z) / rz) ** 2))

def far():
    n = 1024; D, X, Z = coast(n, -FAR, -FAR, 2 * FAR); base = D <= 0; dx = 2 * FAR / n; rng = np.random.default_rng(3)
    up = np.zeros_like(D)
    for x, z, rx, rz, w in UPLIFT: up += w * blob(X, Z, x * 1000, z * 1000, rx * 1000, rz * 1000) ** 0.8
    r0 = np.hypot(X, Z); up = up / (1 + 0.35 * up); up *= 0.65 + 0.7 * (field(X, Z, 1, 5200, 41, 4, 0.5)); lo = 0.035 + 0.05 * (field(X, Z, 0, 2600, 9, 4, 0.5) + 0.5)
    up = up * np.clip((D - 150) / 1500, 0, 1) * np.clip((r0 - 1100) / 1600, 0.0, 1) + lo * np.clip(D / 500, 0.05, 1)
    for x, z, r, hh in ISLANDS: up += np.where(blob(X, Z, x * 1000, z * 1000, r * 1100, r * 1100) > 0.3, hh / 900, 0)
    kf = (0.75 + 0.9 * (field(X, Z, 0, 1500, 61, 5, 0.55) + 0.5)); tal = 0.62 + 0.75 * np.clip(field(X, Z, 0, 900, 71, 4, 0.6) + 0.55, 0, 1)
    h = np.where(base, 0, 5 + 60 * np.clip(field(X, Z, 0, 3000, 81, 6, 0.6) + 0.5, 0, 2) + rng.random(D.shape) * 3).astype(np.float64); t = time.time()
    for i in range(46):
        if i % 2 == 0 or i > 40: h = flood(h, base)
        step(h, base, up.astype(np.float64) * 8.0, kf.astype(np.float64) * 0.0125, tal.astype(np.float64), dx, 6.0)
        if i % 5 == 0: h += nd.gaussian_laplace(h, 1) * 0.12 * ~base
    print('erosion 1', round(time.time() - t), 's max', h.max()); np.save(f'{WORK}/far0.npy', h)
    # second pass at double resolution, fine valleys
    n = NF; D, X, Z = coast(n, -FAR, -FAR, 2 * FAR); base = D <= 0; dx = 2 * FAR / n; H = nd.zoom(h, 2, order=3); H = np.where(base, 0, np.maximum(H, 0.5)); s = np.clip(H / 500, 0, 1)
    H += s * (field(X, Z, 1, 620, 101, 6, 0.55) - 0.35) * 190 + field(X, Z, 0, 260, 111, 5, 0.6) * 22 * np.clip(H / 120, 0, 1); H = np.where(base, 0, np.maximum(H, 0.3)).astype(np.float64)
    kf = (0.6 + 0.9 * (field(X, Z, 0, 700, 161, 5, 0.55) + 0.5)).astype(np.float64); tal = (0.6 + 1.25 * np.clip(field(X, Z, 0, 520, 171, 5, 0.6) + 0.5, 0, 1) ** 1.3).astype(np.float64); z0 = np.zeros_like(H)
    for i in range(9):
        if i % 3 == 0: H = flood(H, base)
        A = step(H, base, z0, kf * 0.0125, tal, dx, 2.6)
    H = np.where(base, H, nd.gaussian_filter(H, 0.75)); print('erosion 2', round(time.time() - t), 's max', H.max())
    sea = -np.minimum(6 + -D * 0.08, 60); H = np.where(base, sea, H + WATER + 0.3); put('far', h=H.astype(np.float32), d=D, a=np.log10(A).astype(np.float32))

def cliffs(H, D, X, Z, hc, w):
    """raise the shore to a cliff of height hc(x,z) with buttresses and gullies"""
    g = field(X, Z, 1, 95, 211, 5, 0.6); d = D + (g - 0.45) * 60 * np.clip(hc / 60, 0, 1.3); t = np.clip(d / w, 0, 1); f = t * 3.0 + field(X, Z, 0, 40, 217, 3, 0.5) * 0.9; k = np.floor(f); t = np.clip((k + np.clip((f - k) * 2.2, 0, 1) - field(X, Z, 0, 40, 217, 3, 0.5) * 0.9) / 3.0, 0, 1) * 0.6 + t ** 0.75 * 0.4; return H + hc * nd.gaussian_filter(t, 0.6) * np.clip(D / 5, 0, 1)

def near():
    F = np.load(f'{WORK}/far.npz'); n = NN; D, X, Z = coast(n, NX0, NZ0, NS); c = 2 * FAR / NF; crd = [(Z + FAR) / c - 0.5, (X + FAR) / c - 0.5]
    H = nd.map_coordinates(F['h'], crd, order=3, mode='nearest'); edge = np.minimum.reduce([X - NX0, Z - NZ0, NX0 + NS - X, NZ0 + NS - Z]); blend = np.clip(edge / 220, 0, 1); blend = blend * blend * (3 - 2 * blend); Hfar = H.copy()
    r0 = np.maximum(np.abs(X + 5) - 60, 0) ** 2 + np.maximum(np.abs(Z) - 60, 0) ** 2; r0 = np.sqrt(r0)
    L = np.clip(np.maximum(H, WATER), WATER, 400) * np.clip(D / 260, 0, 1) ** 1.2 * np.clip((r0 - 60) / 700, 0, 1) ** 0.8; hc = np.zeros_like(H)
    for x, z, rx, rz, hh, cl in HILLS: b = blob(X, Z, x, z, rx, rz); L += hh * b; hc += cl * np.clip(1.5 * b, 0, 1) * (0.7 + 0.8 * (field(X, Z, 0, 240, 31, 3, 0.5) + 0.35))
    slope_amp = np.clip(L / 60, 0, 1); L += (field(X, Z, 1, 330, 201, 6, 0.55) - 0.4) * 44 * slope_amp + field(X, Z, 0, 90, 207, 6, 0.6) * 11 * slope_amp
    shore = np.clip(D / 45, 0, 1); L = WATER - 0.4 + 2.4 * np.minimum(shore * 1.6, 1) ** 0.8 + np.maximum(L, 0.0) * shore ** 0.7
    # rounds of finer erosion on the near grid: gullies between the hills
    base = D <= 0; h = np.where(base, WATER - 0.6, np.maximum(L, WATER)).astype(np.float64); kf = np.full_like(h, 0.0105) * (0.6 + 0.9 * (field(X, Z, 0, 300, 261, 4, 0.5) + 0.5)); tal = (0.5 + 0.6 * np.clip(field(X, Z, 0, 200, 271, 5, 0.6) + 0.5, 0, 1)).astype(np.float64); up = np.zeros_like(h); dx = NS / n
    for i in range(6):
        if i % 2 == 0: h = flood(h, base)
        A = step(h, base, up, kf.astype(np.float64), tal, dx, 3.0)
    h = np.where(base, h, 0.35 * nd.gaussian_filter(h, 1.6) + 0.65 * nd.gaussian_filter(h, 5)); H = h + (field(X, Z, 0, 70, 291, 6, 0.6) * 3.2 + field(X, Z, 0, 420, 295, 3, 0.5) * 9) * np.clip((D - 30) / 120, 0, 1)
    H = cliffs(H, D, X, Z, hc, 24.0); cliff = np.clip(hc / 40, 0, 1) * np.clip(1 - D / 90, 0, 1) * (D > 0)
    # Salt terraces: steps cut into the slope south of the bay and beside the refinery
    m = np.clip(1.35 * blob(X, Z, 780, 1250, 430, 230) ** 0.55 - 0.42, 0, 1) + np.clip(1.4 * blob(X, Z, -150, 420, 260, 240) ** 0.7 - 0.5, 0, 1); m *= np.clip((D - 12) / 14, 0, 1); m = nd.gaussian_filter(np.clip(m * 3.2, 0, 1), 3) * (1 - np.clip(1.5 * np.exp(-((X + 18) / 75) ** 4 - ((Z - 160) / 90) ** 4), 0, 1))
    sm = nd.gaussian_filter(np.where(D > 0, H, WATER), 26); sm = 34 * (1 - np.exp(-sm / 34)) * (1 + 0.004 * np.maximum(sm - 30, 0)); sm2 = np.maximum(sm + field(X, Z, 0, 130, 281, 3, 0.5) * 5.5 * np.clip(sm / 8, 0, 1), 0.4); st = 4.2; k = np.floor(sm2 / st); f = sm2 / st - k; T = (k + np.clip((f - 0.86) / 0.14, 0, 1)) * st + 0.35; T += np.where((f > 0.80) & (f < 0.86), 0.45, 0)   # low wall at each edge
    H = H * (1 - m) + T * m; pan = np.where(m > 0.6, k + 1, 0).astype(np.uint8)
    # Level sites: the refinery plateau and the harbour front of the town
    p = np.clip((r0 - 18) / 130, 0, 1); p = p * p * (3 - 2 * p); H = np.where(D > 0, H * p + (-0.45) * (1 - p), H)
    pads = np.zeros_like(H)
    for x, z, w_, d_, rot, y in PADS:
        c, s_ = np.cos(rot), np.sin(rot); u, v = (X - x) * c - (Z - z) * s_, (X - x) * s_ + (Z - z) * c; q = np.hypot(np.maximum(np.abs(u) - w_ / 2 - 3, 0), np.maximum(np.abs(v) - d_ / 2 - 3, 0)); k = np.clip(1 - q / (4 + abs(y) * 2.8), 0, 1); k = k * k * (3 - 2 * k); H = np.where(D > -8 if y > 5 else D > 0, H * (1 - k) + (y - 0.12) * k, H); pads = np.maximum(pads, k)
    front = blob(X, Z, 1070, -345, 260, 75) ** 1; w = np.clip(front * 2.2 - 0.9, 0, 1) * np.clip(D / 8, 0, 1); H = H * (1 - w) + (1.1 + np.clip(D - 60, 0, 60) * 0.06) * w
    lim = np.clip(1.6 * blob(X, Z, 1090, -470, 330, 190) - 0.4, 0, 1); sl = 0.9 + np.maximum(D - 34, 0) * 0.27; H = H * (1 - lim) + nd.gaussian_filter(np.minimum(H, sl), 4) * lim   # slope the town can stand on
    rd = nd.gaussian_filter(np.where(D > 0, H, WATER), 7); gr = nd.gaussian_gradient_magnitude(rd, 2) / dx; road = np.clip(1.35 - np.abs(rd - 17) / np.maximum(gr * 5.5, 0.35), 0, 1) * np.clip((r0 - 150) / 60, 0, 1) * (1 - np.clip(m * 2, 0, 1)) * (1 - np.clip(2 * lim, 0, 1)) * (1 - np.clip(2 * pads, 0, 1)) * (gr < 0.8) * (gr > 0.03); road = nd.gaussian_filter(road, 0.7); H = H * (1 - road) + 17 * road
    # crags on everything steep
    gx = nd.gaussian_gradient_magnitude(H, 2) / dx; steep = np.clip((gx - 0.68) / 0.6, 0, 1) * (1 - np.clip(m + w + lim + road + pads, 0, 1)); led = H / 9 + field(X, Z, 0, 60, 301, 3, 0.5) * 1.2; led = (led - np.floor(led)); H += steep * ((field(X, Z, 1, 34, 311, 5, 0.6) - 0.4) * 9 + (np.clip(led * 1.8, 0, 1) - led) * 3.2 * np.clip(field(X, Z, 0, 150, 331, 2, 0.5) * 3 + 0.4, 0, 1))
    sea = WATER - 0.6 - np.minimum(-D * 0.12, 12); H = np.where(D > 0, H, sea)
    sk = field(X, Z, 1, 46, 321, 5, 0.6) * 9 - 5.6 - np.abs(D + 5) * 0.16; H = np.where((r0 > 170) & (np.abs(D) < 60) & (front < 0.25) & (pads < 0.05), np.maximum(H, WATER + np.minimum(sk, 3)), H)   # rocks at the water line
    H = Hfar * (1 - blend) + H * blend
    put('near', h=H.astype(np.float32), d=D, m=m.astype(np.float32), pan=pan, cliff=cliff.astype(np.float32), blend=blend.astype(np.float32), road=(road * blend).astype(np.float32), town=np.maximum(w, lim).astype(np.float32)); print('near', H.min(), H.max())

def put(name, **k): np.savez(f'{WORK}/tmp_{name}.npz', **k); os.replace(f'{WORK}/tmp_{name}.npz', f'{WORK}/{name}.npz')     # others may be reading

def shade(h, dx, name, water=WATER):
    gz, gx = np.gradient(h, dx); n = np.stack([-gx, np.ones_like(h), -gz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); l = np.array([0.62, 0.52, 0.42]) / 0.86; s = np.clip(n @ l, 0, 1) * 0.85 + 0.12; t = np.clip(h / max(h.max(), 1), 0, 1)
    c = np.stack([0.45 + 0.5 * t, 0.5 + 0.4 * t, 0.36 + 0.6 * t], -1) * s[..., None]; c[h < water] = [0.1, 0.2, 0.28]; Image.fromarray((np.clip(c, 0, 1) ** 0.6 * 255).astype(np.uint8)).resize((1000, 1000)).save(f'{WORK}/{name}.png')

if __name__ == '__main__':
    if 'near' not in sys.argv: far(); shade(np.load(f'{WORK}/far.npz')['h'], 2 * FAR / NF, 'far')
    near(); shade(np.load(f'{WORK}/near.npz')['h'], NS / NN, 'near')
