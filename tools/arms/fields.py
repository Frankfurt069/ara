"""Pattern pieces of the glove: which material, seams, padding and folds, as functions of the open hand (P0). Millimetres."""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
from shape import *
FABRIC, MESH, LEATHER, PATCH, RUBBER, HEM = range(6)
def sdpoly(p, A):
    """Signed distance to a polygon, negative inside."""
    A = np.asarray(A, float); d = np.full(len(p), 1e9); s = np.ones(len(p))
    for i in range(len(A)):
        a, b = A[i], A[i - 1]; e = b - a; w = p - a; q = w - e * np.clip((w @ e) / (e @ e), 0, 1)[:, None]; d = np.minimum(d, (q * q).sum(1)); c = np.stack([p[:, 1] >= a[1], p[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]]); s = np.where(c.all(0) | (~c).all(0), -s, s)
    return s * np.sqrt(d)
_grid = {}
def lookpoly(p, A):
    """The same from a grid of a quarter millimetre, for millions of points."""
    k = id(A)
    if k not in _grid: x, y = np.meshgrid(np.arange(-90, 90.1, .25), np.arange(-90, 250.1, .25)); _grid[k] = sdpoly(np.stack([x.ravel(), y.ravel()], 1), A).reshape(x.shape).astype('f4')
    from scipy.ndimage import map_coordinates
    return map_coordinates(_grid[k], [(p[:, 1] + 90) * 4, (p[:, 0] + 90) * 4], order=1, mode='nearest')
def rounded(A, r, n=5):
    """Polygon with corners cut to curves."""
    A = np.asarray(A, float); out = []
    for i in range(len(A)):
        p, a, b = A[i], A[i - 1], A[(i + 1) % len(A)]; u, v = unit(a - p), unit(b - p); L = min(r, np.linalg.norm(a - p) * .45, np.linalg.norm(b - p) * .45); s, e = p + u * L, p + v * L
        for k in range(n + 1): t = k / n; out.append((1 - t) ** 2 * s + 2 * t * (1 - t) * p + t * t * e)
    return np.array(out)
# outlines on the open hand, seen from the back (x to the little finger, y to the finger tips)
BACK = rounded([(-31, 88), (-14, 97), (4, 98), (22, 92), (37, 80), (33, 48), (24, 20), (-8, 18), (-17, 32), (-23, 52), (-33, 66)], 10)
PALM = rounded([(-31, 92), (-10, 100), (6, 95), (3, 74), (-6, 62), (-2, 44), (6, 30), (0, 14), (-14, 14), (-30, 30), (-46, 48), (-44, 62), (-30, 72)], 9)
HEEL = rounded([(13, 66), (30, 72), (43, 62), (38, 34), (29, 15), (12, 14), (13, 40)], 9)
def vnoise(p, seed=0):
    i = np.floor(p).astype(np.int64); f = (p - i).astype('f4'); f = f * f * (3 - 2 * f); r = np.zeros(len(p), 'f4')
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ (seed + 7) * 2654435; n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; n = (n ^ (n >> 16)) & 0xffff
                r += n / 65535 * (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
    return r
def fbm(p, size, oct=4, seed=0): return sum(vnoise(p / size * 2 ** o, seed + o * 17) * .5 ** o for o in range(oct)) / sum(.5 ** o for o in range(oct))
class Fields:
    def __init__(s, rig): s.rig = rig; s.L = np.array([lengths(rig, f) for f in FINGERS]); s.web = np.array([48., 15, 16, 15, 14])
    def sheet(s, P, N):
        """Smooth functions whose zero lines are seams. Evaluated on vertices, smoothed there, interpolated to texels."""
        F, t, th, r, d = finger(s.rig, P); on = ss(8, 26, t); L = s.L[F]; thumb = F == 0; z = np.where(thumb[:, None], [[-.45, 0, .9]], [[0., 0, 1]]); dl = norm(z * (1 - on)[:, None] + d * on[:, None]); side = dot(N, dl) + np.where(thumb, .15, .22) * 1.0
        side = np.where(P[:, 1] < 12, N[:, 2] + .22, side); return dict(side=side)
    def cap(s, F, t, th): return t - (s.L[F, 2] - 13.5 - 3.5 * np.cos(th))                                          # leather finger tips, further back on the sides
    def regions(s, P, N, side):
        """side > 0 is the back of the glove. Returns everything the height and the colours need."""
        F, t, th, r, d = finger(s.rig, P); L = s.L[F]; w = s.web[F]; on = t > w - 2; xy = P[:, :2]; back = side > 0; q = dict(F=F, t=t, th=th, r=r, on=on, back=back, L=L)
        q['cap'] = s.cap(F, t, th); q['bk'] = lookpoly(xy, BACK); q['pl'] = lookpoly(xy, PALM); q['he'] = lookpoly(xy, HEEL); q['s'] = th * np.maximum(r, 6); return q
    def pads(s, q):
        """Raised rubber segments on the back of the fingers: signed distance, negative inside."""
        out = np.full(len(q['t']), 9.)
        for a, b, half in ((4.5 + s.web[q['F']] - 1, q['L'][:, 0] - 5.5, 6.6), (q['L'][:, 0] + 6.0, q['L'][:, 1] - 3.5, 6.2)):
            c, h = (a + b) / 2, np.maximum((b - a) / 2, 1); taper = half - .8 * (q['t'] - c) / h; x = np.abs(q['s']) - taper + 2.4; y = np.abs(q['t'] - c) - h + 2.4; out = np.minimum(out, np.hypot(np.maximum(x, 0), np.maximum(y, 0)) + np.minimum(np.maximum(x, y), 0) - 2.4)
        return np.where(q['back'] & (q['F'] > 0), out, 9.)
    def macro(s, P, N, side, seed=0, detail=False):
        """Large relief that also moves the mesh."""
        q = s.regions(P, N, side); F, t, th, L = q['F'], q['t'], q['th'], q['L']; h = np.zeros(len(P)); n1 = fbm(P, 17, 2, seed + 1); n2 = fbm(P, 9, 2, seed + 2); onf = ss(-2, 4, t - s.web[F]); front = ss(.15, -.45, np.cos(th)) * onf; dor = ss(-.1, .5, np.cos(th)) * onf
        for k in (0, 1):                                                                                                     # folds at the two finger joints: deep inside, stretched pleats outside
            u = t - L[:, k] + (n1 - .5) * 3.2
            for off, a, wd in ((0, 1.0, 1.1), (-3.6, .55, .9), (3.4, .5, .9)): h -= front * a * np.exp(-((u - off) / wd) ** 2)
            h += front * .55 * (np.exp(-((u + 1.9) / 1.3) ** 2) + np.exp(-((u - 1.8) / 1.3) ** 2)); env = np.exp(-((t - L[:, k]) / (5.2 if k == 0 else 3.6)) ** 2); h += dor * env * (.42 * np.sin((t - L[:, k]) * 2 * np.pi / 2.35) + .25)
        u = t - s.web[F] + 1 + (n1 - .5) * 4; h -= front * .9 * np.exp(-((u - 4) / 1.2) ** 2)
        p = s.pads(q); h += 1.55 * ss(.25, -1.1, p) + .35 * ss(-1.2, -4, p)
        if detail: h -= .75 * ss(-1.6, -2.4, p) * np.exp(-(((t - s.web[F]) % 4.4 - 2.2) / .55) ** 2)
        hand = 1 - onf; b = q['back']; h += hand * b * 1.1 * ss(.4, -2.6, q['bk']); h += hand * ~b * (.75 * ss(.2, -.7, q['pl']) + 1.25 * ss(.2, -2.2, q['he']))
        # palm: lines of the hand, bunched material under the thumb and at the wrist
        xy = P[:, :2] + (n1 - .5)[:, None] * 5
        for A in ([(-30, 80), (-8, 74), (8, 58), (12, 34)], [(-28, 88), (-4, 90), (20, 80), (40, 78)], [(-4, 97), (14, 95), (38, 86)]):
            d = np.full(len(P), 1e9); A = np.array(A, float); A = np.array([[np.interp(x, np.linspace(0, 1, len(A)), A[:, k]) for k in (0, 1)] for x in np.linspace(0, 1, 17)])
            for _ in range(8): A[1:-1] = (A[:-2] + A[2:] + 2 * A[1:-1]) / 4
            for a, c in zip(A, A[1:]): a, c = np.array(a, float), np.array(c, float); e = c - a; g = xy - a; d = np.minimum(d, np.linalg.norm(g - e * np.clip(g @ e / (e @ e), 0, 1)[:, None], axis=1))
            h += hand * ~b * (-1.15 * np.exp(-(d / 1.25) ** 2) + .5 * np.exp(-((d - 2.6) / 1.5) ** 2))
        y = P[:, 1]; an = np.arctan2(P[:, 2] + 6, P[:, 0]); wr = np.exp(-((y - 8) / 13) ** 2) * (1 - ss(6, 14, np.where(b, 0, 0)))
        h += wr * (.95 * np.sin(y * 2 * np.pi / 6.3 + 5 * n1 + 1.3 * np.sin(an * 2)) * (.35 + .9 * n2)); cuff = ss(-12, -20, y); h += cuff * (.55 * np.sin(y * 2 * np.pi / 8 + 4 * n1) * (.3 + n2) - .4)
        th0 = np.exp(-(np.linalg.norm(P - [-34, 52, -14], axis=1) / 20) ** 2); a = P @ unit([.62, .55, .3]); h += th0 * .75 * np.sin(a * 2 * np.pi / 7.2 + 6 * n1) * (.3 + n2)
        h += 1.1 * (fbm(P, 22, 3, seed + 5) - .5) + .5 * (n1 - .5); h += ss(CUFF + 7, CUFF + 5.6, y) * .8; return h
