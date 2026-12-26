"""Skin of one man: colour, normal, orm at 4K. Own work: melanin and blood model, pores, creases, veins, stubble, cropped hair. No scan, no photo.
python -I paint.py <id> <work dir> [size] [out dir]   size 2048 = quick draft"""
import sys, os, time, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
from PIL import Image
ID, WORK = sys.argv[1], sys.argv[2]; R = int(sys.argv[3]) if len(sys.argv) > 3 else 4096; OUT = sys.argv[4] if len(sys.argv) > 4 else f'{WORK}/tex'; K = R / 4096
D = np.load(f'{WORK}/{ID}.npz'); V, N, T, LT, UV, HAIR = D['V'].astype('f4'), D['N'].astype('f4'), D['T'], D['LT'], D['UV'], D['hair']; rng = np.random.default_rng(100 + ord(ID)); t0 = time.time()
say = lambda *a: print(f'{time.time() - t0:5.0f}s', *a, flush=True)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); g2 = lambda x, s: np.exp(-(x / s) ** 2); nrm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

# ---- the three men
P_ = {
    'a': dict(mel=.52, hem=.62, blotch=1.0, freckle=260, mole=9, stubble=.62, age=.55, hair=(.050, .036, .026), scalp=1.0, oil=.05, line=.062),
    'b': dict(mel=1.62, hem=.55, blotch=.7, freckle=60, mole=7, stubble=.38, age=.25, hair=(.012, .010, .009), scalp=1.0, oil=.10, line=.060),
    'c': dict(mel=.74, hem=.80, blotch=1.25, freckle=420, mole=14, stubble=1.0, age=1.0, hair=(.070, .058, .048), scalp=.72, oil=.03, line=.072)}[ID]
AGE = P_['age']

def vnoise(p, seed=0):
    i = np.floor(p).astype(np.int32); f = (p - i).astype('f4'); f = f * f * (3 - 2 * f); r = np.zeros(len(p), 'f4')
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = ((i[:, 0] + dx) * 73856093) ^ ((i[:, 1] + dy) * 19349663) ^ ((i[:, 2] + dz) * 83492791) ^ (seed * 2654435); n = ((n ^ (n >> 13)) * 1274126177) & 0x7fffffff; n = (n ^ (n >> 16)) & 0xffff
                r += (n / 65535).astype('f4') * (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
    return r
fbm = lambda p, size, oct=3, seed=0: sum(vnoise(p / size * 2 ** o, seed + o * 17) * .5 ** o for o in range(oct)) / sum(.5 ** o for o in range(oct))   # 0..1, size in metres

# ---- rasteriser
px = (UV[LT] * [R, -R] + [0, R]).astype('f8')
def raster():
    lo = np.maximum(np.ceil(px.min(1) - .5).astype('i8'), 0); hi = np.minimum(np.floor(px.max(1) - .5).astype('i8'), R - 1); w = hi - lo + 1; ok = np.flatnonzero((w > 0).all(1)); n = w[ok, 0] * w[ok, 1]; I, TT, BB = [], [], []
    for part in np.array_split(ok, int(n.sum() // 3e6) + 1):
        k = w[part, 0] * w[part, 1]; t = np.repeat(part, k); o = np.arange(len(t)) - np.repeat(np.cumsum(k) - k, k); W_ = w[t, 0]; x, y = lo[t, 0] + o % W_, lo[t, 1] + o // W_; X, Y = x + .5, y + .5; a, b, c = px[t, 0], px[t, 1], px[t, 2]
        d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); d = np.where(np.abs(d) < 1e-12, 1e-12, d); u = ((b[:, 0] - X) * (c[:, 1] - Y) - (b[:, 1] - Y) * (c[:, 0] - X)) / d; v = ((c[:, 0] - X) * (a[:, 1] - Y) - (c[:, 1] - Y) * (a[:, 0] - X)) / d
        m = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6); I.append(y[m] * R + x[m]); TT.append(t[m]); BB.append(np.stack([u[m], v[m], 1 - u[m] - v[m]], 1).astype('f4'))
    I, TT, BB = np.concatenate(I), np.concatenate(TT), np.concatenate(BB); _, f = np.unique(I, return_index=True); return I[f], TT[f].astype('i4'), BB[f]
I, TR, BC = raster(); say('texels', len(I))
VT = T[TR]
def up(a):                                                                      # vertex field -> texels
    a = np.asarray(a, 'f4'); return sum(a[VT[:, k]] * (BC[:, k] if a.ndim == 1 else BC[:, k:k + 1]) for k in range(3))
P = up(V)
E1, E2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; Q1, Q2 = (px[:, 1] - px[:, 0]).astype('f4'), (px[:, 2] - px[:, 0]).astype('f4')
A3 = np.linalg.norm(np.cross(E1, E2), axis=1); A2 = np.abs(Q1[:, 0] * Q2[:, 1] - Q1[:, 1] * Q2[:, 0]); mmpx_t = np.sqrt(A3 / np.maximum(A2, 1e-9)) * 1000
mmv = np.bincount(T.ravel(), np.repeat(mmpx_t, 3), len(V)) / np.maximum(np.bincount(T.ravel(), minlength=len(V)), 1); MM = np.clip(up(mmv), .02, 3)
def touv(t, d):                                                                 # 3D direction (metres) on triangle t -> pixels
    a, b = E1[t], E2[t]; aa, bb, ab = (a * a).sum(1), (b * b).sum(1), (a * b).sum(1); da, db = (d * a).sum(1), (d * b).sum(1); q = np.maximum(aa * bb - ab * ab, 1e-18); x, y = (bb * da - ab * db) / q, (aa * db - ab * da) / q; return Q1[t] * x[:, None] + Q2[t] * y[:, None]
def scatter(n, density):
    """n random surface points, density per vertex -> triangle, weights"""
    w = np.maximum(density[T].mean(1), 0) * A3; t = rng.choice(len(T), n, p=w / w.sum()); b = rng.random((n, 2)); b = np.where(b.sum(1, keepdims=True) > 1, 1 - b, b); return t, np.c_[1 - b.sum(1), b].astype('f4')
at = lambda t, b, a: (a[T[t]] * (b[:, :, None] if a.ndim == 2 else b)).sum(1); uvat = lambda t, b: (px[t] * b[:, :, None]).sum(1)
def stamp(img, xy, r, amp, soft=1.0, shape=None):
    """gaussian dots, strongest wins. r in pixels (array)"""
    m = int(np.ceil(r.max() * 2.2)); o = np.arange(-m, m + 1); c = np.floor(xy).astype(int)
    for oy in o:
        for ox in o:
            x, y = c[:, 0] + ox, c[:, 1] + oy; d2 = ((x + .5 - xy[:, 0]) ** 2 + (y + .5 - xy[:, 1]) ** 2) / (r * r); k = (d2 < 4.8) & (x >= 0) & (y >= 0) & (x < R) & (y < R); np.maximum.at(img, (y[k], x[k]), (amp * np.exp(-d2 ** soft))[k].astype('f4'))

# ---- landmarks
eye = D['eyes'][:, :3]; ez, ey = eye[:, 2].mean(), eye[:, 1].mean(); x, y, z = V.T; ax = np.abs(x); lipx, lipz = D['lines'].T; mz = lipz.mean(); lipy = float(D['lipy']); hand = D['hand']; head = 1 - hand; J = {k[2:]: D[k] for k in D.files if k.startswith('J_')}
mL, mE, mI, mB, mNail = D['m_lips'] * head, D['m_ears'] * head, D['m_inside_mouth'], D['m_eyelids'] * head, D['m_fingernails'] * hand
f_ = (np.abs(x) < .008) & (z > mz + .01) & (z < ez) & (hand < .5); nose = V[f_][V[f_][:, 1].argmax()]; exr = np.minimum(np.linalg.norm(V - eye[0], axis=1), np.linalg.norm(V - eye[1], axis=1)); earv = V[mE > .5]; eary = earv[:, 1].mean(); earz = earv[:, 2].mean()
say('nose', nose.round(3), 'ears y', (earv[:, 1].min() - ey).round(3), (earv[:, 1].max() - ey).round(3), 'z', (earv[:, 2].min() - ez).round(3), (earv[:, 2].max() - ez).round(3), 'mouth z', round(float(mz - ez), 3), 'top', round(float(D['top'] - ez), 3))
exs = (ax - abs(eye[0, 0])); du = z - ez                                       # sideways and up from the eye centre
front = ss(ey - .055, ey - .02, y) * head
blob = lambda X, Z, sx, sz: g2(ax - X, sx) * g2(z - Z, sz) * front
lidrim = np.clip(1 - np.abs(exr - .0165) / .0022, 0, 1) * head * (N[:, 1] > -.2) * (exr < .019)

# ---- where hair grows on the head
lineup = np.interp(ey - y, [-.03, .01, .028, .041, .049, .057, .064, .082, .100, .115, .135, .2], np.array([P_['line'], P_['line'] - .001, P_['line'] - .007, .036, .006, -.021, -.024, -.012, -.012, -.040, -.068, -.074])) + .004 * (fbm(V, .008, 2, 5) - .5) * 2
scalp = ss(-.004, .006, du - lineup) * head * (1 - ss(.2, .6, mE)); stub = D['beard'] * head * (1 - scalp)
scalp = scalp * (1 - .35 * (ID == 'c') * g2(ax - .045, .02) * ss(.05, .07, du) * front)
cheekline = fbm(V, .006, 2, 77); stub = np.clip(stub * (.70 + .6 * cheekline), 0, 1)

# ---- slow colour fields per vertex
fn = lambda size, oct, seed: (fbm(V, size, oct, seed) - .5) * 2
hem = P_['hem'] + .10 * P_['blotch'] * fn(.022, 3, 1) + .12 * P_['blotch'] * fn(.007, 2, 2)
hem += head * (.34 * blob(.040, mz + .040, .022, .020) + .42 * np.exp(-(np.linalg.norm(V - nose, axis=1) / .016) ** 2) + .16 * blob(0, nose[2] + .02, .010, .02) + .42 * mE + .18 * g2(exr - .02, .008) * front - .12 * blob(0, ez + .05, .05, .02) + .20 * blob(0, mz - .035, .016, .012) + .16 * ss(ez - .13, ez - .16, z))
mel = P_['mel'] * (1 + .10 * fn(.03, 3, 3) + .06 * fn(.005, 2, 4)) + head * (.10 * blob(0, ez + .05, .06, .025) + .20 * AGE * g2(exr - .023, .006) * front * (du < 0) + .10 * g2(exr - .02, .007) * front)
mel = mel * (1 - .10 * ss(ez - .10, ez - .14, z) * head)
# lids thin and a little violet, lips dark red and dry
hem = hem + 1.05 * ss(.25, .8, mL) * (.55 if ID == 'b' else 1) + .9 * lidrim + .5 * ss(.3, .8, mI); mel = mel + .16 * ss(.25, .8, mL) + (.22 * mL if ID == 'b' else 0)
# hands: knuckles, finger tips, palm
hc = {}
for s in 'lr':
    w, m1, i1, p1 = (J[f'{k}_{s}'][0] for k in ('hand', 'middle_01', 'index_01', 'pinky_01')); a = nrm(m1 - w); side = i1 - p1; bk = nrm(np.cross(a, side)); bk = bk if bk[2] > 0 else -bk; hc[s] = (a, bk, w, side)
palm = np.zeros(len(V), 'f4'); knuck = np.zeros(len(V), 'f4')
for s in 'lr':
    m = (hand > .5) & ((x > 0) == (s == 'r')); palm[m] = ss(-.15, -.65, (N[m] @ hc[s][1]))
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        for j, w in ((1, .0085), (2, .0065), (3, .005)):
            if f == 'thumb' and j == 1: continue
            knuck[m] = np.maximum(knuck[m], np.exp(-(np.linalg.norm(V[m] - J[f'{f}_0{j}_{s}'][0] - hc[s][1] * .006, axis=1) / w) ** 2))
hem += hand * (.45 * palm + .42 * knuck * (1 - palm) + .12); mel = mel + hand * (.10 + .22 * knuck * (1 - palm) * (1 if ID != 'b' else 1.6) - palm * P_['mel'] * .55) - .25 * mNail * P_['mel'] - .0
rough = .50 + .05 * fn(.012, 2, 9) - head * (P_['oil'] + .02) * (1.2 * blob(0, ez + .045, .035, .03) + 1.5 * np.exp(-(np.linalg.norm(V - nose, axis=1) / .02) ** 2) + .5 * blob(.038, ez - .028, .02, .012)) * 1.6 - .07 * ss(.3, .8, mL) - .28 * lidrim + .06 * scalp + .05 * stub + hand * .06 - .20 * ss(.3, .8, mNail)
pore = head * (.45 + .9 * blob(.022, mz + .042, .016, .02) + 1.1 * np.exp(-(np.linalg.norm(V - nose, axis=1) / .017) ** 2) + .4 * blob(0, ez + .045, .04, .02)) * (1 - ss(.2, .6, mL)) * (1 - .7 * mE) * (1 - .8 * g2(exr - .016, .006)) + hand * .12
ridge = np.zeros(len(V), 'f4')
Hv = .10 * fn(.0045, 2, 11) * (1 + .6 * AGE)                                          # soft unevenness, millimetres

# ---- creases: polylines, one search for all
Lp, Ld, Lw = [], [], []
fr = np.flatnonzero((N[:, 1] > .05) & (hand < .5) & (mI < .5)); ftree = cKDTree(V[fr][:, [0, 2]]); vtree = cKDTree(V)
def surf(q):                                                                    # nearest surface point, averaged over a few vertices
    d, i = vtree.query(q, k=4); w = 1 / (d + 2e-4); w /= w.sum(1, keepdims=True); return (V[i] * w[:, :, None]).sum(1)
def crease(pts, depth, width, ends=.25, wob=.0006, project=True):
    """pts (n, 3) metres; depth and half width in millimetres; negative depth raises"""
    pts = np.asarray(pts, 'f8'); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; n = max(6, int(d[-1] / .00022)); t = np.linspace(0, 1, n); q = np.stack([np.interp(t * d[-1], d, pts[:, k]) for k in range(3)], 1)
    q = gaussian_filter(q, (max(1, n / len(pts) / 2.2), 0), mode='nearest'); ph = rng.random(3) * 50; q += wob * np.stack([vnoise(np.c_[t * d[-1] / .004 + ph[k], np.full(n, k), np.zeros(n)], 3) - .5 for k in range(3)], 1) * 2
    if project: q = surf(q)
    f = np.minimum(ss(0, ends, t), ss(0, ends, 1 - t)) * (.65 + .7 * vnoise(np.c_[t * d[-1] / .003 + ph[0], np.zeros(n), np.zeros(n)], 9)); Lp.append(q); Ld.append(depth * f); Lw.append(np.full(n, width) * (.6 + .4 * f))
def fx(xs, zs):                                                                # points on the front of the face
    xs, zs = np.asarray(xs, 'f8'), np.asarray(zs, 'f8'); d, i = ftree.query(np.c_[xs, zs], k=3); i = fr[i]; j = V[i][:, :, 1].argmax(1); return np.c_[xs, V[i][np.arange(len(xs)), j, 1], zs]
for k, zz in enumerate((.036, .044, .052)):                                         # forehead
    if AGE > .4 or k == 1:
        a = np.linspace(-1, 1, 15); xx = a * (.040 - .004 * k); crease(fx(xx, ez + zz - .0045 * np.cos(a * np.pi) * .5 + .0015 * np.sin(a * 5 + k) - .003 * a * a), .20 * AGE + .04, .75, .3)
for s in (-1, 1):
    crease(fx(s * np.array([.0055, .0062, .0070, .0068]), ez + np.array([.008, .014, .020, .027])), .28 * AGE + .05, .75)      # between the brows
    c = eye[0 if s < 0 else 1]
    for k in range(int(4 + 5 * AGE)):                                              # crow's feet
        a0 = rng.uniform(-.55, .55); r0, r1 = .0195 + rng.uniform(0, .002), .027 + rng.uniform(0, .009) * (.5 + AGE); r = np.linspace(r0, r1, 6); an = a0 * (1 + .5 * np.linspace(0, 1, 6)); q = np.c_[c[0] + s * r * np.cos(an), np.full(6, c[1] + .003) - (r - .017) * .75, c[2] - .002 + r * np.sin(an) * .8]; crease(q, (.10 + .13 * AGE) * rng.uniform(.6, 1.1), .45)
    for k in range(3 + int(3 * AGE)):                                                # below the eye
        r = .0155 + .0022 * k + rng.uniform(0, .001); an = np.linspace(-2.7 + rng.uniform(0, .5), -.45 - rng.uniform(0, .4), 9); q = fx(c[0] + s * r * 1.08 * np.cos(an) * 1.0, c[2] - .002 + r * np.sin(an) * (.66 + .05 * k)); crease(q, (.07 + .11 * AGE) * (1.35 if k == 2 else .8), .5)
    an = np.linspace(2.55, .30, 12); q = fx(c[0] + s * .0162 * np.cos(an), c[2] + .0005 + .0098 * np.sin(an)); crease(q, .34, .55, .15, .0002)       # fold of the upper lid
    q = fx(s * np.array([.0165, .022, .0268, .0300, .0315]), [nose[2] + .003, nose[2] - .004, mz + .012, mz + .001, mz - .009]); crease(q, .22 + .42 * AGE, 1.7, .35, .0005); crease(q, .07 + .10 * AGE, .4, .3)
    crease(fx(s * np.array([.0262, .0275, .0280]), [mz - .0005, mz - .005, mz - .010]), .10 + .20 * AGE, .8)
lx = np.linspace(-1, 1, 90) * float(D['mx']) * .92; lx = lx + rng.normal(0, .0003, len(lx))
for a in lx:                                                                     # fine upright lines of the lips
    z0 = np.interp(a, lipx, lipz); h_ = 1 - (a / (float(D['mx']) * 1.02)) ** 2
    crease(fx(np.full(5, a) * np.linspace(1, 1.03, 5), z0 + np.linspace(.0007, .0058 * h_ + .001, 5)), rng.uniform(.05, .13), .26, .4, .0002); crease(fx(np.full(5, a) * np.linspace(1, 1.03, 5), z0 - np.linspace(.0007, .0075 * h_ + .001, 5)), rng.uniform(.06, .16), .28, .4, .0002)
for k, dz in enumerate((-.128, -.143, -.156)):                                       # rings of the neck
    an = np.linspace(-1.15, 1.15, 25); q = np.c_[.062 * np.sin(an), ey - .075 + .065 * np.cos(an), ez + dz - .006 * np.cos(an) + .0015 * np.sin(an * 4 + k)]; crease(q, .16 + .16 * AGE, .6, .3, .0012)
for s in 'lr':                                                                    # hands
    a, bk, w, side = hc[s]
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        for j in (1, 2, 3):
            if f == 'thumb' and j == 1: continue
            b0 = J[f'{f}_0{j}_{s}']; d = nrm(b0[1] - b0[0]); d0 = d if j == 1 else nrm(d + nrm(J[f'{f}_0{j - 1}_{s}'][1] - J[f'{f}_0{j - 1}_{s}'][0])); bb = nrm(bk - d0 * (bk @ d0)); sd = np.cross(d0, bb)
            if f == 'thumb': bb, sd = nrm(bb + .9 * sd * np.sign(sd @ side)), sd; sd = np.cross(d0, bb)
            rad = {1: .011, 2: .0095, 3: .008}[j]
            for o in np.linspace(-1, 1, {1: 5, 2: 8, 3: 6}[j]) * {1: .0045, 2: .0042, 3: .003}[j]:
                th = np.linspace(-.85, .85, 9) * rng.uniform(.6, 1.1); q = b0[0] + d0 * (o + .0010 * np.sin(np.linspace(0, 3.1, 9))[:, None] * np.sign(o)) + rad * (np.cos(th)[:, None] * bb + np.sin(th)[:, None] * sd); crease(q, rng.uniform(.10, .22) * (1.2 if j == 2 else .8), .42, .35, .0006)
            if j > 1:
                for o in (-.0006, .0010): th = np.linspace(-1.1, 1.1, 9); q = b0[0] + d0 * o - rad * (np.cos(th)[:, None] * bb + np.sin(th)[:, None] * sd); crease(q, .30, .5, .3, .0005)
    n0 = [J[f'{f}_01_{s}'][0] for f in ('index', 'middle', 'ring', 'pinky')]
    pv = lambda u, t: n0[0] * (1 - u) + n0[3] * u + (w - (n0[0] * (1 - u) + n0[3] * u)) * t - bk * .02
    for pts in (((.0, .12), (.35, .22), (.75, .16), (1.05, .10)), ((-.05, .20), (.3, .38), (.7, .52), (1., .55)), ((-.05, .22), (.12, .5), (.22, .75), (.35, .95))): crease(np.array([pv(*q) for q in pts]), .38, .7, .3, .001)
Lp, Ld, Lw = np.vstack(Lp), np.concatenate(Ld), np.concatenate(Lw); ltree = cKDTree(Lp); say('crease points', len(Lp))
nearv = ltree.query(V)[0] < .0055; sel = np.flatnonzero(nearv[VT].any(1)); dl, il = ltree.query(P[sel], k=3, distance_upper_bound=.0045, workers=3); miss = ~np.isfinite(dl); il[miss] = 0; dl = np.where(miss, 1, dl) * 1000
Hf = np.zeros(len(I), 'f4'); cr = np.zeros(len(I), 'f4'); prof = Ld[il] * (np.exp(-(dl / Lw[il]) ** 2) - .28 * np.exp(-((dl - 2.1 * Lw[il]) / (.9 * Lw[il])) ** 2)); Hf[sel] = -prof[np.arange(len(sel)), np.abs(prof).argmax(1)]; cr[sel] = np.clip(-Hf[sel], 0, 1); say('creases')
# veins on the back of the hand
Vp = []
for s in 'lr':
    a, bk, w, side = hc[s]; n0 = [J[f'{f}_01_{s}'][0] for f in ('index', 'middle', 'ring', 'pinky')]
    for u0, u1 in ((.18, .45), (.5, .42), (.82, .6), (.5, .7)):
        t = np.linspace(.12, 1.25, 26); u = u0 + (u1 - u0) * t + .06 * np.sin(t * 7 + u0 * 9); kn = n0[0] * (1 - u[:, None]) + n0[3] * u[:, None]; q = kn + (w - kn) * t[:, None] + bk * .015; q = surf(q); n = 400; tt = np.linspace(0, 25, n); Vp.append(np.stack([np.interp(tt, np.arange(26), q[:, k]) for k in range(3)], 1))
Vp = np.vstack(Vp); dv = cKDTree(Vp).query(V)[0]; vein = np.exp(-(dv / .0016) ** 2) * hand * (1 - palm); Hv = Hv + .42 * vein

# ---- dots and strokes painted into the picture
img = lambda: np.zeros((R, R), 'f4')
inv = lambda b, a: np.where(b > 0, b, 0)
pores, moles, freck = img(), img(), img(); mmt = mmpx_t
n = int(150000); t, b = scatter(n, pore); big = at(t, b, pore); stamp(pores, uvat(t, b), np.clip((.085 + .075 * np.clip(big, 0, 1.6)) * rng.uniform(.7, 1.3, n) / mmt[t], .6, 6), np.clip(.35 + .55 * big, 0, 1.15) * rng.uniform(.5, 1, n), 1.2); say('pores')
t, b = scatter(P_['freckle'], head * (.2 + front) * (1 - mL) + hand * .4 * (1 - palm)); stamp(freck, uvat(t, b), np.clip(rng.uniform(.35, .9, len(t)) / mmt[t], .8, 14), rng.uniform(.25, .8, len(t)), 1.5)
t, b = scatter(P_['mole'], head * (1 - mL) * (exr > .025) * (1 - scalp) + .3 * hand * (1 - palm)); stamp(moles, uvat(t, b), np.clip(rng.uniform(.5, 1.1, len(t)) / mmt[t], 1, 14), rng.uniform(.6, 1, len(t)), 2.)
def strokes(im, t, b, d3, length, w0, amp, bend=0.0, steps=14):
    """tapered hairs. d3 unit direction, length metres, w0 half width in mm"""
    xy = uvat(t, b); d = touv(t, d3 * length[:, None]); L_ = np.linalg.norm(d, axis=1); d = d * np.minimum(1, 90 * K / np.maximum(L_, 1e-6))[:, None]; nn = np.stack([-d[:, 1], d[:, 0]], 1) * (rng.normal(0, .16, len(t)) + bend)[:, None]
    for k in range(steps): s = (k + .5) / steps; r = np.maximum(w0 / mmt[t] * (1 - .55 * s), .42); stamp(im, xy + d * s + nn * s * s, r, amp * (1 - .35 * s) * np.minimum(1, w0 / mmt[t] * (1 - .55 * s) / .42), 1.0)
tang = lambda d, n: nrm(d - n * (d * n).sum(1, keepdims=True))
hair_, stubb = img(), img()
n = 52000; t, b = scatter(n, scalp * (1 if P_['scalp'] == 1 else .8)); p, nn = at(t, b, V), at(t, b, N); whorl = np.array([.012, ey - .135, D['top'] - .012]); d = p - whorl; d = nrm(d) + np.array([0, .35, -.25]) * ss(ey - .09, ey - .03, p[:, 1])[:, None] + np.array([0, 0, -.8]) * ss(.03, -.02, p[:, 2] - ez)[:, None]; d = tang(d + rng.normal(0, .20, (n, 3)), nn)
ln = np.interp(p[:, 2] - ez, [-.07, 0, .05, .1], [.0012, .0022, .0042, .0058]) * rng.uniform(.6, 1.2, n); strokes(hair_, t, b, d, ln, .062, rng.uniform(.5, 1, n)); say('scalp')
n = int(17000 * (1 if ID != 'c' else 1.5)); t, b = scatter(n, stub ** .8); p, nn = at(t, b, V), at(t, b, N); d = tang(np.array([0, .1, -1.]) + np.c_[np.sign(p[:, 0]) * .3, np.zeros((n, 2))] + rng.normal(0, .35, (n, 3)), nn); strokes(stubb, t, b, d, rng.uniform(.0005, .0013, n) * (1 if ID != 'c' else 2.4), .055, rng.uniform(.45, 1, n) * np.clip(.35 + at(t, b, stub), 0, 1), steps=5 if ID != 'c' else 9)
h0 = HAIR[HAIR[:, 14] == 0]; ct = cKDTree(V[T].mean(1)); browim = img(); rp = np.repeat(h0, 3, 0); rp[:, :3] += rng.normal(0, .0009, (len(rp), 3)); _, t = ct.query(rp[:, :3]); b = np.full((len(t), 3), 1 / 3, 'f4'); xy0 = touv(t, (rp[:, :3] - V[T[t]].mean(1)).astype('f4')); px_, pxs = px, None
def brow():
    global px; keepx = px; d = tang(rp[:, 6:9], N[T[t]].mean(1)); xy = uvat(t, b) + xy0; dd = touv(t, (d * (rp[:, 12:13] * .9)).astype('f4')); nn = np.stack([-dd[:, 1], dd[:, 0]], 1) * rng.normal(0, .12, (len(t), 1))
    for k in range(16): s = (k + .5) / 16; r = np.maximum(.075 / mmt[t] * (1 - .6 * s), .45); stamp(browim, xy + dd * s + nn * s * s, r, (.85 - .35 * s) * np.ones(len(t)), 1.)
brow(); say('stubble and brows')
bsoft = gaussian_filter(browim, 9 * K); hsoft, ssoft = gaussian_filter(hair_, 7 * K), gaussian_filter(stubb, 6 * K)
g = lambda im: im[I // R, I % R]

# ---- fine grain: the polygon pattern of skin, two sizes, in texture space
def cells(size_mm, seed):
    """0 in the furrow, 1 on the plateau"""
    c = size_mm / .165 * K; gx, gy = (I % R + .5) / c, (I // R + .5) / c; i, j = np.floor(gx).astype('i4'), np.floor(gy).astype('i4'); m = int(R / c) + 4; jit = np.random.default_rng(seed).random((m, m, 2)).astype('f4') * .9; F1 = np.full(len(I), 9, 'f4'); F2 = F1.copy()
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            q = jit[(j + oy) % m, (i + ox) % m]; d = (i + ox + q[:, 0] - gx) ** 2 + (j + oy + q[:, 1] - gy) ** 2; lt = d < F1; F2 = np.where(lt, F1, np.minimum(F2, d)); F1 = np.where(lt, d, F1)
    return ss(0, .32, np.sqrt(F2) - np.sqrt(F1)).astype('f4')
grain = .6 * cells(.95, 1) + .4 * cells(1.7, 2); say('grain')
fine = fbm(P, .0011, 2, 40) - .5; mid = fbm(P, .0032, 2, 41) - .5; cap = 1 - np.abs(vnoise(P / .0030, 50) * 2 - 1); cap2 = 1 - np.abs(vnoise(P / .0021 + 9, 51) * 2 - 1); capil = ss(.93, 1, cap) * .8 + ss(.95, 1, cap2) * .5; say('noise')

lips, ears, beard, sc, frontT = up(ss(.25, .75, mL)), up(mE), up(stub), up(scalp), up(front); po, mo, fk, ha, st, br = g(pores), g(moles), g(freck), g(hair_), g(stubb), g(browim); bs, hs, sts = g(bsoft), g(hsoft), g(ssoft); nail = up(ss(.3, .7, mNail)); handT = up(hand); palmT = up(palm); capm = up(head * (.25 + 1.2 * blob(.036, mz + .042, .02, .018) + 1.3 * np.exp(-(np.linalg.norm(V - nose, axis=1) / .018) ** 2)))
# height in millimetres
HT = up(Hv) + Hf + .050 * (grain - .5) * (1 - lips * .7) * (1 + .5 * handT) + .055 * fine + .07 * mid * (1 - nail) - .115 * po * (1 - lips) + .10 * mo + .05 * st + .055 * ha * sc + .05 * br + .20 * nail
im_ = np.full((R, R), np.nan, 'f4'); im_[I // R, I % R] = HT; mask = np.isfinite(im_); idx = distance_transform_edt(~mask, return_distances=False, return_indices=True)
fill = lambda a: a[idx[0], idx[1]]
im_ = fill(im_); gu = (np.roll(im_, -1, 1) - np.roll(im_, 1, 1))[I // R, I % R] / 2 / MM; gv = (np.roll(im_, -1, 0) - np.roll(im_, 1, 0))[I // R, I % R] / 2 / MM
gain = 1.45; nx, ny = -gu * gain, gv * gain; l = np.sqrt(nx * nx + ny * ny); k = np.minimum(1, 1.1 / np.maximum(l, 1e-6)); nx *= k; ny *= k; nz = 1 / np.sqrt(1 + nx * nx + ny * ny); NM = np.stack([nx * nz, ny * nz, nz], 1) * .5 + .5; say('normal')

# ---- colour
HEM = up(hem) + .10 * mid * 2 + .30 * capil * capm + .20 * cr + .16 * po * (1 - lips) + .10 * (grain - .6) * -1 - .16 * up(vein) + .25 * lips * fine
MEL = up(mel) + .34 * fk * (1 if ID != 'b' else 1.4) + 1.5 * mo + .07 * cr + .12 * po + .06 * fine * 2 + .06 * up(vein) + .05 * (.6 - grain)
C = np.array([.80, .66, .56]) * np.exp(-MEL[:, None] * np.array([.62, .95, 1.30]) - np.maximum(HEM, 0)[:, None] * np.array([.10, .56, .52])); say('skin')
C *= 1 - nail[:, None] * np.array([-.10, -.16, -.16])
# shaved beard: the roots shine through blue-grey, then the stubs themselves
hc_ = np.array(P_['hair']); f = np.clip(P_['stubble'] * beard * .55 + sts * .5, 0, .62)[:, None]; C = C * (1 - f) + f * (C * np.array([.46, .53, .62]) * .55 + hc_ * .6)
a = np.clip(st * 1.05 * P_['stubble'] ** .3, 0, .92)[:, None]; C = C * (1 - a) + a * hc_ * (.8 + 1.2 * (fine[:, None] + .5))
f = np.clip(sc * .42 + hs * .75, 0, .86)[:, None] * P_['scalp']; C = C * (1 - f) + f * (C * .16 + hc_ * .75); a = np.clip(ha * sc ** .3, 0, .95)[:, None]; C = C * (1 - a) + a * hc_ * (1.0 + 2.0 * (fine[:, None] + .5))
f = np.clip(bs * .9, 0, .6)[:, None]; C = C * (1 - f) + f * (C * .22 + hc_ * .7); a = np.clip(br, 0, .92)[:, None]; C = C * (1 - a) + a * hc_ * (1 + .8 * (fine[:, None] + .5))
if ID == 'c': grey = (vnoise(P / .0008, 70) > .72) * np.clip(st + ha, 0, 1) * .55; C = C * (1 - grey[:, None]) + grey[:, None] * np.array([.30, .29, .28])
ao = D['ao']; ax_, ay_ = (I % R + .5) / R * ao.shape[1] - .5, (I // R + .5) / R * ao.shape[0] - .5; i0, j0 = np.clip(ax_.astype(int), 0, ao.shape[1] - 2), np.clip(ay_.astype(int), 0, ao.shape[0] - 2); fa, fb = (ax_ - i0).astype('f4'), (ay_ - j0).astype('f4'); AO = (ao[j0, i0] * (1 - fa) + ao[j0, i0 + 1] * fa) * (1 - fb) + (ao[j0 + 1, i0] * (1 - fa) + ao[j0 + 1, i0 + 1] * fa) * fb; AO = np.clip(AO, 0, 1)
occ = np.clip(AO, .02, 1)[:, None]; C = C * occ ** np.array([.18, .42, .46])                     # light in skin folds turns red instead of black
C *= np.exp(-cr * .55)[:, None] * (1 - .10 * po * (1 - lips))[:, None]
RO = np.clip(up(rough) + .10 * po + .05 * (.6 - grain) + .07 * fine * 2 + .10 * np.clip(ha * sc + st * .5 + br, 0, 1) - .04 * mid * 2 + .10 * lips * np.abs(fine) * 2, .16, .95)
OC = np.clip(AO * (1 - .35 * cr) * (1 - .25 * po), 0, 1)

# ---- hair colours in the lowest rows, dilation, files
def write(a, name, q, srgb=False):
    im = np.zeros((R, R, 3), 'f4'); im[I // R, I % R] = a; im = fill(im); s = int(round(R * .016)) - int(6 * K)
    if name == 'color':
        for k, (u0, u1) in enumerate(((0, .3), (.3, .5), (.5, 1))):
            w = np.arange(int(u0 * R), int(u1 * R)); shade = rng.uniform(.55, 1.7, len(w) // max(1, int(6 * K)) + 1).repeat(max(1, int(6 * K)))[:len(w)]; c = np.array(P_['hair']) * (.55 if k == 1 else 1.05); col = shade[:, None] * c
            if k == 2 and ID == 'c': gr = rng.random(len(shade)).round(2) > .80; col[gr] = [.20, .19, .185]
            im[-s:, w] = col[None]
    elif name == 'normal': im[-s:] = [.5, .5, 1]
    else: im[-s:] = [1, .62, 0]
    if srgb: im = np.clip(im, 0, 1); im = np.where(im < .0031308, im * 12.92, 1.055 * im ** (1 / 2.4) - .055)
    I8 = Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8))
    for tier, n in (('4k', 4096), ('2k', 2048)):
        if n > R: continue
        o = I8
        if n < R:
            if name == 'normal': v = np.asarray(I8, 'f4').reshape(n, R // n, n, R // n, 3).mean((1, 3)) / 127.5 - 1; v /= np.linalg.norm(v, axis=2, keepdims=True); o = Image.fromarray(((v * .5 + .5) * 255 + .5).astype(np.uint8))
            else: o = I8.resize((n, n), Image.LANCZOS)
        if name == 'orm' and n == 4096: o = I8.resize((2048, 2048), Image.BOX)
        os.makedirs(f'{OUT}/{tier}/skin_{ID}', exist_ok=True); o.save(f'{OUT}/{tier}/skin_{ID}/{name}.webp', quality=q, method=4)
write(C, 'color', 90, True); write(NM, 'normal', 92); write(np.stack([OC, RO, np.zeros_like(RO)], 1), 'orm', 86); say('done')
