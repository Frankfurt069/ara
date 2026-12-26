"""Textiles for the weapon kit's painter, plus everything that is painted in flat pouch space: seams, stitches, zips, wrinkles from the simulated cloth.
Gear.add() keeps the flat coordinates of every vertex. flatten() turns the baked texels back into that space, so weave, ribs, lettering and dirt follow the cloth
round the body; tangent-space normals do not change under that rotation."""
import sys, os, math, json
import numpy as np
sys.path.insert(0, os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../weapons'))
from kit import *
from kit import paint, tex, model, uv
from kit.paint import ss, C, handling, tools
import soft

class Gear(Model):
    """The kit's model with flat space, high-detail partners, sewing and a skinning rule per piece."""
    def __init__(s, id, **k): super().__init__(id, kind='test', **k); s.flat, s.high, s.sews, s.skins = {}, {}, [], []
    def lay(s, o, mat, at, skin, high=None, **k):
        """o lies in flat space; at(P) maps flat points to the body. skin: rule name for skin.py. high: dense version of the same thing."""
        F = soft.co(o).copy(); P = at(F); soft.setco(o, P); p = s.add('gear', o, mat, **k); s.flat[p.i] = (F, P); s.skins.append(skin)
        if high is not None: Fh = soft.co(high).copy(); soft.setco(high, at(Fh)); high.data.shade_smooth(); s.high[p.i] = (soft.co(high).astype('f4'), soft.normals(high).astype('f4')); bpy.data.objects.remove(high)
        return p
    def sew(s, piece, path, kind='stitch', closed=False, width=None, color=None):
        """path: flat (u, v, w) points close to the surface. kind: stitch, double, seam (piped or folded edge), zip, tack (dense bar tack), fold."""
        s.sews.append(dict(piece=piece.i, path=[list(map(float, p)) for p in path] + ([list(map(float, path[0]))] if closed else []), kind=kind, width=width, color=color)); return s
    def mesh(s, build):
        super().mesh(build); z = {f'F{i}': f.astype('f4') for i, (f, _) in s.flat.items()} | {f'P{i}': p.astype('f4') for i, (_, p) in s.flat.items()} | {f'H{i}': h[0] for i, h in s.high.items()} | {f'N{i}': h[1] for i, h in s.high.items()}
        np.savez(f'{s.work}/flat.npz', **z); json.dump(dict(sews=s.sews, skins=s.skins), open(f'{s.work}/sew.json', 'w'))

def flatten(m):
    """bake.npz -> flat space, once after every bake. Normals of simulated cloth come from the dense mesh."""
    from scipy.spatial import cKDTree
    d, j = m.load(); z = np.load(f'{m.work}/bake.npz'); D = {k: z[k] for k in z.files}; fl = np.load(f'{m.work}/flat.npz'); piece, P = d['piece'], d['P']; pid = D['pid']; order = np.argsort(pid, kind='stable'); cnt = np.bincount(pid, minlength=len(j['pieces'])); st = np.cumsum(cnt) - cnt
    F3 = P.copy()
    for i in range(len(j['pieces'])):
        k = np.flatnonzero(piece == i)
        if len(k): _, q = cKDTree(fl[f'P{i}']).query(P[k].reshape(-1, 3)); F3[k] = fl[f'F{i}'][q].reshape(-1, 3, 3)
    d['F'] = F3; np.savez(f'{m.work}/uvflat.npz', F=F3); npos = D['pos'].copy()
    for i in range(len(j['pieces'])):
        if not cnt[i]: continue
        ix = order[st[i]:st[i] + cnt[i]]; p, n = D['pos'][ix], D['nor'][ix]; k = np.flatnonzero(piece == i); A, B = P[k], F3[k]
        c = A.mean(1); tr = cKDTree(c); dist, near = tr.query(p, k=min(4, len(c))); near = near.reshape(len(p), -1); dist = dist.reshape(len(p), -1); w = 1 / (dist + .5) ** 2; w /= w.sum(1, keepdims=True)
        fr = lambda T: (lambda a, nn: np.stack([a, np.cross(nn, a), nn], 2))(paint_unit(T[:, 1] - T[:, 0]), paint_unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])))
        a, b = fr(A), fr(B); R = np.einsum('nij,nkj->nik', b, a)                                         # body -> flat per triangle
        q = np.zeros_like(p)
        # flat position: carried along with the closest triangles, blended
        for x in range(near.shape[1]): t = near[:, x]; q += (np.einsum('nij,nj->ni', R[t], p - A[t].mean(1)) + B[t].mean(1)) * w[:, x:x + 1]
        Rm = np.einsum('nk,nkij->nij', w, R[near]); r0 = paint_unit(Rm[:, 0]); r1 = Rm[:, 1] - r0 * (r0 * Rm[:, 1]).sum(1, keepdims=True); r1 = paint_unit(r1); Rm = np.stack([r0, r1, np.cross(r0, r1)], 1); nn = D['nn'][ix]
        if f'H{i}' in fl.files:
            t2 = cKDTree(fl[f'H{i}']); dd, q2 = t2.query(p, k=4); w2 = 1 / (dd + .3) ** 2; h = paint_unit((fl[f'N{i}'][q2] * w2[..., None]).sum(1)); ok = ((h * n).sum(1) > .35)[:, None]; nn = np.where(ok, h, nn)
        rot = lambda v: np.einsum('nij,nj->ni', Rm, v).astype('f4'); D['pos'][ix] = q; D['nor'][ix], D['nn'][ix], D['tan'][ix] = rot(n), rot(nn), rot(D['tan'][ix])
    np.savez(f'{m.work}/bake.npz', **D); print('texels are in flat space')
def paint_unit(a): return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

# ---------------------------------------------------------------- textiles
def _crumple(n):
    """Fine permanent creases of worn nylon: ridged noise."""
    a = tex.fbm(n, 2.3, 41, 3); b = tex.fbm(n, 2.0, 42, 6); r = 1 - np.abs(a - .5) * 2; q = 1 - np.abs(b - .5) * 2; return tex.grad(tex.G((r ** 5 * .7 + q ** 6 * .45).astype('f4'), 1.2) * 0.55, 260)
def _pile(n): d1, _, v = tex.worley(n, 90, 47, .95); return tex.grad((np.sqrt(np.clip(1 - (d1 / .62) ** 2, 0, 1)) * (.5 + .5 * v)).astype('f4') * .28, 110)
def _slub(n):
    r = np.random.default_rng(44); a = tex.gaussian_filter(r.standard_normal((n, n)), (.7, 9), mode='wrap'); b = tex.gaussian_filter(r.standard_normal((n, n)), (9, .7), mode='wrap'); return tex.rank(a / a.std() + b / b.std())[..., None]
tex.MAKE.update({'crumple': (260, lambda: _crumple(1024)), 'pile': (110, lambda: _pile(1024)), 'slub': (170, lambda: _slub(1024))})
CACHE_KEYS = ('crumple', 'pile', 'slub')

def cloth(t, D, col, rough, crease=1.0, sheen=.0):
    """Coated nylon: uneven dye, lint, sun-bleached shoulders, grey edges, dust in the folds. The weave itself is added by the game's tiled detail map."""
    h = t.tri('crumple', slope=1.0 * crease); sl = t.tri('slub', seed=5); t.col[:] = col * (.80 + .20 * t.soft + .14 * t.blotch + .22 * (sl - .5) + .16 * h)[:, None]; t.rough[:] = rough; t.metal[:] = 0
    e = np.clip(t.edge * t.wear, 0, 1.5); lum = col.mean(); pale = (col * .75 + lum * .25) * 1.55 + .012
    t.mix(np.clip(ss(.10, .85, e * (.45 + .8 * t.soft) + .10 * (t.fine - .5)) * .60, 0, .7), pale, rough + .03, 0)
    rub = ss(.55, .95, t.blotch * .55 + t.soft * .35 + t.scuff * .35) * np.clip(t.wear, 0, 1.3); t.mix(rub * .30, pale * .92, rough + .02, 0)
    grime = ss(.45, .95, (1 - t.cav) * .75 + .55 * (1 - t.soft)); t.col *= (1 - .34 * grime)[:, None] * C(1, .985, .95); t.rough += .05 * (t.fine - .5) + t.extra - sheen; oil = ss(.72, .92, t.soft * .6 + t.blotch * .45); t.col *= (1 - .20 * oil)[:, None]; t.rough -= .05 * oil; t.bare = np.zeros(len(t.p), 'f4')
def webbing(t, D, col, rough):
    """Woven tape. Ribs lie across the tape; the tape runs along u unless brush='y'."""
    al = np.where(D['brush'][t.pid] == 'y', 1, 0); s = np.where(al == 1, t.p[:, 1], t.p[:, 0]); c = np.where(al == 1, t.p[:, 0], t.p[:, 1]); pit = 2.1; a = s / pit + .5 * np.abs(((c / 6.0) % 1) - .5) * 2; h = np.abs(np.sin(math.pi * a)); g = math.pi / pit * np.cos(math.pi * a) * np.sign(np.sin(math.pi * a)) * .20
    t.G[np.arange(len(s)), al] += np.clip(g, -.55, .55) * (np.abs(t.n[:, 2]) > .4); t.tri('crumple', slope=.35); t.col[:] = col * (.62 + .34 * h + .16 * t.soft + .10 * t.fine)[:, None]; t.rough[:] = rough
    e = np.clip(t.edge * t.wear, 0, 1.5); pale = (col * .8 + col.mean() * .2) * 1.6 + .012; t.mix(ss(.15, .9, e * (.4 + .8 * t.blotch)) * .5, pale, rough + .04, 0); t.mix(ss(.6, 1, t.blotch * .6 + t.scuff * .6) * .25 * np.clip(t.wear, 0, 1.5), pale, rough, 0); t.col *= (1 - .3 * ss(.4, .95, (1 - t.cav)))[:, None]; t.rough += t.extra; t.bare = np.zeros(len(s), 'f4')
def loop(t, D, col, rough):
    h = t.tri('pile', slope=1.0); t.tri('crumple', slope=.4); t.col[:] = col * (.55 + .55 * h / .28 * .8 + .2 * t.soft)[:, None]; t.rough[:] = rough; lint = ss(.82, .95, t.fine * .6 + t.blotch * .45); t.mix(lint * .35, C(.20, .18, .15), .95, 0); t.col *= (1 - .25 * (1 - t.cav))[:, None]; t.bare = np.zeros(len(t.p), 'f4')
def spacer(t, D, col, rough):
    x = t.p[:, 0] / 4.2; y = t.p[:, 1] / 3.64; r = np.round(y); u = x - .5 * (r % 2); du, dv = (u - np.round(u)) * 4.2, (y - r) * 3.64; q = np.hypot(du, dv) + 1e-4; m = ss(1.55, .9, q); g = ss(1.7, 1.2, q) * ss(.6, 1.2, q) * .8; t.G[:, 0] += du / q * g; t.G[:, 1] += dv / q * g; t.tri('crumple', slope=.6)
    t.col[:] = col * (.85 + .3 * t.soft)[:, None] * (1 - .72 * m)[:, None]; t.ao *= 1 - .5 * m; t.rough[:] = rough; t.bare = np.zeros(len(t.p), 'f4')
def smock(t, D, col, rough):                                                                   # printed or dyed soft cotton: scarf, roll mat cover, bandage
    cloth(t, D, col, rough, 1.4)
paint.MAT.update({'cordura': (cloth, C(.10, .10, .062), .86), 'webbing': (webbing, C(.085, .085, .052), .80), 'loop': (loop, C(.06, .06, .042), .95), 'spacer': (spacer, C(.035, .035, .03), .9), 'cotton': (smock, C(.2, .16, .1), .92)})

# ---------------------------------------------------------------- sewing
def sewing(D, m, R):
    from scipy.spatial import cKDTree
    js = json.load(open(f'{m.work}/sew.json'))['sews']; pos, nor = D['pos'], D['nor']; r = np.random.default_rng(7); by = {}
    for q in js: by.setdefault(q['piece'], []).append(q)
    for i, qs in by.items():
        if i not in D['span']: continue
        idx = D['order'][slice(*D['span'][i])]; tr = None
        for q in qs:
            A = np.array(q['path']); e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]; L = e[-1]
            if L < 2: continue
            s = np.arange(0, L, .4); Q = np.stack([np.interp(s, e, A[:, k]) for k in range(3)], 1); tr = tr if tr is not None else cKDTree(pos[idx])
            _, n0 = tr.query(Q); Q = pos[idx][n0]; N = nor[idx][n0]                                         # onto the real surface
            Q = np.stack([tex.gaussian_filter1d_(Q[:, k]) for k in range(3)], 1); T = paint_unit(np.gradient(Q, axis=0)); B = paint_unit(np.cross(N, T)); reach = {'zip': 8, 'seam': 7, 'double': 8, 'tack': 9, 'fold': 9}.get(q['kind'], 4.5)
            box = ((pos[idx] > Q.min(0) - reach) & (pos[idx] < Q.max(0) + reach)).all(1); near = np.flatnonzero(box)
            if not len(near): continue
            dd, k = cKDTree(Q).query(pos[idx][near], distance_upper_bound=reach); ok = np.isfinite(dd); near, k = near[ok], k[ok]; ok = (nor[idx][near] * N[k]).sum(1) > .15; near, k = near[ok], k[ok]; x = idx[near]; v = pos[x] - Q[k]; d = (v * B[k]).sum(1); a = s[k] + (v * T[k]).sum(1); G = np.zeros((len(x), 2)); col = np.asarray(q['color'] or (.13, .125, .09), 'f4')
            def put(m_, c, ro, me=0): R['col'][x] += (np.asarray(c, 'f4') - R['col'][x]) * m_[:, None]; R['rough'][x] += (ro - R['rough'][x]) * m_; R['metal'][x] += (me - R['metal'][x]) * m_
            def groove(c, wd, dep): t = (d - c) / wd; G[:, 0] += dep * 2 * t / wd * np.exp(-t * t); g = np.exp(-t * t); R['ao'][x] *= 1 - .45 * g; R['col'][x] *= (1 - .30 * g)[:, None]                 # a valley
            def pucker(c, wd, dep, pitch):                                                                 # little gathers next to the thread
                ph = 2 * math.pi * a / pitch + 1.7 * np.sin(a * .31); w = np.exp(-((d - c) / wd) ** 2); G[:, 1] += dep * w * np.cos(ph) * 2 * math.pi / pitch; G[:, 0] += dep * np.sin(ph) * w * -2 * (d - c) / wd ** 2
            def thread(c, pitch=3.6, rad=.55, tone=1.0):
                f = (a / pitch) % 1; l = ss(.02, .12, f) * ss(.80, .68, f); t = np.clip(1 - np.abs(d - c) / rad, 0, 1); m_ = np.sqrt(t) * l; G[:, 0] += -np.sign(d - c) * (t > 0) * l * .8; put(np.clip(m_ * 1.1, 0, 1) * .85, col * tone * (.8 + .4 * R['soft'][x])[:, None], .7); hole = np.exp(-((f - .9) / .07) ** 2) * (np.abs(d - c) < rad * 1.2); R['ao'][x] *= 1 - .5 * hole; R['col'][x] *= (1 - .5 * hole)[:, None]
            kd = q['kind']
            if kd == 'stitch': groove(0, 1.3, .28); pucker(0, 3.0, .10, 7.3); thread(0)
            elif kd == 'double': [(groove(c, 1.2, .25), thread(c)) for c in (-3, 3)]; pucker(0, 5.0, .16, 8.1)
            elif kd == 'seam': groove(0, .9, .55); pucker(0, 4.5, .22, 9.0); thread(3.2)
            elif kd == 'fold': groove(0, 2.2, .5)
            elif kd == 'tack':
                w = q['width'] or 3; z = np.abs(((a / 1.3) % 1) - .5) * 2; m_ = ss(w * .5 + .3, w * .5 - .2, np.abs(d)) * (.65 + .35 * z); G[:, 1] += np.where(np.abs(d) < w * .5, np.sign(((a / 1.3) % 1) - .5) * -.5, 0); put(m_ * .8, col, .7); groove(w * .5 + .5, .8, .2); groove(-w * .5 - .5, .8, .2)
            elif kd == 'zip':
                tp = ss(7.6, 7.2, np.abs(d)); put(tp * .8, (.022, .022, .019), .8); f = (a / 2.2) % 1; o = np.abs(((f + np.where(d > 0, .5, 0)) % 1) - .5) * 2; tooth = ss(2.6, 2.2, np.abs(d)) * ss(.30, .55, o); put(tooth, (.045, .043, .038), .38); put(ss(2.9, 2.6, np.abs(d)) * (1 - tooth), (.008, .008, .007), .8); G[:, 0] += np.where(np.abs(np.abs(d) - 2.5) < .5, -np.sign(d) * .9, 0); G[:, 1] += np.where((np.abs(d) < 2.4), np.cos(2 * math.pi * f) * .5, 0); groove(0, .7, .4); groove(5.6, .5, .12); groove(-5.6, .5, .12)
            R['G'][x] += (np.clip(G[:, :1], -1.3, 1.3) * B[k] + np.clip(G[:, 1:], -1.1, 1.1) * T[k])
def _g1(a):
    from scipy.ndimage import gaussian_filter1d
    return gaussian_filter1d(a, 3, mode='nearest') if len(a) > 8 else a
tex.gaussian_filter1d_ = _g1
_kitpatterns = paint.patterns
def install(m):
    """Sewing runs after the kit's own relief patterns."""
    def both(D, pcs, R): _kitpatterns(D, pcs, R); sewing(D, m, R)
    paint.patterns = both
