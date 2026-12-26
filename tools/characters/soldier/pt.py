"""Painter's tools: noise by position, weave, stitches, height to normal, output. Numpy only."""
import numpy as np, os, sys, time
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt, median_filter, zoom
HERE = os.path.dirname(os.path.abspath(__file__)); PROJECT = os.path.abspath(HERE + '/../../..'); sys.path[:0] = [HERE]
W = os.environ.get('ARA_SOLDIER_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/finish/soldier/build'); TEX = W + '/tex'
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_g = np.random.default_rng(11).random((64, 64, 64)).astype('f4')
def noise(P, size, seed=0):
    """0..1, P (n, 3) metres"""
    return map_coordinates(_g, (np.asarray(P, 'f4') / size + [seed * 7.3 + .37, seed * 3.1 + 5.2, seed * 11.7 + 9.1]).T.astype('f4'), order=1, mode='grid-wrap', prefilter=False)
def fbm(P, size, oct=4, seed=0): return sum(noise(P, size / 2 ** o, seed + o * 3) * .5 ** o for o in range(oct)) / sum(.5 ** o for o in range(oct))
class Atlas:
    def __init__(s, name):
        d = np.load(f'{W}/{name}_bake.npz'); s.name, s.mask, s.mpp = name, d['mask'], float(d['mpp']); s.S = s.mask.shape[0]; s.idx = np.flatnonzero(s.mask.ravel()); g = lambda k: d[k].reshape(s.S ** 2, -1)[s.idx]; s.P = g('pos'); s.N = g('nor').astype('f4'); s.N /= np.maximum(np.linalg.norm(s.N, axis=1, keepdims=True), 1e-6); s.mat = np.round(g('mat')[:, 0]).astype(int); s.pid = np.round(g('pid')[:, 0]).astype(int) if 'pid' in d.files else None; s.suv = g('suv').astype('f4') if 'suv' in d.files else None
        s.bn = d['normal'].astype('f4').reshape(-1, 3)[s.idx] * 2 - 1; ao = zoom(d['ao'].astype('f4'), s.S / d['ao'].shape[0], order=1) if d['ao'].shape[0] != s.S else d['ao'].astype('f4'); s.ao = ao.ravel()[s.idx]; yy, xx = np.divmod(s.idx, s.S); s.uv = np.stack([xx, yy], 1).astype('f4') * s.mpp                     # metres in the atlas, for weaves
        s.mend(name == 'kit'); s.ao = (.42 + .58 * s.ao) if name == 'kit' else (.22 + .78 * s.ao)   # parts under others stay readable when the other part is not worn
        n = len(s.idx); s.col = np.zeros((n, 3), 'f4'); s.rough = np.full(n, .85, 'f4'); s.metal = np.zeros(n, 'f4'); s.h = np.zeros(n, 'f4'); print(name, s.S, n, 'texels', flush=True)
    def mend(s, kit):
        """A ray that hit a neighbour is not a normal: such texels, and on the kit also torn flecks and too steep slopes, take the normal of the sound texels round them."""
        bad = s.bn[:, 2] < .38; f = s.pid if s.pid is not None else np.zeros(len(s.idx), int); own = s.grid(f + 1.)
        if kit:
            med = np.stack([median_filter(np.where(own > 0, s.grid(s.bn[:, k]), 0), 11) for k in (0, 1)], 2).reshape(-1, 2)[s.idx]; inner = distance_transform_edt(s.mask).ravel()[s.idx] > 3; bad |= inner & (np.linalg.norm(s.bn[:, :2] - med, axis=1) > .55)
        ok = s.grid((~bad).astype('f4')); g = s.grid(np.where(bad[:, None], 0, s.bn)); w = gaussian_filter(ok, 4) + 1e-6; m = np.stack([gaussian_filter(g[..., k], 4) / w for k in range(3)], 2).reshape(-1, 3)[s.idx]; m[w.ravel()[s.idx] < .02] = [0, 0, 1]
        a = gaussian_filter(1 - ok, 1.2).ravel()[s.idx] if kit else bad.astype('f4'); a = np.clip(a * 2, 0, 1)[:, None]; s.bn = s.bn * (1 - a) + m * a
        if kit: t = np.linalg.norm(s.bn[:, :2], axis=1); t2 = np.where(t > .5, .5 + .3 * np.tanh((t - .5) / .3), t); s.bn[:, :2] *= (t2 / np.maximum(t, 1e-6))[:, None]; s.bn[:, 2] = np.sqrt(np.maximum(1 - t2 * t2, .05))
        s.bn /= np.maximum(np.linalg.norm(s.bn, axis=1, keepdims=True), 1e-6); print('mended', round(float(bad.mean()) * 100, 2), '%', flush=True)
    def grid(s, v, fill=0): a = np.full((s.S * s.S,) + v.shape[1:], fill, 'f4'); a[s.idx] = v; return a.reshape(s.S, s.S, *v.shape[1:])
    def cavity(s, px=3):
        """+ on ridges, - in creases, from the baked normal"""
        g = s.grid(s.bn[:, :2]); m = s.grid(np.ones(len(s.idx), 'f4')); dx = gaussian_filter(g[..., 0], px, order=(0, 1)); dy = -gaussian_filter(g[..., 1], px, order=(1, 0)); return (-(-dx - dy) * px * 1.6).ravel()[s.idx]
    def weave(s, m, size=.0011, amp=.00016, kind='rip'):
        """Woven threads in atlas space: rip = ripstop, cord = coarse cordura, knit"""
        u, v = s.uv[m, 0] / size, s.uv[m, 1] / size
        if kind == 'knit': h = np.abs(np.sin(np.pi * (u + .5 * np.abs((v % 2) - 1)))) * (.6 + .4 * np.cos(np.pi * 2 * v))
        else:
            iu, iv = np.floor(u), np.floor(v); over = (iu + iv) % 2; h = np.where(over > 0, np.sin(np.pi * (u - iu)), np.sin(np.pi * (v - iv)))
            if kind == 'rip': h = h + .9 * ((iu % 8 == 0) | (iv % 8 == 0))
        s.h[m] += amp * h; return h
    def write(s, out, bump=1.0, sizes=(('2k', 2048),), only=None, q=(88, 90, 86)):
        dd = distance_transform_edt(~s.mask, return_distances=False, return_indices=True); full = lambda v: s.grid(v)[dd[0], dd[1]]
        h = full(s.h); gy, gx = np.gradient(h, s.mpp); n = full(s.bn); n[..., 0] -= gx * bump; n[..., 1] += gy * bump; n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6); srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
        im = {'color': full(srgb(np.clip(s.col, 0, 1))), 'normal': n * .5 + .5, 'orm': np.stack([full(np.clip(s.ao, .04, 1)), full(np.clip(s.rough, .05, 1)), full(np.clip(s.metal, 0, 1))], 2)}
        for d, z in sizes:
            os.makedirs(f'{TEX}/{d}/{out}', exist_ok=True); k = s.S // z
            for (n, a), qq in zip(im.items(), q):
                if only and n not in only: continue
                a = a if k == 1 else a.reshape(z, k, z, k, 3).mean((1, 3))
                if n == 'normal': a = a * 2 - 1; a /= np.maximum(np.linalg.norm(a, axis=2, keepdims=True), 1e-6); a = a * .5 + .5
                Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(f'{TEX}/{d}/{out}/{n}.webp', quality=qq, method=4)
        print('wrote', out, flush=True)
def camo(P, tones, seed=0):
    """Own four-tone pattern: broad brushed fields, broken by lying strokes and small flecks. tones: 4 linear colours, from ground to darkest."""
    w = np.stack([noise(P, .05, seed + 1), noise(P, .05, seed + 2), noise(P, .05, seed + 3)], 1) - .5; Q = (P + w * .045) * [1, 1, 1.7]; c = np.tile(np.array(tones[0], 'f4'), (len(P), 1)); mix = lambda c, t, m: c * (1 - m[:, None]) + np.array(t, 'f4') * m[:, None]
    a = fbm(Q, .16, 4, seed); c = mix(c, tones[1], ss(.515, .53, a)); b = fbm(Q + .7, .11, 4, seed + 20); c = mix(c, tones[2], ss(.555, .568, b)); d = fbm((P + w * .03) * [1, 1, 2.6] + 1.9, .06, 3, seed + 40); c = mix(c, tones[3], ss(.60, .612, d)); e = fbm((P + w * .02) * [1.3, 1.3, 2.2] + 3.1, .022, 2, seed + 60); return mix(c, tones[0], ss(.70, .715, e) * .8)
def stitches(d, run, at, pitch=.0032, w=.0005): u = np.abs(d - at) / w; dash = ss(.12, .3, np.abs((run / pitch) % 1 - .5) * -1 + .5); return np.exp(-u * u) * dash
