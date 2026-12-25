"""Step 3: the picture. Two maps that follow the eye instead of the ground, because nobody ever leaves the refinery:
 near  8192 x 1024: azimuth x (log distance + height / distance), 50 m .. 3450 m around the map      far  8192 x 768: azimuth x elevation, only the land outside the near grid
colour: sRGB albedo, alpha = sky visibility.  data: world normal x, z; sqrt(tan of the horizon towards the sun / 1.5); alpha = bare rock.
bake.py [near] [far] [detail] [scale=1]"""
import sys, time, math, numpy as np, numba as nb
from PIL import Image
from common import *
import surface as S
R0, R1, KN = 50.0, 3450.0, 1.0; EYE = 5.0; EL0, EL1 = -0.5, 22.0     # keep in step with src/map/vista/terrain.js

@nb.njit(parallel=True, cache=True)
def near(G, T, W, H, sun):
    """Rows follow ln(distance) + K * height / distance, so flat land gets its rows by distance and cliffs facing the bay by height: no smearing."""
    A = np.zeros((H, W, 8), nb.float32); D = G[3]; hf, hn, slf = G[0], G[1], G[5]; N = math.log(R1 / R0) + KN
    for i in nb.prange(W):
        a = (i + 0.5) / W * 2 * math.pi; ca = math.cos(a); sa = math.sin(a); out = np.empty(8); r = R0; row = 0; pr = r; pv = 0.0; top = -1.0; last = np.array([0.10, 0.10, 0.075, 1, 0, 0, 0, 0.5], nb.float32); have = False
        while row < H and r < R1 * 1.05:
            x = r * ca; z = r * sa; inn = S.inside(x, z, 5.0); foot = r * 0.0011 * 8192 / W
            if not inn:
                while row < H: A[row, i] = last; row += 1
                break
            h = S.height(hf, hn, slf, x, z, foot); land = h > WATER - 5; v = (math.log(r / R0) + 3.0 * (max(h, WATER) - WATER) / r) / N * H; el = math.atan2(max(h, WATER) - 14.0, r); hidden = el < top - min(0.3, 45.0 / r + 0.012); top = max(top, el)
            b = min(H, int(v + 0.5))
            while row < b:
                t = min(1.0, max(0.0, (row + 0.5 - pv) / max(v - pv, 1e-9))); q = pr + (r - pr) * t
                if land and not hidden and S.inside(q * ca, q * sa, 5.0): S.texel(G, T, q * ca, q * sa, foot, sun, out); last = out.astype(nb.float32); have = True
                A[row, i] = last; row += 1
            pv = max(pv, v); pr = r; r += max(0.3, r * 0.0009)
    return A

@nb.njit(parallel=True, cache=True)
def far(G, T, W, H, sun):
    A = np.zeros((H, W, 8), nb.float32); hf, hn, slf = G[0], G[1], G[5]; top = np.zeros(W)
    for i in nb.prange(W):
        a = (i + 0.5) / W * 2 * math.pi; ca = math.cos(a); sa = math.sin(a); out = np.empty(8); d = 1100.0; best = 0; p = -9.0; pd = d; lo = math.radians(EL0); k = (math.radians(EL1) - lo) / H; first = -1
        while S.inside(d * ca, d * sa, 10.0): d += 8
        while abs(d * ca) < FAR - 30 and abs(d * sa) < FAR - 30:
            h = S.height(hf, hn, slf, d * ca, d * sa, d * 0.0008); e = math.atan2(h - EYE, d)
            if h > WATER - 2 and e > p:
                b = min(H, int((e - lo) / k + 0.5))
                while best < b:
                    t = 1.0
                    if p > -8: t = min(1.0, max(0.0, (lo + (best + 0.5) * k - p) / max(e - p, 1e-9)))
                    q = pd + (d - pd) * t; S.texel(G, T, q * ca, q * sa, d * 0.0008, sun, out); A[best, i] = out
                    if first < 0: first = best
                    best += 1
            if e > p and h > WATER - 2: p = e
            elif h <= WATER - 2 and p < -8: pass
            pd = d; d += max(3.0, d * 0.0009)
        for j in range(best, H):
            if best > 0: A[j, i] = A[best - 1, i]
        top[i] = p
    return A, top

def fill(A):
    """rows below the first land and columns without land take the nearest baked neighbour, so mips do not bleed black"""
    from scipy import ndimage as nd
    hole = A[..., 3] <= 0
    if hole.any(): j, i = nd.distance_transform_edt(hole, return_distances=False, return_indices=True); A = A[j, i]
    return A

def save(A, name):
    A = fill(A); srgb = lambda c: np.where(c < 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055); q = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
    c = np.dstack([srgb(A[..., 0:3]), A[..., 3]]); d = np.dstack([A[..., 4] * 0.5 + 0.5, A[..., 5] * 0.5 + 0.5, np.sqrt(np.clip(A[..., 6], 0, 1.5) / 1.5), A[..., 7]])
    Image.fromarray(q(c), 'RGBA').save(f'{WORK}/{name}_color.png', compress_level=1); Image.fromarray(q(d), 'RGBA').save(f'{WORK}/{name}_data.png', compress_level=1); Image.fromarray(q(c)[..., :3]).resize((2048, A.shape[0] * 2048 // A.shape[1] * 2)).save(f'{WORK}/{name}_look.jpg', quality=88)

def detail():
    n = 1024; g = lambda f, m: np.asarray(Image.open(f'{SCANS}/{f}/{m}.jpg').convert('RGB').resize((n, n), Image.LANCZOS)).astype(np.float32) / 255; nr = g('rock_face_03', 'normal'); flat = lambda a: np.clip((a - (b := __import__('scipy.ndimage', fromlist=['x']).gaussian_filter(a, 90, mode='wrap'))) * 1.5 + 0.5, 0, 1)
    Image.fromarray((np.dstack([nr[..., 0], nr[..., 1], flat(g('rock_face_03', 'color').mean(-1)), flat(g('coast_sand_rocks_02', 'color').mean(-1))]) * 255).astype(np.uint8), 'RGBA').save(f'{WORK}/detail.png')

if __name__ == '__main__':
    a = sys.argv[1:] or ['near', 'far', 'detail']; sc = next((float(v[6:]) for v in a if v.startswith('scale=')), 1.0); t = time.time(); W, H = int(8192 * sc), int(1024 * sc)
    if 'detail' in a: detail()
    if 'near' in a or 'far' in a: G, T = S.load(); print('loaded', round(time.time() - t), flush=True)
    if 'near' in a: save(near(G, T, W, H, S.SUN), 'near'); print('near', round(time.time() - t), flush=True)
    if 'far' in a: A, top = far(G, T, W, H * 3 // 4, S.SUN); save(A, 'far'); print('far', round(time.time() - t), 'highest', np.degrees(top.max()), flush=True)
