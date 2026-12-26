"""Paints the texture set: one layered material per piece, wear from the baked edges, hollows and shadows, marks and relief patterns, three finishes.
Colour is linear RGB, heights are millimetres, slopes are kept as 3D gradients (no seams between UV islands)."""
import json, math, os, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from .tex import tile
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
C = lambda *v: np.array(v, 'f4')
ALU, STEEL, BRASS, COPPER = C(.60, .60, .59), C(.46, .455, .445), C(.78, .56, .26), C(.80, .42, .27)
# name: (function, defaults). Values follow docs/ARSENAL.md section 4.
class Tex:
    """A run of texels of one piece group. s.G collects slopes, s.col, s.rough, s.metal, s.ao the result."""
    def __init__(s, D, i, pieces, finish):
        s.i, s.finish = i, finish; s.p, s.n = D['pos'][i], D['nor'][i]; s.pid = D['pid'][i]; s.ao, s.cav, s.edge, s.conc, s.bulk = (D[k][i].copy() for k in ('ao', 'cav', 'edge', 'conc', 'bulk')); s.G = np.zeros_like(s.p); k = len(i); s.col = np.zeros((k, 3), 'f4'); s.rough = np.zeros(k, 'f4'); s.metal = np.zeros(k, 'f4')
        s.wear, s.dirt, s.extra = (D[q][s.pid].astype('f4') for q in ('wear', 'dirt', 'roughx')); s.off = D['off'][s.pid]; w = np.abs(s.n) ** 6; s.w = w / w.sum(1, keepdims=True); s.pl = [np.flatnonzero(s.w[:, a] > 0.02) for a in range(3)]; s.tot = sum(np.bincount(q, s.w[q, a], k) for a, q in enumerate(s.pl)).astype('f4'); s.edge = np.clip(s.edge / 0.45, 0, 1) * (0.12 + 0.88 * ss(0.22, 0.78, s.ao))
    def _look(s, a, u, v, ch):
        n = a.shape[0]; u = u * n - 0.5; v = v * n - 0.5; iu, iv = np.floor(u).astype('i4'), np.floor(v).astype('i4'); fu, fv = (u - iu)[:, None].astype('f4'), (v - iv)[:, None].astype('f4'); iu &= n - 1; iv &= n - 1; ju, jv = (iu + 1) & (n - 1), (iv + 1) & (n - 1); a = a[..., ch] if ch is not None else a
        return (a[iv, iu] * (1 - fu) + a[iv, ju] * fu) * (1 - fv) + (a[jv, iu] * (1 - fu) + a[jv, ju] * fu) * fv
    def tri(s, name, scale=1.0, slope=0.0, seed=0, along=None, ch=None):
        """Three-way projection. slope > 0: channel 0 is a height, 1 and 2 its slopes; adds slope * gradient to s.G and returns the height. along: axis the picture's u follows ('x' 'y' 'z')."""
        a, mm = tile(name); mm = mm * scale; out = None; AX = {'x': 0, 'y': 1, 'z': 2}
        for ax, q in enumerate(s.pl):
            if not len(q): continue
            U, V = [(1, 2), (0, 2), (1, 0)][ax]
            if along is not None and AX[along] == V: U, V = V, U
            off = s.off[q]; r = s._look(a, (s.p[q, U] / mm + off[:, 0] + seed * 0.37) , (s.p[q, V] / mm + off[:, 1] + seed * 0.61), ch); w = (s.w[q, ax] / s.tot[q])[:, None].astype('f4')
            if out is None: out = np.zeros((len(s.p), r.shape[1]), 'f4')
            out[q] += r * w
            if slope: g = r[:, -2:] * w * (slope / scale) if name in ('wood', 'rust') else r[:, 1:3] * w * (slope / scale); s.G[q, U] += g[:, 0]; s.G[q, V] += g[:, 1]
        return out[:, 0] if out.shape[1] == 1 or (slope and out.shape[1] == 3) else out
    def turned(s, name, axis, slope, centre, scale=1.0, scale_u=1.0):
        """Tool marks round an axis: lines run in the turning direction."""
        a, mm = tile(name); k = 'xyz'.index(axis); A, B = [q for q in range(3) if q != k]; x, y, z = s.p[:, A] - centre[:, A], s.p[:, B] - centre[:, B], s.p[:, k]; r = np.hypot(x, y) + 1e-4; an = np.arctan2(y, x); face = np.abs(s.n[:, k]); L = np.where(face > 0.75, r, z)
        q = s._look(a, an / (2 * math.pi) * np.maximum(1, scale_u), L / (mm * scale) + s.off[:, 0], None); g = q[:, 2] * slope / scale; f = face > 0.75; s.G[:, k] += np.where(f, 0, g); s.G[:, A] += np.where(f, g * x / r, 0); s.G[:, B] += np.where(f, g * y / r, 0); return q[:, 0]
    def mix(s, m, col, rough, metal):
        k = m[:, None]; s.col += (col - s.col) * k; s.rough += (rough - s.rough) * m; s.metal += (metal - s.metal) * m
def common(t):
    t.soft, t.blotch, t.fine = t.tri('soft'), t.tri('blotch', seed=1), t.tri('fine', seed=2); sc = t.tri('scratch', seed=3); t.scr, t.scuff = sc[:, 0], sc[:, 1]; t.prints = t.tri('prints', seed=4)
def tools(t, D, slope):
    """Machining lines where a piece asks for them (brush=)."""
    b = D['brush'][t.pid]; out = np.zeros(len(b), 'f4')
    for name in np.unique(b):
        if not name: continue
        q = np.flatnonzero(b == name); z = sub(t, q)
        out[q] = z.turned('brush', name[1], slope, D['centre'][z.pid]) if name[0] == 'r' else z.tri('brush', slope=slope, along=name); t.G[q] = z.G
    return out
def sub(t, q):
    z = object.__new__(Tex); z.i = t.i[q]; z.p, z.n, z.pid, z.off, z.w, z.tot = t.p[q], t.n[q], t.pid[q], t.off[q], t.w[q], t.tot[q]; z.pl = [np.flatnonzero(z.w[:, a] > 0.02) for a in range(3)]; z.G = t.G[q].copy(); return z
def handling(t, rough=1.0):
    """What use leaves everywhere: finger marks (smoother), wiped oil, hairline scuffs (rougher), slightly uneven sheen."""
    t.rough += rough * (0.16 * (t.soft - 0.5) + 0.12 * (t.blotch - 0.5) - 0.13 * t.prints * ss(0.35, 0.8, t.soft) + 0.16 * t.scuff - 0.10 * (t.fine - 0.5) + 0.10 * t.scr); t.rough += t.extra
def dust(t, amount=1.0, col=C(.098, .088, .076)):
    m = ss(0.42, 1.15, (1 - t.cav) * 1.15 + (1 - t.ao) * 0.30 + 0.60 * (t.blotch - 0.5)) * 0.50 * amount * t.dirt + ss(0.72, 1.0, t.soft * 0.6 + t.fine * 0.5) * 0.10 * amount * t.dirt; t.mix(np.clip(m, 0, 0.85), col * (0.6 + 0.8 * t.fine[:, None]), 0.92, 0.0)
def rub(t, bare, rough, width=1.0, gloss=0.13, lift=1.9, chips=1.0, scr=1.0):
    """Wear in two steps: edges get polished first, then the bare metal shows, with torn borders. Deep scratches reach the metal too."""
    e = t.edge * t.wear; pol = ss(0.08, 0.60, e * (0.35 + 0.8 * t.soft) + 0.16 * (t.blotch - 0.5)); t.rough -= gloss * pol; t.col *= (1 + (lift - 1) * pol * 0.8)[:, None]
    k = e * width * (0.20 + 0.56 * t.soft) + 0.34 * (t.blotch - 0.5) + 0.26 * (t.fine - 0.5) * chips; m = ss(0.46, 0.58, k); s = ss(0.45, 0.9, t.scr * (0.5 + t.wear * 0.5) * (0.4 + 0.9 * t.blotch)) * scr; hair = ss(0.2, 0.9, t.scuff * t.wear) * 0.14 * scr; w = np.clip(np.maximum(m, np.maximum(s * 0.75, hair)), 0, 1); t.bare = w
    t.mix(w * 0.94, bare * (0.52 + 0.34 * t.fine + 0.14 * t.soft)[:, None], rough + 0.14 * t.blotch + 0.1 * t.scuff, 1.0); t.G *= (1 - 0.7 * m)[:, None]
# ---------------------------------------------------------------- materials: fn(t, D, col, rough)
def anodised(t, D, col, rough):
    h = t.tri('grain', slope=1.25); tools(t, D, 0.5); t.col[:] = col * (0.90 + 0.2 * t.blotch[:, None]); t.rough[:] = rough + 6 * h; t.metal[:] = 1; handling(t); rub(t, ALU, 0.30); t.col *= (1 + 14 * h)[:, None]
def phosphate(t, D, col, rough):
    h = t.tri('phosphate', slope=1.0); tools(t, D, 1.2); t.col[:] = col * (0.72 + 0.35 * t.fine + 14 * h)[:, None]; t.rough[:] = rough; t.metal[:] = 1; handling(t, 0.9); oil = ss(0.45, 0.8, t.soft + 0.3 * (t.blotch - 0.5)); t.rough -= 0.12 * oil; t.col *= (1 - 0.25 * oil)[:, None]; rub(t, STEEL, 0.26, 0.95, 0.2, 1.6)
def nitride(t, D, col, rough):
    t.tri('grain', slope=0.8); b = tools(t, D, 1.6); t.col[:] = col * (0.9 + 0.2 * t.soft + 9 * b)[:, None]; t.rough[:] = rough; t.metal[:] = 1; handling(t, 0.8); rub(t, STEEL, 0.24, 0.9, 0.12)
def blued(t, D, col, rough):
    t.tri('grain', slope=0.18); tools(t, D, 1.0); t.col[:] = col * (0.8 + 0.4 * t.soft[:, None]) * (1 + C(.10, 0, -.12) * (t.blotch[:, None] - 0.5) * 2); t.rough[:] = rough; t.metal[:] = 1; handling(t, 1.1); rub(t, STEEL, 0.22, 1.0, 0.06, 1.7)
def steel(t, D, col, rough):
    t.tri('grain', slope=0.8); b = tools(t, D, 1.7); t.col[:] = col * (0.84 + 0.2 * t.soft + 0.1 * t.fine + 10 * b)[:, None]; t.rough[:] = rough + 0.05; t.metal[:] = 1; handling(t, 0.9); st = ss(0.55, 0.95, t.blotch * 0.55 + (1 - t.cav) * 0.7 + 0.2 * t.soft); t.col *= (1 - 0.55 * st[:, None] * C(.8, .95, 1.1)); t.rough += 0.18 * st; pol = ss(0.15, 0.9, t.edge * t.wear); t.rough -= 0.08 * pol; t.col *= (1 + 0.2 * pol)[:, None]; t.bare = np.ones(len(t.p), 'f4')
def alu(t, D, col, rough): steel(t, D, col, rough)
def chrome(t, D, col, rough): t.tri('grain', slope=0.05); t.col[:] = col; t.rough[:] = rough + 0.05 * t.soft + 0.06 * t.scuff - 0.03 * t.prints; t.metal[:] = 1; t.bare = np.zeros(len(t.p), 'f4')
def yellow(t, D, col, rough):
    t.tri('grain', slope=0.15); tools(t, D, 0.9); tar = ss(0.3, 0.9, t.soft * 0.6 + t.blotch * 0.4 + (1 - t.cav) * 0.5); t.col[:] = col * (1 - 0.5 * tar[:, None] * C(.55, .9, 1.25)); t.rough[:] = rough + 0.12 * tar; t.metal[:] = 1; handling(t, 0.7); t.bare = np.zeros(len(t.p), 'f4')
def coat(t, D, col, rough):
    """Baked ceramic or powder paint in any colour over anodised metal."""
    t.tri('peel', slope=0.30); h = t.tri('grain', slope=1.15); t.col[:] = col * (0.84 + 0.18 * t.soft + 0.14 * t.fine + 8 * h)[:, None]; t.rough[:] = rough; handling(t, 0.8); e = t.edge * t.wear; k = e * (0.18 + 0.52 * t.soft) + 0.36 * (t.blotch - 0.5) + 0.26 * (t.fine - 0.5); scr = ss(0.45, 0.9, t.scr * (0.4 + 0.9 * t.blotch)); t.mix(np.clip(t.scuff * t.wear * 0.5, 0, 0.6), col * 0.62, rough + 0.05, 0); grime = ss(0.55, 0.95, t.soft * 0.7 + t.blotch * 0.35); t.col *= (1 - 0.22 * grime)[:, None]; t.rough -= 0.08 * grime
    t.mix(ss(0.15, 0.8, e) * 0.5, col * 1.35, rough - 0.12, 0); t.mix(np.maximum(ss(0.40, 0.50, k), scr * 0.7), C(.045, .046, .048), 0.42, 1); t.mix(np.maximum(ss(0.60, 0.70, k), scr * 0.5), ALU * (0.5 + 0.4 * t.fine[:, None]), 0.34, 1); t.mix(t.prints * 0.12, col * 0.45, rough - 0.15, 0); t.bare = ss(0.40, 0.50, k)
def polymer(t, D, col, rough):
    h = t.tri('polymer', slope=1.0); t.col[:] = col * (0.92 + 0.16 * t.blotch[:, None]); t.rough[:] = rough - 2.2 * h; handling(t, 0.9); pol = ss(0.12, 0.8, t.edge * t.wear * (0.45 + 0.8 * t.soft)); t.rough -= 0.20 * pol; t.G *= (1 - 0.75 * pol)[:, None]; t.col *= (1 + 0.55 * pol)[:, None]; s = np.clip(t.scuff * 0.9 + ss(0.4, 0.9, t.scr), 0, 1) * np.clip(t.wear, 0, 1.4); t.mix(s * 0.30, col * 1.6 + 0.035, rough + 0.12, 0); t.bare = np.zeros(len(t.p), 'f4')
def rubber(t, D, col, rough): t.tri('grain', slope=1.3); t.tri('cast', slope=0.12); t.col[:] = col * (0.85 + 0.3 * t.fine[:, None]); t.rough[:] = rough; handling(t, 0.4); t.mix(ss(0.2, 1.0, t.edge * t.wear) * 0.4, col * 2.2 + 0.01, rough - 0.08, 0); t.bare = np.zeros(len(t.p), 'f4')
def wood(t, D, col, rough):
    w = t.tri('wood', slope=1.0, along='y'); t.col[:] = w[:, :3] * col; t.rough[:] = rough + 0.35 * (w[:, 3] - 0.5); handling(t, 0.9); d = ss(0.35, 1.0, (1 - t.cav) + 0.4 * t.soft); t.col *= (1 - 0.6 * d)[:, None]; pol = ss(0.2, 0.9, t.edge * t.wear); t.col *= (1 + 0.45 * pol)[:, None]; t.rough -= 0.1 * pol; dent = ss(0.5, 0.9, t.scr); t.mix(dent * 0.55, w[:, :3] * 0.45, rough + 0.2, 0); t.bare = np.zeros(len(t.p), 'f4')
def paint_(t, D, col, rough): t.tri('peel', slope=0.8); t.col[:] = col; t.rough[:] = rough; handling(t, 0.6); k = t.edge * t.wear * (0.2 + 0.5 * t.soft) + 0.34 * (t.blotch - 0.5) + 0.2 * (t.fine - 0.5); m = ss(0.42, 0.5, k); t.mix(m, STEEL * 0.6, 0.4, 1); t.bare = m
MAT = {'anodised': (anodised, C(.036, .038, .042), .50), 'anodised_grey': (anodised, C(.125, .130, .138), .48), 'anodised_bronze': (anodised, C(.125, .088, .055), .48), 'phosphate': (phosphate, C(.062, .062, .060), .66), 'nitride': (nitride, C(.050, .051, .055), .40), 'blued': (blued, C(.030, .034, .043), .27), 'steel': (steel, STEEL, .27), 'steel_dark': (steel, STEEL * .42, .36), 'aluminium': (alu, ALU, .33), 'chrome': (chrome, C(.62, .62, .63), .08),
       'brass': (yellow, BRASS, .24), 'copper': (yellow, COPPER, .25), 'coat': (coat, C(.05, .052, .054), .62), 'polymer': (polymer, C(.026, .027, .028), .64), 'rubber': (rubber, C(.020, .020, .020), .86), 'wood': (wood, C(.58, .40, .28), .44), 'paint': (paint_, C(.5, .5, .47), .5)}
METALS_IRON = ('phosphate', 'nitride', 'blued', 'steel', 'steel_dark')
# ---------------------------------------------------------------- relief patterns and marks
def poly_sdf(P, A):
    """Signed distance (negative inside) from points P (n, 2) to the closed outline A."""
    d = np.full(len(P), 1e9, 'f4'); ins = np.zeros(len(P), bool)
    for a, b in zip(A, np.roll(A, -1, 0)):
        e = b - a; w = P - a; t = np.clip((w @ e) / max(e @ e, 1e-9), 0, 1); d = np.minimum(d, np.hypot(*(w - t[:, None] * e).T)); c = (a[1] <= P[:, 1]) != (b[1] <= P[:, 1]); ins ^= c & (P[:, 0] < a[0] + (P[:, 1] - a[1]) * e[0] / (e[1] if abs(e[1]) > 1e-9 else 1e-9))
    return np.where(ins, -d, d)
def _height(kind, u, v, pitch):
    tri = lambda x: 2 * np.abs(x - np.floor(x + 0.5))
    if kind in ('checker', 'knurl'): a, b = (u + v) / pitch * 0.7071, (u - v) / pitch * 0.7071; return np.minimum(1 - tri(a + 0.5), 1 - tri(b + 0.5)) * 1.15
    if kind == 'ribs': return ss(0.15, 0.5, 1 - tri(v / pitch))
    if kind == 'dots': r = np.round(v / (pitch * 0.866)); x = u / pitch - 0.5 * (r % 2); return np.sqrt(np.clip(1 - (((x - np.round(x)) ** 2 + ((v - r * pitch * 0.866) / pitch) ** 2) / 0.115), 0, 1))
    if kind == 'cubes':                                                             # ARA's own grip surface: tilted salt crystals
        r = np.floor(v / pitch); x = u / pitch + 0.5 * (r % 2); c = np.floor(x); f, g = x - c - 0.5, v / pitch - r - 0.5; q = np.sin(c * 12.9898 + r * 78.233) * 43758.5453; q -= np.floor(q); s = np.sin(c * 39.346 + r * 11.135) * 24634.63; s -= np.floor(s); return ss(0.0, 0.10, 0.44 - np.maximum(np.abs(f), np.abs(g))) * (0.62 + (q - 0.5) * f * 2.2 + (s - 0.5) * g * 2.2 + 0.15 * q)
    raise SystemExit(f'unknown pattern {kind}')
def patterns(D, pcs, R):
    for pc in pcs:
        if not pc['patterns'] or pc['i'] not in D['span']: continue
        a, b = D['span'][pc['i']]; idx = D['order'][a:b]; p, n = D['pos'][idx], D['nor'][idx]
        for q in pc['patterns']:
            k = 'xyz'.index(q['axis'][-1]); c = np.zeros(3); A, B = [w for w in range(3) if w != k]; c[[A, B]] = q['centre']
            if q['axis'][0] == 'r': x, y = p[:, A] - c[A], p[:, B] - c[B]; r = np.hypot(x, y) + 1e-6; U = np.zeros_like(p); U[:, A], U[:, B] = -y / r, x / r; V = np.zeros_like(p); V[:, k] = 1; uv = np.stack([np.arctan2(y, x) * np.median(r), p[:, k]], 1); ok = np.abs(n[:, k]) < 0.7
            else: U = np.zeros_like(p); U[:, A] = 1; V = np.zeros_like(p); V[:, B] = 1; uv = p[:, [A, B]]; ok = (np.abs(n[:, k]) > 0.25) & ((n[:, k] * q['side'] > 0) if q['side'] else True)
            if q['area']: d = poly_sdf(uv, np.array(q['area'], 'f4')); m = ss(0.25, -0.35, d) * ok
            else: d = None; m = ok.astype('f4')
            s = np.flatnonzero(m > 0.001); g = R['G'][idx[s]]
            if not len(s): continue
            if q['kind'] == 'stipple':
                t = object.__new__(Tex); t.p, t.n = p[s], n[s]; w = np.abs(t.n) ** 6; t.w = w / w.sum(1, keepdims=True); t.pl = [np.flatnonzero(t.w[:, x] > 0.02) for x in range(3)]; t.tot = sum(np.bincount(z, t.w[z, x], len(s)) for x, z in enumerate(t.pl)).astype('f4'); t.off = np.zeros((len(s), 2)); t.G = np.zeros_like(t.p); h = t.tri('stipple', scale=q['pitch'] / 1.6, slope=q['depth']); g = g * (1 - 0.6 * m[s, None]) + t.G * m[s, None]
            else:
                an = math.radians(q['angle']); cu, su = math.cos(an), math.sin(an); u, v = uv[s, 0] * cu + uv[s, 1] * su, -uv[s, 0] * su + uv[s, 1] * cu; e = 0.05; h = _height(q['kind'], u, v, q['pitch']); hu = (_height(q['kind'], u + e, v, q['pitch']) - _height(q['kind'], u - e, v, q['pitch'])) / (2 * e) * q['depth']; hv = (_height(q['kind'], u, v + e, q['pitch']) - _height(q['kind'], u, v - e, q['pitch'])) / (2 * e) * q['depth']; lim = 1.6; hu, hv = np.clip(hu, -lim, lim), np.clip(hv, -lim, lim)
                g = g * (1 - 0.5 * m[s, None]) + ((hu * cu - hv * su)[:, None] * U[s] + (hu * su + hv * cu)[:, None] * V[s]) * m[s, None]
            R['G'][idx[s]] = g; low = (1 - np.clip(h, 0, 1)) * m[s]; R['ao'][idx[s]] *= 1 - 0.55 * low; R['rough'][idx[s]] += 0.10 * low - 0.10 * (1 - low) * m[s]; R['col'][idx[s]] *= (1 - 0.3 * low)[:, None]
            if q['border'] and d is not None:                                       # moulded groove round the field
                bd = q['border']; e = 0.08; near = np.flatnonzero((np.abs(d - bd * 0.5) < bd * 1.2) & ok); A2 = np.array(q['area'], 'f4'); f = lambda z: -ss(bd * 0.62, bd * 0.15, np.abs(poly_sdf(z, A2) - bd * 0.5)) * bd * 0.45; z = uv[near]; gu = (f(z + [e, 0]) - f(z - [e, 0])) / (2 * e); gv = (f(z + [0, e]) - f(z - [0, e])) / (2 * e); R['G'][idx[near]] += np.clip(gu, -2, 2)[:, None] * U[near] + np.clip(gv, -2, 2)[:, None] * V[near]; R['ao'][idx[near]] *= 1 + 0.9 * f(z) / (bd * 0.45) * 0.7
def marks(D, j, arts, R):
    from scipy.spatial import cKDTree
    pcs = j['pieces']; pos, nor = D['pos'], D['nor']; wh = arts['wh']; fnum = {f: k for k, f in enumerate(j['files'])}; pf = np.array([fnum[p['file']] for p in pcs])
    for q in j['marks']:
        img = arts[f'a{q["art"]}']; w, h = wh[q['art']]; n = np.array(q['n'], 'f8'); n /= np.linalg.norm(n); up = np.array(q['up'], 'f8'); up -= n * (up @ n); up /= np.linalg.norm(up); rt = np.cross(up, n); at = np.array(q['at'], 'f8') + (rt * w / 2 if q['anchor'] == 'left' else 0)
        sel = [D['order'][slice(*D['span'][i])] for i in (q['on'] or [p['i'] for p in pcs if p['file'] == q['file']]) if i in D['span']]
        if not sel: continue
        idx = np.concatenate(sel); d = pos[idx] - at; rad = q['wrap']; big = math.hypot(w, h) / 2 + q['reach'] + (rad or 0) * 0.2; k = (np.abs(d) < big).all(1); idx, d = idx[k], d[k]; dn = d @ n; du = d @ rt
        if rad: an = np.arctan2(du, dn + rad); u = an * rad; dn = np.hypot(du, dn + rad) - rad; RT = np.cos(an)[:, None] * rt - np.sin(an)[:, None] * n; NN = np.sin(an)[:, None] * rt + np.cos(an)[:, None] * n
        else: u = du; RT = np.broadcast_to(rt, d.shape); NN = np.broadcast_to(n, d.shape)
        v = d @ up; k = (np.abs(u) < w / 2) & (np.abs(v) < h / 2) & (np.abs(dn) < q['reach']) & ((nor[idx] * NN).sum(1) > 0.4); idx, u, v, RT = idx[k], u[k], v[k], RT[k]
        if not len(idx): print(f'WARNING mark at {q["at"]}: no surface found there'); continue
        H, W = img.shape; f = np.dstack([img, *(np.gradient(img)[::-1])]); x, y = (u / w + 0.5) * W - 0.5, (0.5 - v / h) * H - 0.5; x0, y0 = np.clip(x.astype(int), 0, W - 2), np.clip(y.astype(int), 0, H - 2); fx, fy = np.clip(x - x0, 0, 1)[:, None], np.clip(y - y0, 0, 1)[:, None]; s = (f[y0, x0] * (1 - fx) + f[y0, x0 + 1] * fx) * (1 - fy) + (f[y0 + 1, x0] * (1 - fx) + f[y0 + 1, x0 + 1] * fx) * fy
        a, gu, gv = s[:, 0].astype('f4') * (0.12 if R['finish'] == 'sand' and q['kind'] == 'laser' else 1), s[:, 1] * W / w, -s[:, 2] * H / h; kind = q['kind']; soft, scr, blo = R['soft'][idx], R['scr'][idx], R['blotch'][idx]; g3 = np.clip(gu, -12, 12)[:, None] * RT + np.clip(gv, -12, 12)[:, None] * up
        def mix(m, col, ro, me):
            R['col'][idx] += (np.asarray(col, 'f4') - R['col'][idx]) * m[:, None]; R['rough'][idx] += (ro - R['rough'][idx]) * m; R['metal'][idx] += (me - R['metal'][idx]) * m
        if kind in ('engrave', 'emboss'):
            sg = -1 if kind == 'engrave' else 1; R['G'][idx] += np.clip(g3 * q['depth'], -1.4, 1.4) * sg
            if kind == 'engrave': R['ao'][idx] *= 1 - 0.45 * a
            if q['color']: keep = ss(0.18, 0.42, soft * 0.4 + blo * 0.6 + 0.12); mix(a ** 1.5 * (0.25 + 0.75 * keep) * 0.95, q['color'], q['rough'] or 0.6, 0)
            elif kind == 'engrave': mix(a * 0.5, R['col'][idx] * 0.62 + 0.004, 0.42, R['metal'][idx])
            else: R['rough'][idx] -= 0.08 * a
        elif kind == 'laser': mix(a * (0.72 + 0.2 * blo) * (1 - 0.6 * ss(.5, .9, scr)), q['color'] or (.36, .36, .35), q['rough'] or 0.62, 0.55)
        elif kind == 'print': keep = 1 - ss(0.35, 0.8, scr) * 0.8 * q['wear'] - ss(0.72, 0.9, blo) * 0.8 * q['wear']; mix(a * np.clip(keep, 0, 1) * 0.96, q['color'] or (.6, .6, .57), q['rough'] or 0.6, 0); R['G'][idx] += np.clip(g3 * 0.012, -.3, .3)
        else: raise SystemExit('unknown mark kind ' + kind)
# ---------------------------------------------------------------- finishes
def sand(t, col=C(.42, .315, .19)):
    """Sand-coloured field paint sprayed over everything outside; chipped on edges, thin where hands rub."""
    if not t.paint: return
    cover = 1 - ss(0.35, 0.10, t.ao + 0.25 * (t.blotch - 0.5)); e = t.edge * t.wear; k = e * (0.22 + 0.50 * t.soft) + 0.40 * (t.blotch - 0.5) + 0.28 * (t.fine - 0.5); chip = ss(0.40, 0.44, k); rubd = ss(0.62, 0.95, t.soft * 0.65 + 0.45 * t.blotch) * 0.45; thin = ss(0.30, 0.41, k) * 0.55; m = cover * (1 - chip) * (1 - rubd * (0.4 + 0.6 * ss(0.3, 0.7, t.fine))) * (1 - 0.8 * ss(0.55, 0.95, t.scr))
    G0 = t.G.copy(); t.G *= 0.45; t.tri('peel', slope=0.5); t.tri('grain', slope=1.0); g1 = t.G.copy(); t.G = G0 + (g1 - G0) * m[:, None]; c = col * (0.86 + 0.16 * t.soft + 0.14 * t.fine)[:, None]; c = c * (1 - 0.35 * thin[:, None]); t.mix(m, c, 0.74 - 0.10 * t.prints + 0.08 * t.scuff - 0.12 * ss(0.2, 0.9, e), 0)
def salz(t, iron):
    """Years of sea air: bleached, chalky in the corners; iron rusts, aluminium gets white bloom."""
    lum = t.col.mean(1, keepdims=True); dull = 0.55 + 0.35 * t.soft; m = dull * (0.5 + 0.5 * t.ao)
    if iron:
        r = t.tri('rust', slope=0.0); k = 0.52 * t.blotch + 0.30 * t.fine + 0.26 * (1 - t.cav) + 0.14 * t.edge + 0.22 * t.soft; b = ss(0.56, 0.70, k); G0 = t.G.copy(); t.G *= 0.3; t.tri('rust', slope=1.0); t.G = G0 + (t.G - G0) * b[:, None]; t.mix(ss(0.42, 0.60, k) * 0.5, C(.10, .052, .028), 0.7, 0.4); t.mix(b * 0.95, r[:, :3] * C(.62, .55, .5), 0.62 + 0.34 * r[:, 3], 0.05); t.rough += 0.08
    else:
        t.col += (lum * 1.5 + C(.030, .036, .036) - t.col) * (0.42 * m)[:, None]; t.rough += 0.10 * m; bl = ss(0.70, 0.90, 0.55 * t.blotch + 0.38 * t.fine + 0.30 * (1 - t.cav) + 0.06 * t.edge); G0 = t.G.copy(); t.tri('cast', scale=0.5, slope=0.8); t.G = G0 + (t.G - G0) * bl[:, None]; t.mix(bl * 0.42, C(.30, .32, .315) * (0.6 + 0.6 * t.fine[:, None]), 0.88, 0)
    s = ss(0.55, 1.0, (1 - t.cav) * 0.9 + (1 - t.ao) * 0.3 + 0.55 * (t.fine - 0.4)); t.mix(s * 0.75, C(.58, .60, .58) * (0.7 + 0.5 * t.fine[:, None]), 0.93, 0)
# ---------------------------------------------------------------- run
def load(m, j):
    z = np.load(f'{m.work}/bake.npz'); D = {k: z[k] for k in z.files}; pcs = j['pieces']; pid = D['pid']; order = np.argsort(pid, kind='stable').astype('i4'); cnt = np.bincount(pid, minlength=len(pcs)); st = np.cumsum(cnt) - cnt; D['order'] = order; D['span'] = {i: (int(st[i]), int(st[i] + cnt[i])) for i in range(len(pcs)) if cnt[i]}; r = np.random.default_rng(4)
    D['wear'] = np.array([p['wear'] for p in pcs]); D['dirt'] = np.array([p['dirt'] for p in pcs]); D['roughx'] = np.array([p['rough'] for p in pcs]); D['off'] = r.random((len(pcs), 2)); D['brush'] = np.array([p['brush'] or '' for p in pcs]); D['centre'] = np.zeros((len(pcs), 3))
    for i, (a, b) in D['span'].items(): q = D['pos'][order[a:b]]; D['centre'][i] = (q.min(0) + q.max(0)) / 2
    return D
def run(m, finish, opt):
    t0 = time.time(); _, j = m.load(False); D = load(m, j); pcs = j['pieces']; res = int(D['res']); n = len(D['on']); R = {k: np.zeros((n, 3) if k in ('col', 'G') else n, 'f4') for k in ('col', 'G', 'rough', 'metal', 'ao', 'soft', 'scr', 'blotch', 'edge')}; R['finish'] = finish; groups = {}
    for p in pcs:
        if p['i'] in D['span']:
            if p['mat'] not in MAT: raise SystemExit(f'{p["label"]}: material "{p["mat"]}" is not one of {", ".join(MAT)}')
            groups.setdefault((p['mat'], tuple(p['color'] or ()), p['paint'] is not False and p['mat'] not in ('brass', 'copper', 'chrome', 'rubber', 'steel', 'nitride') or p['paint'] is True), []).append(p['i'])
    jobs = [(g, q) for g, ids in groups.items() for q in np.array_split(np.concatenate([D['order'][slice(*D['span'][i])] for i in ids]), max(1, sum(D['span'][i][1] - D['span'][i][0] for i in ids) // 350_000))]
    for k in ('grain', 'soft', 'blotch', 'fine', 'scratch', 'prints', 'peel', 'brush', 'phosphate', 'polymer', 'stipple', 'cast', 'wood', 'rust'): tile(k)
    def go(job):
        (mat, color, pt), i = job; fn, col, ro = MAT[mat]; t = Tex(D, i, pcs, finish); t.paint = pt; common(t); fn(t, D, np.array(color, 'f4') if color else col, ro)
        if finish == 'sand': sand(t)
        if finish == 'salz': salz(t, mat in METALS_IRON)
        dust(t); bare = getattr(t, 'bare', 0); R['col'][i] = np.clip(t.col, 0.004, 1); R['G'][i] = t.G; R['rough'][i] = t.rough; R['metal'][i] = t.metal; R['ao'][i] = t.ao; R['soft'][i] = t.soft; R['scr'][i] = t.scr; R['blotch'][i] = t.blotch; R['edge'][i] = t.edge
    with ThreadPoolExecutor(4) as ex: list(ex.map(go, jobs))
    print(f'materials, {time.time() - t0:.0f} s', flush=True); patterns(D, pcs, R); marks(D, j, np.load(f'{m.work}/arts.npz'), R); print(f'patterns and marks, {time.time() - t0:.0f} s', flush=True)
    nn, nor, tan = D['nn'], D['nor'], D['tan']; G = R['G']; G -= nn * (G * nn).sum(1, keepdims=True); w = nn - G; w /= np.linalg.norm(w, axis=1, keepdims=True); bit = np.cross(nor, tan) * D['sg'][:, None]; ts = np.stack([(w * tan).sum(1), (w * bit).sum(1), np.maximum((w * nor).sum(1), 0.05)], 1); ts /= np.linalg.norm(ts, axis=1, keepdims=True)
    from . import out; out.write(m, j, finish, res, D['on'], R, ts, t0, finish == 'werk' or 'normal' in opt)
