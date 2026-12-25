"""Places the harbour town on the terrain of tools/vista/terrain and packs everything the game loads.
python3 -I tools/vista/town/layout.py <heights> <kitDir> [<preview.png>]   (needs numpy and scipy; ARA_PY adds a package folder)
heights: public/vista/terrain/heights.bin (what the game shows), or near.npz from the terrain build. Run again whenever the terrain changes.
Writes public/vista/town/town.{json,bin}. Triangles that no eye in or above the refinery can see are left out, the town is 1 km away."""
import base64, json, os, sys
if os.environ.get('ARA_PY'): sys.path.insert(0, os.environ['ARA_PY'])
import numpy as np
from scipy import ndimage as nd
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); OUT = ROOT + '/public/vista/town'
KIT = sys.argv[2]; WATER = -1.6; rng = np.random.default_rng(20); R = rng.random
if sys.argv[1].endswith('.npz'): F = np.load(sys.argv[1]); X0, Z0, C, Hraw, SALT = -1200 + 3840 / 4096, -1700 + 3840 / 4096, 3840 / 2048, F['h'].astype(float), F['m'].astype(float)
else: # 961 x 961 points every 4 m: uint16 (metres + 64) * 16, then one class byte each, 4 = salt terrace
    q = 961; b = open(sys.argv[1], 'rb').read(); X0, Z0, C = -1200., -1700., 2.; up = lambda a: nd.zoom(a, (2 * q - 1) / q, order=1, grid_mode=False); Hraw = up(np.frombuffer(b, '<u2', q * q).reshape(q, q) / 16. - 64); SALT = up((np.frombuffer(b, 'u1', q * q, q * q * 2).reshape(q, q) == 4).astype(float))
D = (nd.distance_transform_edt(Hraw > WATER) - nd.distance_transform_edt(Hraw <= WATER)) * C; Hs = nd.gaussian_filter(Hraw, 9.4 / C); D = nd.gaussian_filter(D, 7.5 / C); gz, gx = np.gradient(nd.gaussian_filter(Hraw, 5.6 / C), C); SLOPE = np.hypot(gx, gz)
def at(a, x, z): return nd.map_coordinates(a, [(np.atleast_1d(np.asarray(z, float)) - Z0) / C, (np.atleast_1d(np.asarray(x, float)) - X0) / C], order=1, mode='nearest')
def at1(a, x, z): return float(at(a, x, z)[0])
L = dict(plaster=0, rubble=2, ashlar=3, floor=6, cobble=7, boards=8, earth=17, metal=22)

# Kit ---------------------------------------------------------------------------------------------------------------
meta = json.load(open(KIT + '/kit.json')); raw = open(KIT + '/kit.bin', 'rb').read(); VT = np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('uv', '<f4', 2), ('data', 'u1', 4)])
PART = {k: dict(m, v=np.frombuffer(raw, VT, m['vertices'], m['vertexOffset']), i=np.frombuffer(raw, '<u2', m['indices'], m['indexOffset']).astype(int)) for k, m in meta['parts'].items()}
INST = {k: [] for k in PART}
hexc = lambda h: [int(h[i:i + 2], 16) for i in (0, 2, 4)]
WALLS = [hexc(c) for c in 'f7eeda f9f1e0 f2e6cc f0dfba ecd29e e6c07c dfab62 e2a878 d98f66 cd7a55 e4b093 ecc9ae e3d8c2 cfbf9f c4cbc4 d9a850 f4ead4 e8d8b4 c98a5a d8b98a'.split()]
SHUT = [hexc(c) for c in '3f6b57 2f5a4e 4d7f86 3b6478 6a8f8a 7a5236 5b3f2c 8c9894 d9d6cc 2f4a5e 7b8f5a 9a4c36'.split()]
CLOTH = [hexc(c) for c in 'e8e2d2 d98c4a b5483a 3f7f86 e6c46a f1ede2 55707e'.split()]
def jit(c, a=.05): f = 1 + (R() - .5) * 2 * a; return [int(np.clip(v * f * (1 + (R() - .5) * a), 0, 255)) for v in c]
def pick(a): return a[int(R() * len(a))]
def add(name, x, y, z, yaw=0., s=1., wall=None, roof=None, shut=None, worn=None):
    g = .70 + .30 * R(); w = R(); roof = roof or [int(255 * g), int(255 * min(1, g * (.94 + .10 * w))), int(255 * min(1, g * (.88 + .20 * w)))]
    INST[name].append((x, y, z, yaw, s, jit(wall or pick(WALLS)) + [int(255 * R())], roof + [0], jit(shut or pick(SHUT), .1) + [255 * int(R() < .22 if worn is None else worn)]))

# Static ground: streets, yards, retaining walls, quay, moles ---------------------------------------------------------
SV, SI = [], []
def quad(a, b, c, d, layer, ao=1., scale=3., uv=None):
    a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d)); n = np.cross(c - a, d - b); l = np.linalg.norm(n)
    if l < 1e-6: return
    n /= l; ax = 0 if abs(n[0]) < .75 or abs(n[1]) > .5 else 2; ao = np.broadcast_to(ao, 4); base = len(SV)
    for p, o in zip((a, b, c, d), ao): SV.append((p, n, (p[ax] / scale, (p[2] if abs(n[1]) > .5 else p[1]) / scale), layer, o))
    SI.extend([base, base + 1, base + 2, base, base + 2, base + 3])
def block(x, z, yaw, w, d, y0, y1, top, side, batter=0.):
    c, s = np.cos(yaw), np.sin(yaw); P = lambda u, v, y: (x + u * c + v * s, y, z - u * s + v * c); a, b = w / 2, d / 2; A, B = a + batter, b + batter
    quad(P(-a, b, y1), P(a, b, y1), P(a, -b, y1), P(-a, -b, y1), top)
    for (u0, v0, u1, v1, U0, V0, U1, V1) in ((-A, B, A, B, -a, b, a, b), (A, B, A, -B, a, b, a, -b), (A, -B, -A, -B, a, -b, -a, -b), (-A, -B, -A, B, -a, -b, -a, b)): quad(P(u0, v0, y0), P(u1, v1, y0), P(U1, V1, y1), P(U0, V0, y1), side, (.55, .55, 1, 1))

xs = np.arange(786., 1262., 4.); n = len(xs); zz = np.arange(-700., -200., 1.)
prof = lambda a: np.stack([at(a, np.full_like(zz, x), zz) for x in xs]); PD, PH = prof(D), prof(Hs)
shore = np.array([zz[np.where(PD[i] > -6)[0].max()] for i in range(n)]); shore = nd.gaussian_filter1d(shore, 3, mode='nearest')
top = np.array([zz[np.where((PH[i] < 86) & (PD[i] > 60))[0].min()] if ((PH[i] < 86) & (PD[i] > 60)).any() else -540 for i in range(n)]); top = np.clip(nd.gaussian_filter1d(np.maximum(top, -615), 9, mode='nearest'), -615, -440)
ROWS = 17; t = np.cumsum([0, 2.] + [1 + .13 * np.sin(k * 2.1) for k in range(ROWS - 1)]); t /= t[-1]
Z = np.stack([shore + (top - shore) * f for f in t]); wob = np.stack([1.6 * np.sin(xs * .021 + k * 1.9) + 1.1 * np.sin(xs * .057 + k * 4.1) for k in range(ROWS + 1)]) * np.minimum(np.arange(ROWS + 1), 2)[:, None] / 2; Z = Z + wob
Yr = np.stack([np.maximum(np.maximum(at(Hraw, xs, Z[k] - 2), at(Hs, xs, Z[k] - 9)), at(Hraw, xs, Z[k] - 14)) + .55 for k in range(ROWS)]); Yr = np.stack([nd.gaussian_filter1d(nd.maximum_filter1d(y, 3), 2.2, mode='nearest') for y in Yr]); q0 = np.max([at(Hraw, xs, Z[0] - o) for o in range(-2, 30, 2)], 0) + .25; Yr[0] = np.where(q0 < 3.2, np.maximum(q0, 1.4), q0); Yr[0] = np.maximum(nd.gaussian_filter1d(nd.maximum_filter1d(Yr[0], 3), 2, mode='nearest'), q0); Yr = np.maximum(Yr, 1.4)
SL = np.stack([at(SLOPE, xs, Z[k] - 9) for k in range(ROWS)]); WIDE = [23.] + [4.6 if k % 4 else 6.4 for k in range(1, ROWS)]
centre = 1062.; reach = np.array([[(168 if k < 2 else 205 if k < 5 else 262 - 5 * (k - 5)) + 16 * np.sin(k * 2.7), 172 - 5 * k + 14 * np.sin(k * 1.7 + 1)] for k in range(ROWS)]); on = np.stack([(xs > centre - reach[k][0]) & (xs < centre + reach[k][1]) for k in range(ROWS)]) & (SL < .62)
on = np.stack([nd.binary_opening(nd.binary_closing(o, iterations=3), iterations=3) for o in on]); lerp = lambda a, x: float(np.interp(x, xs, a))
ROOF_HOUSE = 'narrow3 row3 hip3 tower4 stepped palazzo small2 villa terrace2 hotel barn lshape'.split()
def weights(k, x): # quay, old quarter, slope, upper edge
    c = abs(x - centre) / 170
    if k == 0: return dict(row3=5, hip3=4, palazzo=2.4, hotel=1.3, barn=2.2, narrow3=5, tower4=3)
    if k <= 4: return dict(narrow3=6, row3=6, tower4=4, hip3=3.5, stepped=3, palazzo=1.2 * (c < .6), terrace2=2.5, lshape=2.5, barn=.5)
    if k <= 9: return dict(narrow3=4, row3=4, tower4=3, stepped=4, terrace2=4, lshape=3.5, hip3=2.5, small2=2.5, villa=.6 * (c > .5))
    return dict(small2=4, terrace2=4, stepped=3, lshape=3, villa=2.2, narrow3=1.5, hip3=1)
CHURCH = (1046., 5); FOOT = []; GAPS = []; houses = 0
def reserved(k, a, b): return (k in (CHURCH[1], CHURCH[1] + 1) and b > CHURCH[0] - 14 and a < CHURCH[0] + 14) or (k == 2 and b > 1098 and a < 1126)   # church and market square
def angle(k, x): return -np.arctan2(lerp(Z[k], x + 6) - lerp(Z[k], x - 6), 12.)
for k in range(ROWS):
    x = xs[0]; run = 0
    while x < xs[-1]:
        w = weights(k, x); names = list(w); p = np.array([w[q] for q in names], float); name = names[rng.choice(len(names), p=p / p.sum())]; deep = lerp(Z[k], x) - WIDE[k] - lerp(Z[k + 1], x); m = PART[name]
        if m['d'] > deep + 2.5 and name not in ('small2', 'tower4'): name = pick(['small2', 'tower4', 'narrow3']); m = PART[name]
        if name in ('barn', 'hotel', 'palazzo') and np.interp(x, xs, SL[k]) > .3: name = 'row3'; m = PART[name]
        width = m['w']; a, b = x, x + width; i = int(np.clip(round((a + width / 2 - xs[0]) / 4), 0, n - 1))
        if not on[k][i] or reserved(k, a, b): x += 4; continue
        dens = .97 - .035 * max(0, k - 5) - .28 * max(0, (centre - x) / 170 - .8) - .3 * max(0, (x - centre) / 170 - .7)
        if R() > dens: GAPS.append((x + 4, k)); x += 5 + 6 * R(); run = 0; continue
        cx = a + width / 2; th = angle(k, cx); set_back = (.2 if k < 5 else 1.4) * R() * 1.6; z = lerp(Z[k], cx) - WIDE[k] - set_back; yaw = th + (rng.normal() * (.025 if k < 5 else .08)); y = lerp(Yr[k], cx) + .02
        # In the flat quarter some houses turn their gable to the west, towards the bay.
        off = 2. * np.cos(yaw) if name == 'villa' else 0
        add(name, cx - off, y, z, yaw); FOOT.append((cx, z - m['d'] / 2, width / 2, m['d'] / 2, yaw)); houses += 1; run += 1; x = b + (.05 + .5 * R() if R() < .62 and run < 5 else 1.8 + 2.6 * R()); run = 0 if x - b > 1 else run
FT = np.array(FOOT)
def near(x, z):
    dx, dz = x - FT[:, 0], z - FT[:, 1]; c, s = np.cos(FT[:, 4]), np.sin(FT[:, 4]); u, v = np.abs(dx * c - dz * s) - FT[:, 2], np.abs(dx * s + dz * c) - FT[:, 3]; return float(np.min(np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0)))
shade = lambda x, z: float(np.clip(.42 + .16 * max(near(x, z), 0), .42, 1))
for k in range(ROWS):
    for i in range(n - 1):
        if not (on[k][i] and on[k][i + 1]): continue
        x0, x1 = xs[i], xs[i + 1]; s0, s1 = Z[k][i], Z[k][i + 1]; y0, y1 = Yr[k][i], Yr[k][i + 1]; w = WIDE[k]; f0, f1 = s0 - w, s1 - w; e0, e1 = Z[k + 1][i] + .1, Z[k + 1][i + 1] + .1
        A = [shade(x0, s0), shade(x1, s1), shade(x1, f1), shade(x0, f0)]; quad((x0, y0, s0), (x1, y1, s1), (x1, y1, f1), (x0, y0, f0), L['cobble'], A); mid0, mid1 = (f0 + e0) / 2, (f1 + e1) / 2
        up = k + 1 < ROWS and on[k + 1][i] and on[k + 1][i + 1]; h0, h1 = (y0, y1) if up or k < 3 else (at1(Hraw, x0, e0) - 1.2, at1(Hraw, x1, e1) - 1.2); yard = L['earth'] if k > 3 or i % 5 == 0 else L['floor'] if i % 3 else L['cobble']
        quad((x0, y0, f0), (x1, y1, f1), (x1, h1, e1), (x0, h0, e0), yard, [A[3], A[2], .6, .6])
        low = lambda x, z: min(at1(Hraw, x, z + 1), at1(Hraw, x, z)) - 3
        b0, b1 = ((min(low(x0, s0), y0 - 2), min(low(x1, s1), y1 - 2)) if k else (-5., -5.)); par = .85 if k else .0
        quad((x0, b0, s0), (x1, b1, s1), (x1, y1 + par, s1), (x0, y0 + par, s0), L['rubble'] if k else L['ashlar'], (.5, .5, 1, 1))
        if par: quad((x0, y0 + par, s0), (x1, y1 + par, s1), (x1, y1 + par, s1 - .4), (x0, y0 + par, s0 - .4), L['ashlar']); quad((x1, y1, s1 - .4), (x0, y0, s0 - .4), (x0, y0 + par, s0 - .4), (x1, y1 + par, s1 - .4), L['rubble'])
        if i == 0 or not on[k][i - 1]: quad((x0, y0 - 9, e0), (x0, y0 - 9, s0), (x0, y0, s0), (x0, h0, e0), L['rubble'], (.5, .5, 1, 1))
        if i == n - 2 or not on[k][i + 2]: quad((x1, y1 - 9, s1), (x1, y1 - 9, e1), (x1, h1, e1), (x1, y1, s1), L['rubble'], (.5, .5, 1, 1))

# Landmarks
cy = lerp(Yr[5], CHURCH[0]) + .3; add('church', CHURCH[0], cy, lerp(Z[5], CHURCH[0]) - 5, angle(5, CHURCH[0]) - .12, wall=hexc('fbf2de'), roof=[225, 215, 200], worn=False)
sq = 1112.; add('chapel', sq + 8, lerp(Yr[2], sq), lerp(Z[2], sq) - 9, -.5, wall=hexc('fbf6ea'), worn=False)
for x, k in ((905., 6), (1180., 11)): add('chapel', x, at1(Hraw, x, lerp(Z[k], x)) + .8, lerp(Z[k], x), .3, wall=hexc('f8efdc'), worn=False)
flat = lambda x, z: [at1(Hraw, x + a, z + b) for a in (-18, 0, 18) for b in (-14, 0, 14)]
cand = [(at1(Hs, x, z) - 4.5 * np.ptp(flat(x, z)), x, z) for x in np.arange(800, 1200, 8.) for z in np.arange(-720, -500, 8.) if z < lerp(Z[-1], x) - 20]; _, fx, fz = max(cand); add('fort', fx, float(np.mean(flat(fx, fz))) + .5, fz, .25); print('fort', fx, fz, np.ptp(flat(fx, fz)))

# Harbour: two moles, jetties, boats, light
def mole(pts, w):
    for (ax, az), (bx, bz) in zip(pts, pts[1:]): l = np.hypot(bx - ax, bz - az); block((ax + bx) / 2, (az + bz) / 2, -np.arctan2(bz - az, bx - ax), l + w * .3, w, -7, 1.6, L['cobble'], L['rubble'], 4.); yaw = -np.arctan2(bz - az, bx - ax); nx, nz = np.sin(yaw), np.cos(yaw); s = 1 if bz * 0 + nz > 0 else -1; block((ax + bx) / 2 + s * nx * (w / 2 - .7), (az + bz) / 2 + s * nz * (w / 2 - .7), yaw, l, 1.2, 1.6, 3.1, L['ashlar'], L['ashlar'])
sh = lambda x: lerp(shore, x); west = [(946., sh(946) - 6), (962., sh(962) + 26), (992., sh(992) + 58), (1040., sh(1040) + 66), (1086., sh(1086) + 62)]; east = [(1214., sh(1214) - 6), (1206., sh(1206) + 30), (1176., sh(1176) + 52), (1136., sh(1136) + 60)]
mole(west, 8.); mole(east, 7.); add('lighthouse', west[-1][0] + 5, 1.5, west[-1][1], .6, wall=hexc('fbf7ee'), roof=[200, 90, 70], shut=hexc('b0402f'), worn=False); INST['lighthouse'].append((*[east[-1][0] - 3, .2, east[-1][1]], .2, .55, hexc('b5533f') + [9], [200, 90, 70, 0], hexc('2f5a4e') + [0]))
def boat(kind, x, z, yaw): c = hexc(pick(['2f5f7a', '8f3a2c', '3f7f6e', 'e9e4d6', '274156', 'd9a441', '6d8f95', 'f3efe4'])); add(kind, x, WATER + (.12 * R()), z, yaw, 1 + (R() - .5) * .15, wall=hexc('f6f2e8'), shut=c, worn=False)
x = 975.
while x < 1200:
    if not any(abs(x - j) < 5 for j in (1010, 1058, 1106, 1152)): boat(pick(['fisher', 'fisher', 'skiff', 'sloop']), x, sh(x) + 6.5, (0 if R() < .5 else np.pi) + rng.normal() * .06)
    x += 3.6 + 2.5 * R()
for j in (1010., 1058., 1106., 1152.):
    z0 = sh(j); block(j, z0 + 17, 0, 2.4, 36, .1, .5, L['boards'], L['boards'])
    for q in range(6): block(j, z0 + 4 + q * 6, 0, 2.6, .3, -5, .3, L['boards'], L['boards'])
    for side in (-1, 1):
        z = z0 + 14
        while z < z0 + 36: (R() < .86) and boat(pick(['sloop', 'sloop', 'fisher', 'skiff']), j + side * 7.6, z, side * np.pi / 2 + rng.normal() * .04); z += 4 + R()
for _ in range(16): x, z = 985 + 200 * R(), 0; z = sh(x) + 42 + 14 * R(); boat(pick(['fisher', 'sloop', 'skiff']), x, z, 1.1 + rng.normal() * .15)
for _ in range(14): boat(pick(['sloop', 'fisher', 'skiff', 'sloop']), 640 + 560 * R(), -120 + 60 * rng.normal(), 6.28 * R())
i0 = 974.
while i0 < 1196:
    if R() < .55:
        for _ in range(int(2 + 3 * R())): add('parasol', i0 + 3.6 * R(), lerp(Yr[0], i0) + .02, sh(i0) - 17.5 - 3 * R(), R(), shut=pick(CLOTH), worn=False)
    if i0 % 2 < 1.99: add('lamp', i0, lerp(Yr[0], i0) + .02, sh(i0) - 1.2, 0, shut=hexc('3a4442'), worn=False)
    i0 += 11

# Trees: gaps, squares, slopes and the edge of the town
def free(x, z, r): return near(x, z) > r
def ground(x, z):
    for k in range(ROWS):
        i = int(np.clip((x - xs[0]) / 4, 0, n - 1))
        if on[k][i] and lerp(Z[k], x) >= z > lerp(Z[k + 1], x): return lerp(Yr[k], x)
    return at1(Hraw, x, z)
def tree(kind, x, z, s=1.): g = jit(hexc('f0f0f0'), .16); INST[kind].append((x, ground(x, z) - .1, z, 6.28 * R(), s * (.8 + .45 * R()), g + [0], g + [0], jit(hexc('6a5a4a')) + [0]))
for x, k in GAPS:
    for _ in range(1 + int(3 * R())): u, z = x + 6 * (R() - .3), lerp(Z[k], x) - WIDE[k] - 2 - 7 * R(); free(u, z, 1.2) and tree(pick(['olive', 'cypress', 'pine', 'olive']), u, z)
for x in np.arange(978, 1194, 13.): R() < .7 and tree('pine', x, sh(x) - 9.5, .75)
for a in (-15, -13, 13.5, 15): [tree('cypress', CHURCH[0] + a, lerp(Z[5], CHURCH[0]) - 4 - 6 * q, 1.15) for q in range(4)]
n_t = 0
while n_t < 100:
    x, z = 800 + 480 * R(), -700 + 420 * R(); h = at1(Hraw, x, z)
    if h < 3 or h > 150 or at1(SLOPE, x, z) > .8 or not free(x, z, 2.5) or R() > np.exp(-((x - 1040) / 190) ** 2 - ((z + 440) / 170) ** 2) * 1.4: continue
    c = pick(['olive', 'olive', 'cypress', 'pine'])
    for _ in range(int(1 + 4 * R())): u, v = x + rng.normal() * 6, z + rng.normal() * 5; free(u, v, 1.5) and at1(Hraw, u, v) > 2.5 and tree(c, u, v)
    n_t += 1
# Outlying farms and villas on the gentle ground around the bay
far = 0; tries = 0; spots = []
while far < 64 and tries < 60000:
    tries += 1; x, z = (130 + 1150 * R(), -1050 + 820 * R()) if R() < .8 else (120 + 900 * R(), 850 + 620 * R()); h = at1(Hraw, x, z)
    if h < 3.5 or h > 190 or at1(SLOPE, x, z) > .27 or (780 < x < 1250 and z > -600) or np.hypot(x, z) < 330 or at1(SALT, x, z) > .05 or any(np.hypot(x - a, z - b) < 24 for a, b in spots): continue
    if at1(gx, x, z) * -x + at1(gz, x, z) * -z > 0.08 * np.hypot(x, z): continue   # slopes turned away from the refinery are never seen
    spots.append((x, z)); th = np.arctan2(-at1(gx, x, z), -at1(gz, x, z)) + rng.normal() * .3; name = pick(['small2', 'villa', 'barn', 'lshape', 'small2']); m = PART[name]; add(name, x, max(at1(Hraw, x + a, z + b) for a in (-6, 0, 6) for b in (-6, 0, 6)) - .2, z, th); houses += 1; far += 1
    if R() < .5: # a neighbour
        q = 16 + 5 * R(); u, v = x + np.cos(th) * q, z - np.sin(th) * q; name = pick(['small2', 'lshape', 'barn']); add(name, u, max(at1(Hraw, u + a, v + b) for a in (-5, 5) for b in (-5, 5)) - .2, v, th + rng.normal() * .1); houses += 1
    c = pick(['cypress', 'olive', 'pine'])
    for _ in range(3 + int(4 * R())): a = 6.28 * R(); q = 12 + 9 * R(); u, v = x + np.cos(a) * q, z + np.sin(a) * q; tree(c, u, v)

# Culling: a triangle stays when some eye around the refinery sees its front in at least one copy --------------------------
EYES = np.array([[a, b, c] for a in (-70., 70.) for b in (-2., 90.) for c in (-70., 70.)])
def keep(p, nrm, two): # p, n: (tris, instances, 3)
    return two | ((nrm[..., None, :] * (EYES - p[..., None, :])).sum(-1) > -1e-3 * np.linalg.norm(p, axis=-1)[..., None]).any((1, 2))
blob, info, at_ = [], dict(stride=28, instanceStride=32, water=WATER, parts={}), 0
def put(b):
    global at_; o = at_; b = b + bytes(-len(b) % 4); blob.append(b); at_ += len(b); return o
def pack(name, V, I, inst, group, extra):
    M = np.array([[*q[:3], q[3], q[4]] for q in inst]); P = V['p'][I].reshape(-1, 3, 3).astype(float); N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); mid = P.mean(1); c, s = np.cos(M[:, 3]), np.sin(M[:, 3]); rot = lambda a: np.stack([a[:, None, 0] * c + a[:, None, 2] * s, np.broadcast_to(a[:, None, 1], (len(a), len(c))), -a[:, None, 0] * s + a[:, None, 2] * c], -1)
    ok = keep(rot(mid) * M[:, 4][None, :, None] + M[None, :, :3], rot(N), V['data'][I[::3]][:, 2] == 2); I2 = I.reshape(-1, 3)[ok].ravel(); used, inv = np.unique(I2, return_inverse=True); v = V[used]; w32 = len(v) > 65535
    buf = b''.join(np.array(q[:5], '<f4').tobytes() + bytes(q[5]) + bytes(q[6]) + bytes(q[7]) for q in inst); b = V['p']; r = M[:, 4].max() * np.linalg.norm(b, axis=1).max(); lo, hi = M[:, :3].min(0) - r, M[:, :3].max(0) + r
    info['parts'][name] = dict(group=group, vertices=len(v), vertexOffset=put(v.tobytes()), indices=len(I2), indexOffset=put(inv.astype('<u4' if w32 else '<u2').tobytes()), index32=w32, instances=len(inst), instanceOffset=put(buf), sphere=[*((lo + hi) / 2).round(1).tolist(), round(float(np.linalg.norm(hi - lo) / 2), 1)], **extra); return len(I2) // 3
total = 0; report = []
for name, inst in INST.items():
    if not inst: continue
    m = PART[name]; k = pack(name, m['v'], m['i'], inst, m['group'], dict(box=[m['w'], m['h'], m['d']])); total += k * len(inst); report.append(f"{name} {len(inst)}x{k}/{m['indices'] // 3}")
O = np.array([1060., 0, -400.]); S = np.zeros(len(SV), VT); S['p'] = np.array([q[0] for q in SV]) - O; S['n'][:, :3] = np.round(np.array([q[1] for q in SV]) * 127); S['uv'] = np.array([q[2] for q in SV]); S['data'][:, 0] = [q[3] for q in SV]; S['data'][:, 1] = [int(255 * q[4]) for q in SV]
k = pack('ground', S, np.array(SI), [(*O, 0., 1., [255, 255, 255, 0], [255, 255, 255, 0], [128, 110, 90, 0])], 'ground', dict(box=[0, 0, 0])); total += k; report.append(f'ground {k}')
# Region for the shadow map
A = np.array([q[:3] for n_, v in INST.items() if PART[n_]['group'] in ('house', 'landmark') for q in v if 780 < q[0] < 1262 and -640 < q[2] < -200]); info['town'] = dict(min=(A.min(0) - [14, 6, 24]).round(1).tolist(), max=(A.max(0) + [14, 34, 14]).round(1).tolist()); info['houses'] = houses
MX, MZ, MC, MW, MH = 780, -700, 4, 124, 126; mask = np.zeros((MH, MW), bool)   # ground taken by the town, 4 m cells, for trees and rocks of other parts
for k in range(ROWS):
    for i in range(n - 1):
        if on[k][i] and on[k][i + 1]: a, b = int((Z[k + 1][i] - 2 - MZ) / MC), int((Z[k][i] + 2 - MZ) / MC) + 1; mask[max(a, 0):b, int((xs[i] - 2 - MX) / MC):int((xs[i] + 6 - MX) / MC) + 1] = True
mask[int((fz - 22 - MZ) / MC):int((fz + 22 - MZ) / MC), int((fx - 26 - MX) / MC):int((fx + 26 - MX) / MC)] = True; info['built'] = dict(x=MX, z=MZ, cell=MC, w=MW, h=MH, bits=base64.b64encode(np.packbits(mask.ravel(), bitorder='little').tobytes()).decode(), farms=[[round(a), round(b)] for a, b in spots]); info['triangles'] = int(total)
os.makedirs(OUT, exist_ok=True); open(OUT + '/town.bin', 'wb').write(b''.join(blob)); json.dump(info, open(OUT + '/town.json', 'w'), separators=(',', ':'))
print('; '.join(report)); print(houses, 'houses', total, 'triangles', len(info['parts']), 'draws', at_ // 1024, 'KB', info['town'])
if len(sys.argv) > 3:
    from PIL import Image, ImageDraw
    k = 4; im = Image.new('RGB', (480 * k, 480 * k), (210, 200, 170)); d = ImageDraw.Draw(im); q = lambda x, z: ((x - 800) * k, (z + 680) * k)
    hh = Hraw[int((-680 - Z0) / C):int((-200 - Z0) / C), int((800 - X0) / C):int((1280 - X0) / C)]; im.paste(Image.fromarray((np.where(hh > WATER, 120 + hh * .6, 60)).clip(0, 255).astype('uint8')).resize(im.size))
    for K in range(ROWS): d.line([q(a, b) for a, b, o in zip(xs, Z[K], on[K]) if o], fill=(255, 230, 120), width=4)
    for x, z, a, b, th in FOOT: c, s = np.cos(th), np.sin(th); d.polygon([q(x + u * c + v * s, z - u * s + v * c) for u, v in ((-a, b), (a, b), (a, -b), (-a, -b))], fill=(200, 90, 60), outline=(40, 20, 10))
    for name in ('cypress', 'pine', 'olive'): [d.ellipse([q(v[0] - 2, v[2] - 2), q(v[0] + 2, v[2] + 2)], fill=(40, 110, 40)) for v in INST[name]]
    for name in ('fisher', 'sloop', 'skiff', 'church', 'chapel', 'fort', 'lighthouse'): [d.ellipse([q(v[0] - 3, v[2] - 3), q(v[0] + 3, v[2] + 3)], fill=(60, 60, 220)) for v in INST[name]]
    im.resize((1200, 1200)).save(sys.argv[3])
