"""Step 2 helpers: height with fine detail, ground materials from height, slope, drainage and shore distance, light occlusion. All numba."""
import math, numpy as np, numba as nb
from PIL import Image
from scipy import ndimage as nd
from common import *
SUN = np.array([0.62, 0.52, 0.42]); SUN = SUN / np.linalg.norm(SUN)     # src/map/environment.js; only the azimuth is baked in

@nb.njit(cache=True)
def lin(g, u, v):
    n, m = g.shape; u = min(max(u, 0.0), m - 1.001); v = min(max(v, 0.0), n - 1.001); i = int(u); j = int(v); a = u - i; b = v - j
    return (g[j, i] * (1 - a) + g[j, i+1] * a) * (1 - b) + (g[j+1, i] * (1 - a) + g[j+1, i+1] * a) * b
@nb.njit(cache=True)
def inside(x, z, m): return x > NX0 + m and z > NZ0 + m and x < NX0 + NS - m and z < NZ0 + NS - m
@nb.njit(cache=True)
def gf(g, x, z): c = 2 * FAR / g.shape[0]; return lin(g, (x + FAR) / c - 0.5, (z + FAR) / c - 0.5)
@nb.njit(cache=True)
def gn(g, x, z): c = NS / g.shape[0]; return lin(g, (x - NX0) / c - 0.5, (z - NZ0) / c - 0.5)
@nb.njit(cache=True)
def pick(f, n, x, z): return gn(n, x, z) if inside(x, z, 4.0) else gf(f, x, z)

@nb.njit(cache=True)
def crag(x, z, sl, foot):
    """rock relief finer than the height grids: buttresses, ledges, cracks"""
    s = ss(0.55, 1.15, sl)
    if s <= 0: return 0.0
    r = 0.0
    if foot < 30: r += (ridge(x / 130, z / 130, 501, 3, 0.45) - 0.45) * 24 * (1 - ss(12, 30, foot))
    if foot < 7: r += (ridge(x / 38, z / 38, 511, 3, 0.5) - 0.45) * 7.5 * (1 - ss(2.5, 7, foot))
    if foot < 1.8: r += (ridge(x / 9, z / 9, 521, 3, 0.6) - 0.45) * 2.6 * (1 - ss(0.7, 1.8, foot))
    return r * s

@nb.njit(cache=True)
def height(hf, hn, sf, x, z, foot):
    if inside(x, z, 4.0):
        c = NS / hn.shape[0]; h = bicubic(hn, (x - NX0) / c - 0.5, (z - NZ0) / c - 0.5)
        e = min(x - NX0, z - NZ0, NX0 + NS - x, NZ0 + NS - z)
        return h + (crag(x, z, gf(sf, x, z), foot) * (1 - ss(60, 220, e)) if e < 220 else 0.0)
    c = 2 * FAR / hf.shape[0]; return bicubic(hf, (x + FAR) / c - 0.5, (z + FAR) / c - 0.5) + crag(x, z, gf(sf, x, z), foot)

@nb.njit(parallel=True, cache=True)
def skyview(h, dx, step0):
    n = h.shape[0]; out = np.empty(h.shape, nb.float32)
    for j in nb.prange(n):
        for i in range(n):
            t = 0.0
            for a in range(8):
                ca = math.cos(a * 0.785398 + 0.3); sa = math.sin(a * 0.785398 + 0.3); m = 0.0; s = step0
                for k in range(13): m = max(m, (lin(h, i + ca * s, j + sa * s) - h[j, i]) / (s * dx)); s *= 1.55
                t += 1 - m / math.sqrt(1 + m * m)
            out[j, i] = t / 8
    return out

@nb.njit(cache=True)
def tex(t, u, v, foot, size):
    """box filtered scan sample, wraps. t: list of mip levels, linear rgb"""
    l = 0; n = t[0].shape[0]; f = foot / size * n
    while f > 1.4 and l < len(t) - 1: f *= 0.5; l += 1
    m = t[l]; n = m.shape[0]; u = (u / size) % 1.0 * n; v = (v / size) % 1.0 * n; i = int(u) % n; j = int(v) % n; a = u - int(u); b = v - int(v); i2 = (i + 1) % n; j2 = (j + 1) % n
    return (m[j, i] * (1 - a) + m[j, i2] * a) * (1 - b) + (m[j2, i] * (1 - a) + m[j2, i2] * a) * b

def mips(name, tint=None, sat=1.0, size=1024):
    a = np.asarray(Image.open(f'{SCANS}/{name}/color.jpg').convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32) / 255; a = np.where(a < 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); l = a.mean(-1, keepdims=True); a = l + (a - l) * sat
    if tint is not None: a = a / a.mean((0, 1)) * np.array(tint, np.float32)        # keep the structure of the scan, set its mean colour
    out = nb.typed.List(); a = np.ascontiguousarray(a.astype(np.float32))
    while True:
        out.append(a); n = a.shape[0]
        if n == 1: return out
        a = np.ascontiguousarray(a.reshape(n // 2, 2, n // 2, 2, 3).mean((1, 3)))

# class ids, also written into heights.bin
C_WATER, C_ROCK, C_GRASS, C_FOREST, C_SALT, C_ROAD, C_SHORE, C_SCRUB, C_FIELD = range(9)

@nb.njit(cache=True)
def weights(x, z, h, sl, slc, D, acc, m, town, road, out):
    """material weights: rock, scree, grass, forest, scrub, shore, salt, road, field, snow"""
    n1 = fbm(x / 640, z / 640, 601, 4, 0.55); n2 = fbm(x / 120, z / 120, 611, 4, 0.55); n3 = fbm(x / 28, z / 28, 621, 3, 0.55); alt = h + n1 * 260
    rock = ss(0.80, 1.05, sl + n3 * 0.40 + n2 * 0.30 + ss(700, 1500, alt) * 0.20); rock = max(rock, ss(0.66, 0.76, n2 + 0.35 * n3 + 0.30 * ss(500, 1300, alt)) * ss(0.18, 0.4, sl))
    scree = ss(0.48, 0.62, sl + n2 * 0.25) * ss(520, 1000, alt + 220 * n2) * (1 - rock)
    timber = 1 - ss(820, 1100, alt + n2 * 200); wet = ss(4.2, 6.0, acc + n2 * 1.2)
    forest = ss(0.0, 0.12, n1 * 0.9 + n2 * 0.55 + 0.10 * wet + 0.14 * ss(0.2, 0.45, slc) - 0.10 * (1 - ss(40, 160, h)) + 0.10 * ss(250, 600, h) + 0.015) * timber * ss(5, 14, h) * (1 - ss(1.0, 1.3, sl)) * ss(25, 80, D)
    shore = 1 - ss(0.6, 3.4 + 2 * n2, h + 0.0 * D); shore *= 1 - ss(50, 90, D)
    snow = ss(1290, 1520, h + n2 * 260 + n1 * 200) * (1 - ss(0.62, 0.95, sl + n3 * 0.3)) * 0.9
    flat = (1 - ss(0.13, 0.22, slc)) * (1 - ss(150, 260, h)) * ss(3, 6, h) * ss(0.0, 0.12, n1 + 0.10)
    forest *= (1 - flat) * (1 - min(1.0, town * 1.4)) * (1 - m) * (1 - road); rock *= (1 - m) * (1 - road)
    scrub = ss(-0.12, 0.16, n2 + 0.4 * n3 + 0.1) * timber * (1 - forest) * (1 - flat) * ss(4, 10, h)
    out[0] = rock; out[1] = scree; out[3] = forest * (1 - rock * 0.75); out[4] = scrub; out[5] = shore; out[6] = m; out[7] = road; out[8] = flat; out[9] = snow; out[2] = 1.0

@nb.njit(cache=True)
def texel(G, T, x, z, foot, sun, out):
    """out: albedo rgb (linear), ao, normal x, normal z, tan of the horizon towards the sun, hardness (1 bare rock .. 0 soft plants)"""
    hf, hn, df, dn, af, slf, sln, vf, vn, hbf, hbn, mm, pan, town, road = G; near = inside(x, z, 4.0); e = max(foot * 0.6, 0.7 if near else 1.6)
    h = height(hf, hn, slf, x, z, foot); hx = (height(hf, hn, slf, x + e, z, foot) - height(hf, hn, slf, x - e, z, foot)) / (2 * e); hz = (height(hf, hn, slf, x, z + e, foot) - height(hf, hn, slf, x, z - e, foot)) / (2 * e)
    sl = math.hypot(hx, hz); slc = gn(sln, x, z) if near else gf(slf, x, z); D = gn(dn, x, z) if near else gf(df, x, z); acc = gf(af, x, z); m = gn(mm, x, z) if near else 0.0; tw = gn(town, x, z) if near else 0.0; rd = gn(road, x, z) if near else 0.0
    w = np.empty(10); weights(x, z, h, sl, slc, D, acc, m, tw, rd, w); n1 = fbm(x / 300, z / 300, 701, 4, 0.55); n2 = fbm(x / 40, z / 40, 711, 4, 0.55); n0 = fbm(x / 1700, z / 1700, 721, 3, 0.5)
    # triplanar rock: the dominant side view keeps cliffs from smearing
    ax = abs(hx); az = abs(hz); side = ss(0.6, 1.2, sl); q = z if ax > az else x
    r = tex(T[0], x, z, foot, 55.0) * (1 - side) + tex(T[0], q, h, foot, 55.0) * side if True else tex(T[0], x, z, foot, 55.0)
    r2 = tex(T[1], q * side + x * (1 - side), h * side + z * (1 - side), foot, 21.0); st = fbm(q / 160, (h + n1 * 40) / 11, 731, 3, 0.6); wea = fbm(q / 14, h / 70, 741, 3, 0.6)
    c = (r * 0.45 + r2 * 0.55) * (1 + 0.55 * st + 0.35 * wea * side + 0.35 * n2); warm = np.array([1.12, 0.99, 0.80]); cool = np.array([0.93, 1.0, 1.07]); t = ss(-0.3, 0.3, n0 + 0.6 * st); c = c * (warm * t + cool * (1 - t)); hard = 1.0
    # bottom up: grass, scrub, fields, scree, forest, rock, shore, salt, road, snow
    dry = ss(-0.25, 0.25, n1 + 0.5 * n2 + 0.12); g = tex(T[2], x, z, foot, 70.0) * (1 - dry) + tex(T[3], x, z, foot, 23.0) * dry; g = g * (1 + 0.7 * n2 + 0.3 * n1)
    col = g; hd = 0.25; bump = 0.0; dark = 1.0
    if w[4] > 0:                                                          # maquis: round dark bushes in dry grass
        d1, d2, cid = cell(x / 6.5, z / 6.5, 801); b = (1 - ss(0.30, 0.46, d1)) * (cid < 0.72); b = b if foot < 5 else 0.42; b *= w[4]
        col = col * (1 - b) + np.array([0.052, 0.062, 0.026]) * (0.7 + 0.7 * cid) * b; bump += b * (2.4 * math.sqrt(max(0.0, 1 - (d1 / 0.46) ** 2)) if foot < 4 else 0.0)
    if w[8] > 0:                                                          # fields and groves with hedges
        wx = x + fbm(x / 260, z / 260, 821, 2, 0.5) * 60; wz = z + fbm(x / 260, z / 260, 831, 2, 0.5) * 60; d1, d2, cid = cell(wx / 118, wz / 74, 811); k = int(cid * 5); a = cid * 40.0; row = math.sin((x * math.cos(a) + z * math.sin(a)) * 0.9) if foot < 2.2 else 0.0
        f = np.array([0.30, 0.235, 0.115]) if k == 0 else np.array([0.125, 0.135, 0.050]) if k == 1 else np.array([0.225, 0.150, 0.090]) if k == 2 else np.array([0.19, 0.17, 0.082]) if k == 3 else np.array([0.080, 0.092, 0.044])
        f = f * (1 + 0.16 * row + 0.45 * n2); hed = 1 - ss(0.035, 0.075, d2 - d1) if foot < 12 else 0.12; f = f * (1 - hed) + np.array([0.040, 0.050, 0.022]) * hed; col = col * (1 - w[8]) + f * w[8]; bump += hed * 2.0 * w[8] * (foot < 5)
    if w[1] > 0: s = tex(T[4], x, z, foot, 26.0) * (1 + 0.4 * n2); col = col * (1 - w[1]) + s * w[1]; hd = hd * (1 - w[1]) + 0.7 * w[1]
    rk = w[0]; col = col * (1 - rk) + c * rk; hd = hd * (1 - rk) + rk
    f = w[3]
    if f > 0:                                                             # canopy: crowns with gaps, lighter tips
        d1, d2, cid = cell(x / 8.2, z / 8.2, 841); d3, d4, ci2 = cell(x / 14.0 + 5, z / 14.0, 851); mix = ss(-0.1, 0.12, fbm(x / 210, z / 210, 861, 3, 0.5)); base = np.array([0.030, 0.044, 0.019]) * (1 - mix) + np.array([0.062, 0.070, 0.027]) * mix
        crown = max(0.0, 1 - (d1 / 0.62) ** 2) * (0.7 + 0.6 * cid) if foot < 7 else 0.45; f2 = ss(0.25, 0.6, f + (cid - 0.5) * 0.7) if foot < 7 else f; c2 = base * (0.45 + 1.15 * crown) * (0.75 + 0.5 * cid) * (1 + 0.5 * n2) if foot < 7 else base * (0.86 + 0.5 * n2 + 0.25 * (ci2 - 0.5))
        col = col * (1 - f2) + c2 * f2; hd *= 1 - f2; bump += f2 * (6.0 * math.sqrt(crown) if foot < 7 else 0.0)
    if w[5] > 0:                                                          # rocks and shingle at the shore: pale above, dark wet band below
        flatb = 1 - ss(0.12, 0.35, sl); s = tex(T[5], x, z, foot, 15.0) * (1 - flatb) + tex(T[4], x, z, foot, 26.0) * 1.15 * flatb; wetb = 1 - ss(-0.6, 0.7 + n2, h); s = s * (1 - 0.68 * wetb); col = col * (1 - w[5]) + s * w[5]; hd = hd * (1 - w[5]) + 0.8 * w[5]
    if w[6] > 0.02:                                                       # salt pans: brine, wet and dry salt, mud, drystone walls
        i = min(max(int((x - NX0) / NS * NN), 0), NN - 1); j = min(max(int((z - NZ0) / NS * NN), 0), NN - 1); k = float(pan[j, i]); u = x + z * 0.35 if z > 700 else z - x * 0.2; u += fbm(x / 60, z / 60, 871, 2, 0.5) * 5; ln = 34 + 30 * rnd(int(k), 3, 9); c0 = math.floor(u / ln + k * 0.37); fr = (u / ln + k * 0.37) - c0; v = rnd(int(c0), int(k), 17)
        s = np.array([0.80, 0.79, 0.76]) * (0.80 + 0.5 * n2) if v < 0.36 else np.array([0.50, 0.33, 0.27]) * (1 + 0.5 * n2) if v < 0.50 else np.array([0.14, 0.18, 0.165]) * (1 + 0.4 * n2) if v < 0.72 else np.array([0.60, 0.58, 0.52]) * (0.8 + 0.6 * n2) if v < 0.86 else np.array([0.27, 0.23, 0.17]) * (1 + 0.6 * n2)
        wall = max(1 - ss(0.9 / ln, 2.0 / ln, min(fr, 1 - fr)), ss(0.16, 0.40, sl)) if foot < 6 else 0.1; heap = 0.0
        if v < 0.36 and foot < 4: d1, d2, cid = cell(x / 9.0, z / 9.0, 881); heap = max(0.0, 1 - d1 / 0.28) * (cid < 0.4); bump += heap * 1.6; s = s * (1 - heap) + np.array([0.86, 0.85, 0.83]) * heap
        s = s * (1 - wall) + c * 0.72 * wall; col = col * (1 - w[6]) + s * w[6]; hd = hd * (1 - w[6]) + wall * w[6]
    if w[7] > 0.02: k = ss(0.3, 0.6, w[7]); col = col * (1 - k) + np.array([0.23, 0.215, 0.19]) * (1 + 0.3 * n2) * k; hd = hd * (1 - k) + 0.6 * k
    if w[9] > 0: col = col * (1 - w[9]) + np.array([0.80, 0.83, 0.88]) * w[9]; hd *= 1 - w[9]
    v = gn(vn, x, z) if near else gf(vf, x, z); blur = gn(hbn, x, z) if near else gf(hbf, x, z); cav = (h - blur) / (3.5 if near else 22.0); cav = max(-1.0, min(1.0, cav)); ao = min(1.0, max(0.05, v * (1 + 0.32 * cav))); col = col * (1 + 0.14 * cav)
    # bumps of plants act on the normal only
    if bump > 0 and foot < 7:
        jx = rnd(int(math.floor(x / 1.3)), int(math.floor(z / 1.3)), 33) - 0.5; jz = rnd(int(math.floor(x / 1.3)), int(math.floor(z / 1.3)), 34) - 0.5; hx += jx * min(bump, 5) * 0.16; hz += jz * min(bump, 5) * 0.16
        if f > 0.3: d = 0.8; b0 = max(0.0, 1 - (cell((x + d) / 8.2, z / 8.2, 841)[0] / 0.62) ** 2) - max(0.0, 1 - (cell((x - d) / 8.2, z / 8.2, 841)[0] / 0.62) ** 2); b1 = max(0.0, 1 - (cell(x / 8.2, (z + d) / 8.2, 841)[0] / 0.62) ** 2) - max(0.0, 1 - (cell(x / 8.2, (z - d) / 8.2, 841)[0] / 0.62) ** 2); hx += b0 * 2.0 * f; hz += b1 * 2.0 * f
    s = 5.0 if near else 16.0; top = -1.0; sx = sun[0] / math.hypot(sun[0], sun[2]); sz = sun[2] / math.hypot(sun[0], sun[2])
    for k in range(70):
        px = x + sx * s; pz = z + sz * s
        if abs(px) > FAR or abs(pz) > FAR or s > 11000: break
        o = gn(hn, px, pz) if inside(px, pz, 4.0) else gf(hf, px, pz); top = max(top, (o - h - 0.3) / s); s = s * 1.085 + 1.0
    n = math.sqrt(1 + hx * hx + hz * hz); out[0:3] = np.maximum(col, 0.004); out[3] = ao; out[4] = -hx / n; out[5] = -hz / n; out[6] = max(top, 0.0); out[7] = min(max(hd, 0.0), 1.0)
    return h

def load():
    F = np.load(f'{WORK}/far.npz'); N = np.load(f'{WORK}/near.npz'); f32 = lambda a: np.ascontiguousarray(a.astype(np.float32)); hf, hn = f32(F['h']), f32(N['h']); cf, cn = 2 * FAR / NF, NS / NN
    g = lambda h, c, s: f32(nd.gaussian_gradient_magnitude(h, s) / c); up = lambda a: f32(nd.zoom(a, 2, order=1)); v = lambda h, c: up(skyview(f32(nd.zoom(h, 0.5, order=1)), c * 2, 1.0))
    G = (hf, hn, f32(F['d']), f32(N['d']), f32(F['a']), g(np.maximum(hf, WATER), cf, 1.2), g(np.maximum(hn, WATER), cn, 5), v(np.maximum(hf, WATER), cf), v(np.maximum(hn, WATER), cn), f32(nd.gaussian_filter(hf, 2.5)), f32(nd.gaussian_filter(hn, 3)), f32(N['m']), np.ascontiguousarray(N['pan']), f32(N['town']), f32(N['road']))
    T = nb.typed.List(); [T.append(t) for t in (mips('aerial_rocks_02', (0.31, 0.29, 0.255), 0.35), mips('rock_face_03', (0.33, 0.30, 0.26), 0.5), mips('rocky_terrain_02', (0.105, 0.112, 0.046), 0.75), mips('aerial_grass_rock', (0.20, 0.175, 0.085), 0.55), mips('aerial_ground_rock', (0.36, 0.33, 0.285), 0.6), mips('coast_sand_rocks_02', (0.24, 0.215, 0.175), 0.45))]
    return G, T
