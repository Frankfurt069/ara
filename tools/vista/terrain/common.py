"""Shared noise, sampling and layout of the ARA vista terrain. World axes as in the game: +x east, +z south, y up, metres."""
import os, sys, numpy as np, numba as nb
WORK = os.environ.get('ARA_TERRAIN_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/vista-terrain/build')
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
SCANS = os.environ.get('ARA_SCANS', '/tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven/textures')
os.makedirs(WORK, exist_ok=True)
WATER = -1.6                                   # layout.kai.waterY
FAR = 14000.0; NF = 2048                       # far grid: +-14 km, 13.7 m cells
NX0, NZ0, NS = -1200.0, -1700.0, 3840.0; NN = 2048   # near grid: origin and size, 1.9 m cells

@nb.njit(cache=True)
def _h(ix, iz, s):
    h = (ix * 374761393 + iz * 668265263 + s * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return (h ^ (h >> 16)) & 0xffffffff

@nb.njit(cache=True)
def rnd(ix, iz, s): return _h(ix, iz, s) / 4294967296.0

@nb.njit(cache=True)
def grad(x, z, s):
    ix = int(np.floor(x)); iz = int(np.floor(z)); fx = x - ix; fz = z - iz
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); v = fz * fz * fz * (fz * (fz * 6 - 15) + 10); r = 0.0
    for j in range(2):
        for i in range(2):
            a = _h(ix + i, iz + j, s) / 4294967296.0 * 6.283185307
            r += (u if i else 1 - u) * (v if j else 1 - v) * (np.cos(a) * (fx - i) + np.sin(a) * (fz - j))
    return r * 1.5

@nb.njit(cache=True)
def fbm(x, z, s, o, gain=0.5):
    a = 1.0; t = 0.0; n = 0.0
    for k in range(o):
        t += a * grad(x, z, s + k); n += a; a *= gain; x, z = 1.62 * x + 1.18 * z + 7.1, -1.18 * x + 1.62 * z - 3.7
    return t / n

@nb.njit(cache=True)
def ridge(x, z, s, o, gain=0.5):
    a = 1.0; t = 0.0; n = 0.0; w = 1.0
    for k in range(o):
        r = 1 - abs(grad(x, z, s + k)) * 1.6; r = max(r, 0.0) ** 2; t += a * r * w; n += a; w = min(1.0, max(0.0, r * 1.6)); a *= gain; x, z = 1.62 * x + 1.18 * z + 3.1, -1.18 * x + 1.62 * z - 9.7
    return t / n

@nb.njit(cache=True)
def cell(x, z, s):
    """nearest distance, second distance, id of the nearest point"""
    ix = int(np.floor(x)); iz = int(np.floor(z)); d1 = 9.0; d2 = 9.0; c = 0
    for j in range(-1, 2):
        for i in range(-1, 2):
            px = ix + i + rnd(ix + i, iz + j, s) * 0.9 + 0.05; pz = iz + j + rnd(ix + i, iz + j, s + 91) * 0.9 + 0.05
            d = np.hypot(px - x, pz - z)
            if d < d1: d2 = d1; d1 = d; c = _h(ix + i, iz + j, s + 7)
            elif d < d2: d2 = d
    return d1, d2, c / 4294967296.0

@nb.njit(cache=True)
def ss(a, b, x):
    t = (x - a) / (b - a); t = 0.0 if t < 0 else 1.0 if t > 1 else t
    return t * t * (3 - 2 * t)

@nb.njit(cache=True)
def bicubic(g, u, v):
    """Catmull-Rom sample, u to the right (x), v down (z), in cells"""
    n, m = g.shape; ix = int(np.floor(u)); iz = int(np.floor(v)); fx = u - ix; fz = v - iz; r = 0.0
    wx = (-0.5 * fx + fx * fx - 0.5 * fx ** 3, 1 - 2.5 * fx * fx + 1.5 * fx ** 3, 0.5 * fx + 2 * fx * fx - 1.5 * fx ** 3, -0.5 * fx * fx + 0.5 * fx ** 3)
    wz = (-0.5 * fz + fz * fz - 0.5 * fz ** 3, 1 - 2.5 * fz * fz + 1.5 * fz ** 3, 0.5 * fz + 2 * fz * fz - 1.5 * fz ** 3, -0.5 * fz * fz + 0.5 * fz ** 3)
    for j in range(4):
        jj = min(max(iz + j - 1, 0), n - 1)
        for i in range(4):
            r += wz[j] * wx[i] * g[jj, min(max(ix + i - 1, 0), m - 1)]
    return r

# Coast, km. Land lies left of the line, walking from the south edge over the refinery to the east edge.
COAST = [(-2.5,14.5),(-1.8,9),(0.2,7),(1.0,5.2),(0.3,4.0),(0.9,3.0),(1.75,2.2),(2.02,1.55),(1.86,1.16),(1.5,0.97),(1.12,0.93),(0.75,1.02),(0.42,1.05),(0.16,0.84),(0.03,0.5),(0.0436,0.2),
  (0.0436,0.06),(0.0436,-0.06),(0.055,-0.2),(0.15,-0.42),(0.36,-0.62),(0.6,-0.6),(0.79,-0.44),(0.88,-0.32),(1.06,-0.29),(1.28,-0.265),(1.4,-0.12),(1.56,-0.05),(1.85,0.12),(2.12,0.17),(2.26,0.0),(2.22,-0.4),(2.55,-1.0),
  (3.4,-1.6),(4.5,-1.5),(5.5,-0.9),(6.2,-0.95),(6.4,-2.0),(8.2,-3.2),(10.5,-2.9),(12,-3.6),(14.5,-3.3)]
# Islands: x, z, radius (km), height (m)
ISLANDS = [(2.42,0.34,0.045,34),(2.36,0.46,0.028,22),(2.62,0.30,0.03,16),(5.2,3.1,0.55,190),(6.1,3.5,0.28,85),(9.6,3.4,0.9,420),(8.3,0.9,0.22,60),(12.2,1.6,1.1,520)]
# Uplift of the ranges: x, z, radius x, radius z (km), weight
UPLIFT = [(-5.2,-0.6,2.4,2.8,1.0),(-4.6,3.4,2.4,2.0,0.7),(-2.6,-4.8,2.6,2.0,0.95),(1.2,-5.4,2.6,1.7,1.1),(4.6,-5.2,2.4,1.5,1.15),(7.6,-6.3,2.6,1.6,1.3),(11.5,-6.6,2.6,1.6,1.0),(9.2,-4.7,1.5,1.1,2.2),(12.3,-4.9,1.7,1.0,2.2),(0.5,-9.5,8,3,1.0),(-9,0,3,9,1.0),(5.4,-2.4,0.9,0.9,0.42),(-2.4,6.0,2.0,1.6,0.35)]
# Hills close by: x, z, radius x, radius z (m), height (m), cliff at the shore (m)
HILLS = [(1760,-300,400,330,50,85),(1230,-680,360,260,70,0),(1700,1500,330,330,95,70),(1050,1620,520,360,34,0),(330,-1150,520,420,190,0),(-620,-700,560,420,140,0),(-900,500,520,600,130,0),(2900,-1500,700,500,240,110),(5450,-1650,700,650,330,190)]
# Level sites of src/map/vista/industry.js (PADS): x, z, width, depth, turn, y
PADS = [(-51,-206,192,112,0,12.9),(-18,160,84,120,0,1.5),(108,-400,40,26,-0.2426,1.8)]
