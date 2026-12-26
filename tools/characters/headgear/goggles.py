"""Ballistic goggles: soft frame with vents, foam, one curved mirror lens, elastic strap."""
from lib import *
def outline(w=172, h=72, notch=17):
    """(u, v), counter-clockwise from the right. Flat brow, dropped cheeks, nose arch."""
    r = [(w / 2, 6), (w / 2 - 6, 26), (w / 2 - 26, h / 2 - 1), (30, h / 2), (0, h / 2 - 1)]; q = [(0, -h / 2 + notch), (11, -h / 2 + notch - 4), (24, -h / 2 + 3), (42, -h / 2), (64, -h / 2 + 5), (w / 2 - 7, -14)]; half = r + [(-x, y) for x, y in r[-2::-1]]; low = [(-x, y) for x, y in q[:0:-1]] + q; return smooth2(half + low, 5, closed=True)
def resample(o, n):
    P = np.array(o); P = np.vstack([P, P[:1]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.arange(n) * L[-1] / n; return np.stack([np.interp(t, L, P[:, k]) for k in range(2)], 1)
def goggles(m, at, tilt=0, R=92, back=None, lens=(.10, .12, .15), col=(.022, .023, .022), n=72, strapcol=(.05, .052, .045), glint=0):
    """at: centre of the lens; tilt: degrees leaning back; back: Skin the foam meets. Returns place(u, v, w)."""
    o = resample(outline(), n); t = math.radians(tilt)
    def place(u, v, w=0):
        u, v, w = np.broadcast_arrays(*[np.asarray(x, float) for x in (u, v, w)]); a = u / R; rr = R + w; x, y = np.sin(a) * rr, np.cos(a) * rr - R; bow = -(v / 60) ** 2 * 5; y = y + bow; return np.stack([x, at[1] + y * math.cos(t) - v * math.sin(t), at[2] + y * math.sin(t) + v * math.cos(t)], -1)
    d = np.roll(o, -1, 0) - np.roll(o, 1, 0); nrm2 = unit(np.stack([d[:, 1], -d[:, 0]], 1)); nrm2 *= np.sign((nrm2 * o).sum(1).mean())
    ringp = lambda ins, w: place(*(o - nrm2 * ins).T, w)
    fr = loft([[tuple(p) for p in ringp(i, w)] for i, w in ((6.5, -1.5), (6.2, 1.6), (5.4, 2.8), (3.8, 3.4), (1.6, 2.6), (.3, .6), (0, -2), (0, -11), (.8, -13), (4.5, -13.4), (6.5, -12))], closed=True); f = m.put(fr, 'polymer', color=col, wear=1.2, dens=1.25)
    if back is not None:
        far = []
        for p, q in zip(ringp(1.5, -12.5), ringp(3.5, -40)): h = back.t.ray_cast(Vector(p), Vector(unit(q - p))); far.append(np.array(h[0]) + unit(p - q) * 1.0 if h[0] and h[3] < 60 else p + unit(q - p) * 12)
        far = np.array(far); far = np.array([(far[i - 1] + 2 * far[i] + far[(i + 1) % n]) / 4 for i in range(n)]); a, b = ringp(1.4, -12.6), ringp(7.5, -12.6); c = (far - far.mean(0)) * .93 + far.mean(0); mid = (a + far) / 2 + unit(a - a.mean(0)) * 1.2
    else: a, far, b = ringp(1.4, -12.6), ringp(1.6, -22), ringp(7.5, -12.6); c = ringp(9, -22); mid = ringp(.6, -18)
    m.put(loft([[tuple(p) for p in r] for r in (a, mid, far, c, b)]), 'foam', color=(.02, .02, .02), dens=.8)
    # lens: rows of shrinking outlines, gently domed
    L = [[tuple(p) for p in place(*((o - nrm2 * 5.6) * k).T, 1.0 + 2.2 * (1 - k * k))] for k in (1, .86, .68, .48, .27, .08)]; le = loft(L, cap=False); bm = bmesh.new(); bm.from_mesh(le.data); bm.verts.ensure_lookup_table(); bm.faces.new([bm.verts[i] for i in range(len(bm.verts) - n, len(bm.verts))]); bm.to_mesh(le.data); bm.free(); q = m.put(le, 'lens', color=lens, dens=1.0, keep=True, dirt=.7)
    P = co(le); c = P.mean(0); fn = np.array(le.data.polygons[0].normal); (fn @ (np.array(le.data.polygons[0].center) - np.array([0, at[1] - R, at[2]])) < 0) and le.data.flip_normals()
    # vents along the brow and the cheeks: dark slots with ribs
    for u0, u1, v, s in ((12, 66, 36.3, 1), (-66, -12, 36.3, 1), (32, 62, -36, -1), (-62, -32, -36, -1)):
        us = np.linspace(u0, u1, 9); vv = np.interp(us, *(lambda z: (z[np.argsort(z[:, 0]), 0], z[np.argsort(z[:, 0]), 1]))(o[(o[:, 1] * s > 12)])); pt = place(us, vv - s * .4, -6.5); nn = place(us, vv + s * 2, -6.5) - place(us, vv, -6.5); m.put(ribbon(pt, nn, [(-3.6, -1), (-3.6, 1.2), (-2.8, 1.8), (2.8, 1.8), (3.6, 1.2), (3.6, -1)]), 'mesh', dens=1.3, wear=.5)
    # strap lugs
    for k in (1, -1):
        c0 = place(k * 80, 6, -6); lug = np.array([place(k * (74 + i * 5), 6, -5 - i * 2.6) for i in range(6)]); nn = np.array([place(k * (74 + i * 5), 6, 5) - place(k * (74 + i * 5), 6, -5) for i in range(6)]); m.put(ribbon(lug, nn, [(-15, -2), (-15, 1.4), (-13, 3), (13, 3), (15, 1.4), (15, -2)], scale=lambda t: (1 - .1 * t, 1)), 'polymer', color=col, wear=1.4, dens=1.2)
    m.sidepoint = [place(k * 99, 6, -18) for k in (1, -1)]; return place
def gstrap(m, sk, pts, w=36, col=(.045, .047, .040), slider=None):
    p, N = sk.path(pts, 46, lift=.6); q = m.put(ribbon(p, N, strap(w, 2.0, .7)), 'webbing', color=col, dens=.95)
    for s in (-1, 1): m.sew(q, [p[i] + N[i] * 2 + unit(np.cross(p[min(i + 1, 45)] - p[max(i - 1, 0)], N[i])) * (w / 2 - 3) * s for i in range(46)], 'stitch')
    for i in (slider or ()):
        T = unit(p[i + 1] - p[i - 1]); b = plate(rect(0, 0, 13, w + 8, 3, 3), 'z', .6, 5.4, 1.2, 2, holes=[rect(0, 0, 4, w + 1, 1, 2)]); M = np.column_stack([T, np.cross(N[i], T), N[i]]); setco(b, co(b) @ M.T + p[i]); m.put(b, 'polymer', color=(.02, .021, .021), wear=1.3)
    return q
