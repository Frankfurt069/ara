"""Builds all pieces of the glove set and stores them: step "mesh". Extra argument "clay" renders grey pictures."""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
from fields import *
def guard(rig, base, N0):
    """Moulded knuckle guard: one shell over the four knuckles, lies on the closed hand."""
    nu, nv = 121, 47; u = np.linspace(-1, 1, nu); v = np.linspace(-1, 1, nv); U, V = np.meshgrid(u, v); k = np.array([rig.bind[f'{f}_1'][0] for f in FINGERS[1:]]); 
    x = np.interp((U + 1) * 1.5, np.arange(-.45, 4), np.r_[k[0] - (k[1] - k[0]) * .45, k[0], k[1], k[2], k[3], k[3] + (k[3] - k[2]) * .45].reshape(-1, 3)[:, 0][:5] if False else np.zeros(5))
    pts = np.vstack([k[0] - (k[1] - k[0]) * .42, k, k[3] + (k[3] - k[2]) * .40]); s = np.r_[-.42, 0, 1, 2, 3, 3.40]; w = (U + 1) / 2 * 3.82 - .42
    from scipy.interpolate import CubicSpline
    C = CubicSpline(s, pts)(w.ravel()); half = 13.2 + 1.4 * np.cos(np.pi * 2 * w.ravel()) - 2.2 * np.abs(U.ravel()) ** 6; along = unit([.02, 1, -.10]); X = C + along * ((V.ravel() * half) - .5)[:, None]; up = np.tile([0., 0, 1], (len(X), 1)); tilt = (w.ravel() - 1.2) * .16; up[:, 0] = tilt; up[:, 1] = V.ravel() * .35; up = norm(up)
    o = X + up * 60; d = base.ray(o, -up); d = np.where(np.isfinite(d), d, np.nanmax(d)); S = o - up * d[:, None]; g = S.reshape(nv, nu, 3)
    from scipy.ndimage import gaussian_filter
    top = np.stack([gaussian_filter(g[..., i], (6, 7), mode='nearest') for i in range(3)], -1); lift = ((g - top) @ np.array([0, 0, 1.])).max(); top = top + np.array([0, 0, 1]) * max(0, lift * .75)
    # height: rounded rim, four domes, a groove between them, two slots across each dome
    rim = np.minimum(1 - np.abs(U), 1 - np.abs(V) * 1) ; edge = np.minimum((1 - np.abs(U)) * 40, (1 - np.abs(V)) * half.reshape(nv, nu)); cell = np.cos(np.pi * 2 * w.reshape(nv, nu)) * .5 + .5; prof = np.sqrt(np.clip(1 - (1 - np.clip(edge / 3.2, 0, 1)) ** 2, 0, 1)); f = np.stack([V * half.reshape(nv, nu), (w.reshape(nv, nu) + .5) % 1 - .5], -1)
    h = prof * (2.6 + 2.6 * cell ** .7 * ss(1, .25, np.abs(V))); h -= 1.5 * np.exp(-((f[..., 1] - 0) / .5) ** 2) * 0; ins = ss(4.5, 6.2, edge) * ss(.40, .30, np.abs(f[..., 1])); h -= 1.0 * ins * (1 - ss(.1, .22, np.abs(np.abs(V) - .30)) * 0) * ss(.62, .52, np.abs(V)); h += 1.15 * ins * ss(1.5, .7, np.abs(np.abs(f[..., 0]) - 2.9))
    n = np.zeros_like(top); du = np.gradient(top, axis=1); dv = np.gradient(top, axis=0); n = norm(np.cross(du, dv)); P = top + n * (h - 1.2 * (edge < .01) - .6)[..., None]; T = grid(nu, nv); return P.reshape(-1, 3), T, np.stack([U.ravel() * 41, (V * half.reshape(nv, nu)).ravel()], 1), dict(edge=edge.ravel(), ins=ins.ravel(), cell=cell.ravel())
def ring(base, c, ax, up, v, a, out=60):
    """Points of the surface around an axis: rays from outside to the axis. a = angles, 0 = back of the hand, positive to the little finger side."""
    ax = unit(ax); up = unit(np.asarray(up, float) - ax * (ax @ up)); sd = np.cross(ax, up); A, V = np.meshgrid(a, v); d = np.cos(A)[..., None] * up + np.sin(A)[..., None] * sd; o = np.asarray(c) + V[..., None] * ax; D = base.ray((o + d * out).reshape(-1, 3), -d.reshape(-1, 3)); R = out - D.reshape(A.shape); m = np.nanmedian(R); return np.where(np.isfinite(R), R, m), A, V, o, d
def band(base, c, ax, up, width, a0, a1, th, gap=.5, nu=180, nv=15, tip=None, sm=5):
    """A flat strap laid round the limb from angle a0 to a1 (may be more than a full turn: then it lies on itself). Outside, edges and a little of the inside."""
    from scipy.ndimage import gaussian_filter, gaussian_filter1d
    a = np.linspace(a0, a1, nu); v = np.linspace(-width / 2, width / 2, nv); R, A, V, o, d = ring(base, c, ax, up, v, a); R = gaussian_filter(R, (3, 0)); R = np.maximum(R, gaussian_filter(R, (4, 3))) ; R = gaussian_filter1d(R, sm, axis=1, mode='nearest') + gap; turn = (a - a0); lay = np.where(turn > 2 * np.pi - .12, ss(2 * np.pi - .12, 2 * np.pi + .06, turn), 0) * (th + .25); R = R + lay[None, :]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff((o + d * R[..., None])[nv // 2], axis=0), axis=1))]; W = np.ones(nu)
    if tip is not None: e = L[-1] - L; W = np.where(e < tip, np.sqrt(np.clip(1 - (1 - e / tip) ** 2, .02, 1)) * .45 + .55, 1); W[-1] = .55
    rows = []; uv = []; r = min(.5, th * .45)
    prof = [(-1, 0), (-1, th - r), (-1 + 2 * r * .3 / width, th - r * .3), (-1 + 2 * r / width, th)]; prof = prof + [(x, th) for x in np.linspace(-1, 1, nv)[1:-1]] + [(-x, z) for x, z in prof[::-1]]
    for x, z in prof:
        j = (x + 1) / 2 * (nv - 1); i = min(int(j), nv - 2); fj = j - i; Rr = (R[i] * (1 - fj) + R[i + 1] * fj); vv = x * width / 2 * W; rows.append(np.asarray(c) + vv[:, None] * unit(ax) + d[0] * (Rr + z)[:, None]); uv.append(np.stack([L, vv], 1))
    P = np.array(rows); nr = len(prof); T = grid(nu, nr); P = P.reshape(-1, 3); UV = np.array(uv).reshape(-1, 2)
    # closed end of the strap
    end = [r * nu + nu - 1 for r in range(nr)]; mid = len(P); P = np.vstack([P, P[end].mean(0)]); UV = np.vstack([UV, UV[end].mean(0) + [.4, 0]]); T = np.vstack([T, [[end[i], mid, end[i + 1]] for i in range(nr - 1)]])
    return P, T, UV, dict(L=L[-1], turn=2 * np.pi)
def orientT(P, T, c, ax):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); m = P[T].mean(1) - c; m -= np.outer(m @ unit(ax), unit(ax)); return T if dot(n, m).sum() > 0 else T[:, ::-1]
def clayview(pieces, name, views=None, size=(1000, 1000)):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    obs = []
    for p in pieces: o = mesh_from(p['P'], p['T']); o.data.shade_smooth(); obs.append(o)
    clay(WORK, obs, views or {f'{name}_top': ((40, 60, 500), (0, 70, 0), (0, 1, 0), 250), f'{name}_palm': ((0, 60, -500), (0, 60, 0), (0, 1, 0), 250), f'{name}_side': ((-500, 120, 80), (0, 60, 0), (0, 0, 1), 250), f'{name}_eye': ((-160, -330, 330), (0, 60, 0), (0, 0, 1), 210)}, size)
    from PIL import Image
    ims = [Image.open(f'{WORK}/{n}.png').convert('RGB') for n in (views or {f'{name}_{k}': 0 for k in ('top', 'palm', 'side', 'eye')})]; s = Image.new('RGB', (sum(i.width for i in ims[:2]), size[1] * ((len(ims) + 1) // 2))); [s.paste(i, (k % 2 * size[0], k // 2 * size[1])) for k, i in enumerate(ims)]; s.save(f'{WORK}/{name}.png')
def build():
    rig, P, T, E, W, H = skin(); N = vnormals(P, T); fl = Fields(rig); side = smooth(fl.sheet(P, N)['side'], E, 10); h = fl.macro(P, N, side); Q, M = rig.pose(P, N, W); Q = smooth(Q, E, 1, .3); M = vnormals(Q, T); full = Q + M * h[:, None]; print('dense', len(T), 'triangles')
    # turned-in hem, so that nobody looks into an open tube
    e3 = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, c = np.unique(e3, axis=0, return_counts=True); rim = np.unique(u[c == 1]); print('rim', len(rim), P[rim][:, 1].min(), P[rim][:, 1].max())
    Pd, Td = decimate(full, T, 27000); look = Lookup(full, T); at = look.near(Pd); piece = dict(name='glove', P=Pd, T=Td, B=at(Q), M=norm(at(M)), P0=at(P), N0=norm(at(N)), side=at(side[:, None])[:, 0], W=at(W)); print('glove', len(Td))
    base = Lookup(Pd, Td); g, gt, guv, gx = guard(rig, base, None); gt = orientT(g, gt, rig.bind['middle_1'][0] - [0, 0, 60], [0, 1, 0]); one = lambda n, b: (lambda w: (w.__setitem__((slice(None), rig.names.index(b)), 1), w)[1])(np.zeros((n, len(rig.names)))); pieces = [piece, dict(name='guard', P=g, T=gt, st=guv, W=one(len(g), 'hand'), **gx)]
    c = np.array([-1., -14, -4]); s, st, suv, sx = band(base, c, rig.arm, [0, 0, 1], 27, -1.25, 2 * np.pi - .15, 1.9, tip=9, nu=230); st = orientT(s, st, c, rig.arm); wt = np.clip((s[:, 1] + 34) / 40, 0, 1); w = np.zeros((len(s), len(rig.names))); w[:, 2] = wt * .6; w[:, 1] = 1 - wt * .6; pieces.append(dict(name='strap', P=s, T=st, st=suv, W=w, Lmax=np.full(len(s), sx['L']))); return rig, pieces
if __name__ == '__main__':
    import pickle; rig, pieces = build(); pickle.dump(dict(names=rig.names, parent=rig.parent, bind=rig.bind, fing=rig.fing, arm=rig.arm, elbow=rig.elbow, pieces=pieces), open(f'{WORK}/pieces.pkl', 'wb')); print({p['name']: len(p['T']) for p in pieces})
    if 'clay' in sys.argv: clayview(pieces, 'glove')
