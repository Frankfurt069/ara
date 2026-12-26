"""Field watch, worn on the inside of the left wrist, where the hand on the weapon shows it: turned case, notched bezel, dial with hands, crystal, woven strap. Built on the right hand like everything, mirrored later; the dial is symmetric."""
from shape import *
STEEL, DIAL, LUME, BLACK = 0, 1, 2, 3
class Bag:
    def __init__(s): s.P, s.T, s.st, s.ch, s.m, s.n, s.c = [], [], [], [], [], 0, 0
    def add(s, P, T, st, ch, mat): k = len(P); s.P.append(P); s.T.append(np.asarray(T) + s.n); s.st.append(st); s.ch.append(np.asarray(ch) + s.c); s.c += int(np.max(ch)) + 1; s.m.append(np.full(k, float(mat))); s.n += k
    def lathe(s, prof, mat, n=96, notch=None):
        prof = np.array(prof, float); a = np.linspace(0, 2 * np.pi, n + 1); R = np.repeat(prof[:, :1], n + 1, 1); Z = np.repeat(prof[:, 1:], n + 1, 1)
        if notch: R = R - notch(a[None], R, Z)
        P = np.stack([R * np.cos(a), R * np.sin(a), Z], -1); d = np.diff(prof, axis=0); flat = np.abs(d[:, 0]) > np.abs(d[:, 1]) * .8; at = np.r_[0, np.cumsum(np.linalg.norm(d, axis=1))]
        run = np.r_[0, np.cumsum(flat[1:] != flat[:-1])]
        for r in np.unique(run):
            k = np.flatnonzero(run == r); i0, i1 = k[0], k[-1] + 1; q = P[i0:i1 + 1]; T = grid(n + 1, i1 - i0 + 1); st = q[..., :2] if flat[i0] else np.stack([np.broadcast_to(a * prof[i0:i1 + 1, 0].mean(), q.shape[:2]), np.repeat(at[i0:i1 + 1, None], n + 1, 1)], -1); s.add(q.reshape(-1, 3), T, st.reshape(-1, 2), np.zeros(len(T)), mat)
    def slab(s, outline, z0, z1, bev, mat):
        o = np.array(outline, float); n = len(o); c = o.mean(0); d = o - c; ins = c + d * (1 - bev / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)); ring = lambda p, z: np.column_stack([p, np.full(n, z)]); side = np.vstack([ring(o, z0), ring(o, z1 - bev), ring(ins, z1)]); side = np.vstack([np.vstack([side[i * n:(i + 1) * n], side[i * n:i * n + 1]]) for i in range(3)]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([o, o[:1]]), axis=0), axis=1))]; s.add(side, grid(n + 1, 3), np.stack([np.tile(L, 3), np.repeat([0, z1 - bev - z0, z1 - z0 + bev * .4], n + 1)], 1), np.zeros((n) * 4), mat); top = np.vstack([ring(ins, z1), [[*ins.mean(0), z1]]]); s.add(top, [[i, (i + 1) % n, n] for i in range(n)], top[:, :2], np.zeros(n), mat)
    def done(s): return np.vstack(s.P), np.vstack(s.T), np.vstack(s.st), np.concatenate(s.ch).astype(int), np.concatenate(s.m)
def build(rig, base, band, orientT, one):
    ax = unit(rig.arm); c = np.array([-2.2, -44, -4.5]); up = unit(np.array([-.62, 0, -.78])); up = unit(up - ax * (ax @ up)); sd = np.cross(ax, up); q = base.P - c; near = np.abs(q @ ax) < 14; top = np.percentile((q @ up)[near & (np.abs(q @ sd) < 13)], 97); b = Bag(); notch = lambda a, R, Z: .9 * ss(.80, .97, np.cos(a * 20)) * ((R > 20.3) & (Z > 8.0) & (Z < 11.2))
    b.lathe([(.02, 1.0), (21.2, 1.3), (22.2, 2.2), (22.4, 6.6), (21.9, 7.3), (21.0, 7.5), (21.0, 7.9), (22.6, 8.2), (22.9, 8.8), (22.9, 10.4), (22.2, 11.3), (20.9, 11.7), (18.0, 11.75), (17.5, 11.4), (17.3, 10.4)], STEEL, 160, notch)       # case and bezel
    b.lathe([(17.3, 10.4), (16.2, 9.0)], BLACK, 96); b.lathe([(16.2, 9.0), (10.0, 9.0), (4.0, 9.0), (.02, 9.0)], DIAL, 96)
    rect = lambda x0, x1, y0, y1, t=0: (lambda p: np.stack([p[:, 0] * np.cos(t) - p[:, 1] * np.sin(t), p[:, 0] * np.sin(t) + p[:, 1] * np.cos(t)], 1))(np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)); cc = lambda r: np.stack([np.cos(np.linspace(0, 2 * np.pi, 24, endpoint=False)) * r, np.sin(np.linspace(0, 2 * np.pi, 24, endpoint=False)) * r], 1)
    for ang, L, w, z, m in ((56, 9.2, .95, 9.55, LUME), (-52, 13.2, .7, 9.8, LUME), (-52, 14.2, .35, 9.7, STEEL), (160, 14.6, .16, 10.05, LUME)): b.slab(rect(-w, w, -2.4, L, np.radians(-ang)), z - .18, z, .1, m)
    b.slab(cc(1.35), 9.2, 10.2, .25, STEEL)
    for y in (-1, 1):                                                                                                     # lugs, crown, two pushers
        for x in (-1, 1): b.slab(np.array([(x * 11.6 - 1.5, y * 17), (x * 11.6 + 1.5, y * 17), (x * 11.6 + 1.5, y * 22.6), (x * 11.6 + .9, y * 23.6), (x * 11.6 - .9, y * 23.6), (x * 11.6 - 1.5, y * 22.6)])[::y], -6.5, 4.4, .7, STEEL)
    P, T, st, ch, m = b.done()
    def side(r, r0, r1, az, z, mat):
        q = Bag(); q.lathe([(.02, 0), (r - .3, 0), (r, .3), (r, r1 - r0 - .4), (r - .4, r1 - r0), (.02, r1 - r0)], mat, 40, (lambda a, R, Z: .28 * (np.cos(a * 14) > .2) * (R > r - .2)) if r > 2.4 else None); p, t, s_, c_, m_ = q.done(); a = np.radians(az); return np.stack([np.cos(a) * (r0 + p[:, 2]) - np.sin(a) * p[:, 0], np.sin(a) * (r0 + p[:, 2]) + np.cos(a) * p[:, 0], z + p[:, 1]], 1), t, s_, c_, m_
    for a in ((3.1, 21.8, 26.2, 0, 4.4, STEEL), (2.0, 21.8, 25.4, 36, 4.4, BLACK), (2.0, 21.8, 25.4, -36, 4.4, BLACK)): p, t, s_, c_, m_ = side(*a); T = np.vstack([T, t + len(P)]); ch = np.r_[ch, c_ + ch.max() + 1]; P = np.vstack([P, p]); st = np.vstack([st, s_]); m = np.r_[m, m_]
    # 12 o'clock points across the arm, seen by the wearer: to the little finger side on the built hand
    ex, ey, ez = ax, sd, up; F = np.stack([-ex, ey, ez], 1) if np.dot(np.cross(-ex, ey), ez) > 0 else np.stack([ex, ey, ez], 1); W = c + up * (top - 1.0) + P @ F.T; n = np.cross(W[T[:, 1]] - W[T[:, 0]], W[T[:, 2]] - W[T[:, 0]]); 
    # outward triangles: lathes and slabs are checked one chart at a time
    mid = W[T].mean(1); cen = c + up * (top + 6)
    rad = np.hypot(P[:, 0], P[:, 1])[T]; hi = P[:, 2][T].min(1); axis = c + up * (top - 1.0)
    for k in np.unique(ch): s = ch == k; o = -dot(n[s], mid[s] - axis - up * ((mid[s] - axis) @ up)[:, None]).sum() if rad[s].min() > 15.5 and rad[s].max() < 17.6 and hi[s].min() > 8.5 else dot(n[s], mid[s] - cen).sum(); f = dot(n[s], np.tile(up, (s.sum(), 1))).sum(); flat = abs(f) > .8 * np.linalg.norm(n[s], axis=1).sum(); T[s] = T[s][:, ::-1] if (f if flat and rad[s].min() < 90 and (mid[s] @ up).mean() > c @ up + top + 3 else o) < 0 else T[s]
    g = np.linspace(0, 2 * np.pi, 65)[:-1]; rr = np.array([.02, 9, 15, 17.2, 17.6]); zz = np.array([12.15, 12.05, 11.8, 11.5, 11.2]); G = np.stack([(rr[:, None] * np.cos(g)).ravel(), (rr[:, None] * np.sin(g)).ravel(), np.repeat(zz, 64)], 1); GT = grid(64, 5, True); GW = c + up * (top - 1.0) + G @ F.T; gn = np.cross(GW[GT[:, 1]] - GW[GT[:, 0]], GW[GT[:, 2]] - GW[GT[:, 0]]); GT = np.where((gn @ up)[:, None] < 0, GT[:, ::-1], GT)
    a = .36; sp, spt, suv, sx = band(base, c, ax, up, 21, a, 2 * np.pi - a, 1.5, gap=.4, nu=150, nv=11); spt = orientT(sp, spt, c, ax); k = one(len(W), 'twist')
    return [dict(name='watch', P=W, T=T, st=st, chart=ch, mat=m, W=k, sides=(1,), dens=1.25), dict(name='watchband', P=sp, T=spt, st=suv, W=one(len(sp), 'twist'), sides=(1,), Lmax=np.full(len(sp), sx['L'])), dict(name='crystal', P=GW, T=GT, st=G[:, :2], W=one(len(GW), 'twist'), sides=(1,), glass=True, occ=0, dens=.05)]
