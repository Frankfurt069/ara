"""Step "paint": colour, normal, occlusion/roughness/metal of the glove set, from the pattern in fields.py. paint.py glove|sleeve [size]"""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
import pickle, time
from texel import *
C = lambda r, g, b: np.array([r, g, b], 'f4')
OLIVE, KNIT, HIDE, SUEDE, RUBBER_, HEM_, WEB, TEAL = C(.345, .325, .262), C(.20, .195, .175), C(.30, .235, .175), C(.185, .165, .145), C(.098, .10, .102), C(.165, .16, .145), C(.215, .21, .185), C(.085, .215, .22)
class Coat:
    """Result of one texel list."""
    def __init__(s, n): s.h = np.zeros(n, 'f4'); s.c = np.zeros((n, 3), 'f4'); s.r = np.full(n, .85, 'f4'); s.m = np.zeros(n, 'f4')
    def put(s, k, col, rough=None, metal=None):
        k = np.asarray(k, 'f4'); s.c += (np.broadcast_to(col, s.c.shape) - s.c) * k[:, None]
        if rough is not None: s.r += (rough - s.r) * k
        if metal is not None: s.m += (metal - s.m) * k
def seams(p, fl):
    P, N, T, side = p['P0'], p['N0'], p['T'], p['side']; q = fl.regions(P, N, side); S = Seams(P, T); all_ = lambda m: m[T].all(1); some = lambda m: m[T].any(1); back, on = q['back'], q['on']; mid = P[T].mean(1); cl = mid[:, 1] > CUFF + 8; F1 = (q['F'][T] == q['F'][T[:, :1]]).all(1)
    S.seam(side, cl & (mid[:, 1] > -8), rows=(-1.9,), step=2.6, depth=1.15)                                                    # leather meets fabric
    S.seam(q['cap'], F1 & all_(on & (side > -.05)), rows=(1.7, 3.5), step=2.3, depth=.9)                                        # finger tips
    hand = all_(back & ~on); S.seam(-q['bk'], hand, rows=(2.7,), step=2.6, depth=0, tone=1)
    palm = all_(~back & ~on) ; S.seam(-q['pl'], palm, rows=(1.7,), step=2.6, depth=0); S.seam(-q['he'], palm, rows=(2.2,), step=2.6, depth=0)
    fin = F1 & all_(back & (q['t'] > fl.web[q['F']] - 6) & (np.cos(q['th']) > .1)); S.seam(q['t'] - fl.web[q['F']] - 1.4, fin & (q['F'][T[:, 0]] > 0), rows=(-1.7,), step=2.4, depth=.9, tone=1)
    k = F1 & all_(back & on & (np.cos(q['th']) > .2)) & (q['F'][T[:, 0]] > 0); S.seam(np.abs(q['t'] - q['L'][:, 0]) - 4.6, k, rows=(), depth=.7)
    k = F1 & all_(back & on & (q['cap'] < 0)) & (q['F'][T[:, 0]] > 0); S.seam(np.abs(q['th']) - 1.16, k & (np.cos(q['th'][T]).min(1) > .05), rows=(), depth=.8)
    return S.done()
def glove(p, fl, S, P, N, side, seed, open_):
    n = len(P); o = Coat(n); q = fl.regions(P, N, side); t, th, F, on, back = q['t'], q['th'], q['F'], q['on'], q['back']; thumb = F == 0; o.h = fl.macro(P, N, side, 0, True).astype('f4'); y = P[:, 1]
    dirt = fbm(P, 26, 4, seed + 31); fine = fbm(P, 1.1, 2, seed + 40); mott = fbm(P, 5, 3, seed + 41); g, sh, sm, tone = S.at(P, N)
    # stable cloth directions: along the finger on fingers, straight on the hand
    u = np.where(on & back, q['s'], P[:, 0]); v = np.where(on & back, t, P[:, 1]); hw, idw = weave(u, v, .74, 'twill'); o.h += .085 * hw + .02 * fine; o.c[:] = OLIVE * (.80 + .20 * hw + .16 * (idw - .5) + .22 * (mott - .5))[:, None]; o.r[:] = .93 - .05 * hw
    # knit mesh on the finger sides and over the joints
    flex = back & on & (~thumb) & (np.abs(t - q['L'][:, 0]) < 4.6); sidem = back & on & ~thumb & (np.abs(th) > 1.16); km = (sidem | flex | (y < -8)) & (S_lea := ~((q['cap'] > 0) & on)); a, b = q['s'] / 1.15, t / 1.0; a, b = np.where(y < -8, P[:, 0] / 1.15, a), np.where(y < -8, P[:, 1] / 1.0, b); r = np.floor(b) % 2 * .5; fx, fy = (a + r) % 1 - .5, b % 1 - .5; hole = ss(.17, .33, np.hypot(fx, fy * .95)); k = km.astype('f4'); o.h += k * (-.085 * hw - .13 * (1 - hole)); o.put(k, KNIT * (.45 + .55 * hole + .2 * (mott - .5))[:, None], .93)
    # leather palm and finger tips
    lea = ((side <= 0) & (y > -8)) | ((q['cap'] > 0) & on); sc = SCAN['hide']; hh = triplanar(sc['h'], P, N, 210)[:, 0]; cc = triplanar(sc['c'], P, N, 210); lum = cc.mean(1) / sc['m']; pore = triplanar(sc['h2'], P, N, 95)[:, 0]; k = lea.astype('f4'); o.h += k * (-.085 * hw + 1.0 * (hh - .5) + .32 * (pore - .5)); rub = ss(.45, .9, fbm(P, 13, 3, seed + 50) + .25 * (hh - .5)); o.put(k, HIDE * (.35 + .65 * lum)[:, None] * (1 + .30 * rub)[:, None], .70 - .14 * rub + .25 * (.5 - hh))
    # second layer: suede with raised grip dots
    pt = np.minimum(q['pl'], q['he']); pa = lea & ~on & ~back; k = pa * ss(.15, -.1, pt); a, b = P[:, 0] / 3.1, P[:, 1] / 2.7; r = np.floor(b) % 2 * .5; dd = np.hypot(((a + r) % 1 - .5) * 3.1, (b % 1 - .5) * 2.7); dot_ = ss(.82, .58, dd) * ss(-3.6, -4.4, pt); worn = ss(.35, .75, mott + .4 * (dirt - .5)); o.h += k * (.26 * dot_ * (1 - .55 * worn) + .05 * (fine - .5) - .55 * (hh - .5)); o.put(k, SUEDE * (.82 + .3 * fine + .25 * (mott - .5))[:, None], .93); o.put(k * dot_ * (1 - .4 * worn), RUBBER_ * 1.15, .62)
    # finger tip grip bars on the inside
    tip = on & (~back) & (t > q['L'][:, 2] - 15) & (t < q['L'][:, 2] - 2.5) & (np.cos(th) < -.55); bar = ss(.95, .5, np.abs((t - q['L'][:, 2]) % 2.6 - 1.3) * 1.6); k = tip * bar * ss(.55, .75, -np.cos(th)); o.h += .22 * k; o.put(k * .85, RUBBER_ * 1.2, .6)
    # rubber segments
    pd = fl.pads(q); k = ss(.2, -.2, pd); o.h += k * (-.085 * hw + .035 * (fine - .5)); o.put(k, RUBBER_ * (.95 + .25 * fine)[:, None], .66)
    # hem
    k = ss(CUFF + 7.2, CUFF + 6.6, y); an = np.arctan2(P[:, 2] + 6, P[:, 0]) * 30; hw2, id2 = weave(an, y, .95, 'plain'); o.h += k * .1 * hw2; o.put(k, HEM_ * (.75 + .35 * hw2)[:, None], .92)
    # seams and thread
    o.h += g * (1 - ss(.3, -.3, pd)) + sh; col = np.where((tone == 1)[:, None], OLIVE * .72, C(.50, .455, .345)); o.put(sm, col * (.85 + .3 * fine)[:, None], .82)
    o.dirt = dirt; o.worn = np.where(lea, 1.0, .55); o.on = on; o.grime = lea * ss(q['L'][:, 2] - 26, q['L'][:, 2] - 4, t) * on; return o
def guard(p, st, extra, seed, P):
    n = len(st); o = Coat(n); e, ins, cell = extra['edge'], extra['ins'], extra['cell']; fine = fbm(P, .9, 2, seed + 60); o.c[:] = RUBBER_ * (.95 + .2 * fine)[:, None]; o.r[:] = .60 + .12 * (fine - .5); o.h += .05 * (fine - .5)
    h, i = weave(st[:, 0] * .7071 + st[:, 1] * .7071, st[:, 1] * .7071 - st[:, 0] * .7071, 1.9, 'twill'); k = ss(.35, .65, ins); o.h += k * .10 * h - .45 * np.exp(-((ins - .5) / .16) ** 2); o.put(k, C(.052, .054, .058) * (.7 + .5 * h + .5 * (i - .5))[:, None], .30 + .10 * (1 - h)); o.dirt = fbm(P, 20, 4, seed + 31); o.worn = np.full(n, 1.2); o.grime = np.zeros(n); return o
def strap(p, st, extra, seed, P):
    n = len(st); o = Coat(n); L, v = st[:, 0], st[:, 1]; e = p['Lmax'][0] - L; fine = fbm(P, 1.0, 2, seed + 70); h, i = weave(L, v * 1.0, 1.25, 'twill'); o.h += .16 * h; o.c[:] = WEB * (.62 + .45 * h + .25 * (i - .5) + .15 * (fine - .5))[:, None]; o.r[:] = .84 - .06 * h
    k = ss(11.4, 12.1, np.abs(v)); o.h += k * (.18 * np.sin(L * 2 * np.pi / 1.3) * 0 + .16); o.put(k * .6, WEB * .8)
    # stitched box with a cross, rubber pull tab with the sign
    def bar(d, a): f = (a % 2.6) / 2.6 - .5; return np.sqrt(np.clip(1 - (d / .42) ** 2 - np.abs(f / .40) ** 2.6, 0, 1))
    x, y = e - 27, v; W_, H_ = 8.0, 9.4; inb = (np.abs(x) < W_ + 1) & (np.abs(y) < H_ + 1); s = np.zeros(n); lx, ly = 2 * W_, 2 * H_; D = np.hypot(lx, ly)
    for d, a, m in ((x - W_, y, np.abs(y) < H_), (x + W_, y, np.abs(y) < H_), (y - H_, x, np.abs(x) < W_), (y + H_, x, np.abs(x) < W_), ((x * ly - y * lx) / D, (x * lx + y * ly) / D, inb & (np.abs(x) < W_)), ((x * ly + y * lx) / D, (x * lx - y * ly) / D, inb & (np.abs(x) < W_))): s = np.maximum(s, np.where(m, bar(d, a + 50), 0))
    o.h += .34 * s; o.put(ss(0, .25, s), C(.46, .43, .33) * (.85 + .3 * fine)[:, None], .8)
    k = ss(14.2, 13.8, e); rib = ss(.55, .15, np.abs((e % 2.9) - 1.45)) * ss(9.8, 9.0, np.abs(v)) * (e < 10); o.h += k * (-.16 * h + .55 + .55 * rib + .04 * (fine - .5)); o.put(k, TEAL * (.9 + .2 * fine + .25 * rib)[:, None], .58); o.dirt = fbm(P, 20, 4, seed + 31); o.worn = np.full(n, .8); o.grime = np.zeros(n); return o
SCAN = {}
def finish(o, on, res, box, px, P, N, side_ao, seed):
    """Wear on what stands out, dirt in what lies deep, occlusion."""
    s = px; lo = blurred(o.h, on, res, box, .7 * s); cav = np.clip((lo - o.h) / .32, 0, 1); top = np.clip((o.h - lo) / .30, 0, 1); lo2 = blurred(o.h, on, res, box, 2.6 * s); cav2 = np.clip((lo2 - o.h) / .9, 0, 1); top2 = np.clip((o.h - lo2) / .8, 0, 1); d = o.dirt; n = fbm(P, .8, 2, seed + 90)
    w = ss(.30, .85, top * .55 + top2 * .65 + .45 * (d - .5) + .30 * (n - .5)) * o.worn; o.c = o.c * (1 + .45 * w)[:, None] + .030 * w[:, None]; o.r -= .10 * w
    o.c *= (1 - .50 * cav - .34 * cav2)[:, None]; dust = ss(.48, .78, d + .22 * cav + .25 * cav2 + .14 * (n - .5)); o.put(dust * .34 * (.6 + .8 * n), C(.50, .455, .375), .95); g = ss(.5, .75, fbm(P, 9, 3, seed + 91)) * .35 + o.grime * .55; o.put(g * (.7 + .6 * n) * .6, C(.10, .088, .075), None); o.ao = np.clip(side_ao * (1 - .55 * cav - .35 * cav2), 0, 1); return o
def save(name, img, out):
    from PIL import Image
    from scipy.ndimage import distance_transform_edt
    res = img['on'].shape[0]; os.makedirs(out, exist_ok=True); i = distance_transform_edt(~img['on'], return_distances=False, return_indices=True); r = np.random.default_rng(1).random((res, res, 1), 'f4') - .5
    for k, q in (('color', 88), ('normal', 92), ('orm', 85)):
        a = img[k][i[0], i[1]]; 
        for e, d in ((4096, '4k'), (2048, '2k'), (1024, '1k')):
            if e > res: continue
            b = a; 
            while b.shape[0] > e or (k == 'orm' and e == 4096 and b.shape[0] > 2048): b = (b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]) / 4
            if k == 'normal': m = b * 2 - 1; m /= np.linalg.norm(m, axis=2, keepdims=True) + 1e-6; b = m * .5 + .5
            os.makedirs(f'{out}/{d}', exist_ok=True); f = f'{out}/{d}/{k}.webp'; Image.fromarray((np.clip(b, 0, 1) * 255 + .5 + r[:b.shape[0], :b.shape[1]] * .7).clip(0, 255).astype('u1')).save(f, quality=q, method=4); print(f, os.path.getsize(f) // 1024, 'KB')
def forked(f, jobs, n=4):
    if len(jobs) < 2: return [f(j) for j in jobs]
    import multiprocessing as mp
    global _job; _job = f
    with mp.get_context('fork').Pool(n) as pool: return pool.map(_run, jobs, 1)
def _run(j): return _job(j)
def join(name, res):
    img = {}; d = None
    for i in (0, 1):
        f, q = np.load(f'{WORK}/{name}-{i}.npz'), pickle.load(open(f'{WORK}/{name}-{i}.pkl', 'rb'))
        if not i: img = {k: f[k] for k in ('color', 'normal', 'orm', 'on')}; d = q; continue
        for k in ('color', 'normal', 'orm'): img[k][f['on']] = f[k][f['on']]
        img['on'] |= f['on']
        d = dict(q, atlas=[b if b['side'] == i else a for a, b in zip(d['atlas'], q['atlas'])])  # side 1 was painted last and has the newest pieces
    img = {k: v if k == 'on' else v.astype('f4') for k, v in img.items()}; save(name, img, OUT + f'/tex/{name}'); pickle.dump(d, open(f'{WORK}/{name}-done.pkl', 'wb'))
def main(name, res, only=None):
    t0 = time.time(); d = pickle.load(open(f'{WORK}/{name}-uv.pkl', 'rb')); pcs = d['pieces']; fl = Fields(Rig(Source())); img = dict(color=np.zeros((res, res, 3), 'f4'), normal=np.zeros((res, res, 3), 'f4'), orm=np.zeros((res, res, 3), 'f4'), on=np.zeros((res, res), bool)); img['normal'][:] = [.5, .5, 1]; px = d['px'] * res / 4096
    h2 = scan('brown_leather', 'height'); hd = scan('fabric_leather_02', 'height'); r01 = lambda a: np.clip((a - np.percentile(a, 1)) / (np.percentile(a, 99) - np.percentile(a, 1)), 0, 1); c = scan('fabric_leather_02'); SCAN['hide'] = dict(h=r01(hd), c=c, m=c.mean(), h2=r01(h2)); S = None
    for p in pcs: p['N'] = vnormals(p['P'], p['T']) if 'N' not in p else p['N']
    allP, allN = np.vstack([p['P'] for p in pcs if p.get('occ', 1)]), np.vstack([p['N'] for p in pcs if p.get('occ', 1)])
    for e in d['atlas']:
        p = pcs[e['piece']]
        if p.get('glass') or (only is not None and e['side'] != only): continue
        src, T, uv = e['src'], e['T'], e['uv']; seed = 100 * (e['side'] + 1); A = lambda x: x[src]; on, t, B = raster(uv[T] * res, res)
        if not len(on): continue
        mix = lambda a: np.einsum('ij,ijk->ik', B, a[T[t]].astype('f4')); y, x = on // res, on % res; box = (y.min(), x.min(), np.ptp(y) + 1, np.ptp(x) + 1); P, N = A(p['P']), A(p['N']); tan = tangents(P, N, uv, T); e['tan'] = tan
        if 'ao' not in p: k = np.unique(allP, axis=0, return_index=True)[1]; p['ao'] = np.concatenate([openness(P_, N_) if 0 else occl(allP, allN, P_, N_) for P_, N_ in zip(np.array_split(p['P'], 8), np.array_split(p['N'], 8))])
        base, bn = (A(p['B']), A(p['M'])) if 'B' in p else (P, N); Ns = norm(mix(bn)); kind = p['name']; ao = mix(A(p['ao'])[:, None])[:, 0]; Pm = mix(P)
        if kind == 'glove':
            S = S or seams(p, fl); P0, N0 = mix(A(p['P0'])), norm(mix(A(p['N0']))); parts = forked(lambda k, sd=mix(A(p['side'])[:, None])[:, 0]: glove(p, fl, S, P0[k], N0[k], sd[k], seed, None), np.array_split(np.arange(len(on)), len(on) // 500000 + 1)); o = Coat(0); cat = lambda k: np.concatenate([getattr(q, k) for q in parts]); o.h, o.c, o.r, o.m, o.dirt, o.worn, o.grime = map(cat, ('h', 'c', 'r', 'm', 'dirt', 'worn', 'grime')); Q = P0
        else: o = PAINT[kind](p, mix(A(p['st'])) if 'st' in p else None, {k: mix(A(p[k])[:, None])[:, 0] for k in ('edge', 'ins', 'cell', 'mat', 'le') if k in p}, seed, Pm); Q = Pm
        a, b, c = uv[T[:, 0]], uv[T[:, 1]], uv[T[:, 2]]; e1, e2 = base[T[:, 1]] - base[T[:, 0]], base[T[:, 2]] - base[T[:, 0]]; d1, d2 = (b - a) * res, (c - a) * res; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det)[:, None]; pu, pv = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det, (e2 * d1[:, :1] - e1 * d2[:, :1]) / det; nf = norm(np.cross(e1, e2)); nf = np.where(dot(nf, bn[T[:, 0]])[:, None] < 0, -nf, nf)
        G = np.concatenate([slope(o.h, on, t, pu, pv, nf, res, box)]); L = np.linalg.norm(G, axis=1, keepdims=True); G *= np.minimum(1, 2.2 / np.maximum(L, 1e-6)); target = norm(Ns - G); ln = norm(mix(N)); lt = mix(tan[:, :3]); lt = norm(lt - ln * dot(lt, ln)[:, None]); lb = np.cross(ln, lt) * tan[T[t, 0], 3:4]; q = np.stack([dot(target, lt), dot(target, lb), np.maximum(dot(target, ln), .08)], 1); q = norm(q)
        o = finish(o, on, res, box, px, Q, None, ao, seed); img['color'][y, x] = o.c; img['normal'][y, x] = q * .5 + .5; img['orm'][y, x] = np.stack([o.ao, np.clip(o.r, .05, 1), o.m], 1); img['on'][y, x] = True; print(kind, e['side'], len(on), f'{time.time() - t0:.0f} s', flush=True)
    if only is not None: np.savez(f'{WORK}/{name}-{only}.npz', on=img['on'], **{k: img[k].astype('f2') for k in ('color', 'normal', 'orm')}); pickle.dump(d, open(f'{WORK}/{name}-{only}.pkl', 'wb')); return print(f'side {only} {time.time() - t0:.0f} s')
    save(name, img, OUT + f'/tex/{name}' if res == 4096 else f'{WORK}/quick/tex/{name}'); pickle.dump(d, open(f'{WORK}/{name}-done.pkl', 'wb')); print(f'done {time.time() - t0:.0f} s')
def occl(AP, AN, P, N, step=1.8, R=15):
    global _oc
    try: t, Q, M = _oc
    except NameError: k = np.unique(np.round(AP / step).astype(int), axis=0, return_index=True)[1]; Q, M = AP[k], AN[k]; t = cKDTree(Q); _oc = (t, Q, M)
    d, i = t.query(P + N * .4, k=140, distance_upper_bound=R); bad = ~np.isfinite(d); i = np.where(bad, 0, i); v = Q[i] - P[:, None]; L = np.linalg.norm(v, axis=2) + .6; up = (v * N[:, None]).sum(2) / L; face = np.clip(-(M[i] * v).sum(2) / L, 0, 1); w = np.where(bad, 0, np.clip(up - .12, 0, 1) * (.25 + .75 * face) * step * step / (L * L)); return np.exp(-w.sum(1) * .8)
OUT = '/home/user/ara/public/models/arms'
PAINT = dict(guard=guard, strap=strap)
if __name__ == '__main__': 
    import more; PAINT.update(more.make(sys.modules['__main__']))
    a = sys.argv[1:]; join(a[0], int(a[1])) if a[2:] == ['join'] else main(a[0], int(a[1]) if len(a) > 1 else 4096, int(a[2]) if len(a) > 2 else None)
