"""Seamless detail pictures the painter projects onto the parts: grain, phosphate crystals, moulded polymer, brush lines, scratches, finger marks, dirt.
Generated once and cached. Wood and rust come from CC0 scans (Poly Haven), see docs/credits/weapon-kit.md."""
import os, math
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
from PIL import Image, ImageDraw
from .model import WORK
SCANS = '/tmp/claude-0/s/922367658858/scratchpad/repos/polyhaven/textures'; CACHE = f'{WORK}/cache-3'
G = lambda a, s: gaussian_filter(a, s, mode='wrap')
def norm(a): return (a - a.min()) / (a.max() - a.min())
def rank(a): o = np.empty(a.size, 'f4'); o[np.argsort(a, None)] = np.linspace(0, 1, a.size, dtype='f4'); return o.reshape(a.shape)
def fbm(n, beta, seed, lo=1, hi=None):
    """Noise with a 1/f spectrum, seamless, equalised to 0..1."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)); k[0, 0] = 1; a = np.where((k >= lo) & (k <= (hi or n)), k ** (-beta / 2), 0); return rank(np.fft.ifft2(f * a).real)
def worley(n, cells, seed, jitter=0.9):
    """Distances to the nearest and second nearest random point, plus a random value per cell; in cell units."""
    r = np.random.default_rng(seed); c = cells; px = (np.arange(c)[None] + 0.5 + (r.random((c, c)) - 0.5) * jitter); py = (np.arange(c)[:, None] + 0.5 + (r.random((c, c)) - 0.5) * jitter); v = r.random((c, c)); y, x = np.mgrid[0:n, 0:n] * (c / n); iy, ix = y.astype(int), x.astype(int); d1 = np.full((n, n), 9.0); d2 = d1.copy(); val = np.zeros((n, n))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            jy, jx = (iy + a) % c, (ix + b) % c; dx = px[jy, jx] + (ix + b - jx) - x; dy = py[jy, jx] + (iy + a - jy) - y; q = np.hypot(dx, dy); m = q < d1; d2 = np.where(m, d1, np.minimum(d2, q)); val = np.where(m, v[jy, jx], val); d1 = np.where(m, q, d1)
    return d1, d2, val
def _wrapdraw(n, fn, ss=2):
    im = Image.new('L', (n * ss, n * ss)); d = ImageDraw.Draw(im); w = n * ss
    def line(p, width, v):
        for ox in (-w, 0, w):
            for oy in (-w, 0, w):
                q = [(x * ss + ox, y * ss + oy) for x, y in p]
                if max(a[0] for a in q) >= 0 and min(a[0] for a in q) <= w and max(a[1] for a in q) >= 0 and min(a[1] for a in q) <= w: d.line(q, fill=v, width=max(1, round(width * ss)))
    fn(line); return np.asarray(im.resize((n, n), Image.BOX), 'f4') / 255
def _scratch(n, seed):
    """R thin single scratches, G patches of fine parallel scuffs."""
    r = np.random.default_rng(seed)
    def a(line):
        for _ in range(230): x, y = r.random(2) * n; t = r.random() * 6.28; L = r.exponential(90) + 14; k = r.normal(0, 0.004); p = []; [p.append((x + math.cos(t + k * s) * s, y + math.sin(t + k * s) * s)) for s in np.linspace(0, L, 9)]; line(p, r.choice([0.5, 0.5, 1, 1.4]), int(50 + 205 * r.random() ** 2))
    def b(line):
        for _ in range(95):
            x, y = r.random(2) * n; t = r.random() * 6.28; L = r.uniform(25, 110); W = r.uniform(10, 45)
            for _ in range(int(W * 0.8)): u = r.normal(0, W / 2.5); s0 = r.normal(0, L / 4); l = r.exponential(L / 2.4) + 4; q = t + r.normal(0, 0.05); cx, cy = x - math.sin(t) * u + math.cos(t) * s0, y + math.cos(t) * u + math.sin(t) * s0; line([(cx, cy), (cx + math.cos(q) * l, cy + math.sin(q) * l)], 0.5, int(35 + 130 * r.random() ** 2))
    return np.dstack([_wrapdraw(n, a), _wrapdraw(n, b)])
def _prints(n, mm, seed):
    """Finger and palm marks: curved ridges with gaps, some wiped."""
    r = np.random.default_rng(seed); out = np.zeros((n, n), 'f4'); q = n / mm; h = int(15 * q); yy, xx = np.mgrid[-h:h, -h:h] / q; mottle = fbm(n, 2.2, seed + 1)
    for _ in range(46):
        t = r.random() * 6.28; u, v = xx * math.cos(t) + yy * math.sin(t), -xx * math.sin(t) + yy * math.cos(t); w, l = r.uniform(6, 8), r.uniform(8.5, 12); env = np.clip(1.25 - np.hypot(u / w, v / l), 0, 0.25) * 4; cy = r.uniform(-4, 2); ph = np.hypot(u * 1.25, np.where(v > cy, (v - cy) * 0.8, (v - cy) * 0.33)) + 0.8 * np.sin(u * 0.5 + r.random() * 6) * 0.5 + 0.35 * np.sin(v * 0.7 + r.random() * 6); s = 0.5 + 0.5 * np.sin(ph * 2 * math.pi / r.uniform(0.52, 0.62))
        x0, y0 = r.integers(0, n, 2); iy, ix = (np.arange(-h, h) + y0) % n, (np.arange(-h, h) + x0) % n; k = env * (0.25 + 0.75 * s ** 1.3) * np.clip(mottle[np.ix_(iy, ix)] * 2.2 - 0.35, 0, 1) * r.uniform(0.35, 1)
        if r.random() < 0.4: k = gaussian_filter(k, (r.uniform(1, 9), r.uniform(1, 4)))
        out[np.ix_(iy, ix)] = np.maximum(out[np.ix_(iy, ix)], k)
    return out
def grad(h, mm):
    """Stack height (mm) with its slopes along u and v."""
    s = h.shape[0] / mm / 2; return np.dstack([h, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s]).astype('f4')
def _scan(id, n):
    p = f'{SCANS}/{id}'; o = lambda f: np.asarray(Image.open(f'{p}/{f}.jpg').convert('RGB').resize((n, n), Image.LANCZOS), 'f4') / 255; c = o('color'); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4), o('arm')[..., 1:2], o('height')[..., :1]
def _wood(): c, r, h = _scan('american_walnut_veneer', 2048); return np.dstack([c, r, grad(G(h[..., 0], 0.6) * 0.10, 300)[..., 1:]])
def _rust(): c, r, h = _scan('rust_coarse_01', 1024); return np.dstack([c, r, grad(h[..., 0] * 0.35, 150)[..., 1:]])
def _phosphate(n):
    d1, d2, v = worley(n, 400, 5); return grad((np.clip((d2 - d1) * 1.6, 0, 1) * (0.5 + 0.5 * v)).astype('f4') * 0.012 + 0.010 * G(fbm(n, 0.2, 6), 0.8), 140)
def _polymer(n): a = G(np.random.default_rng(8).standard_normal((n, n)), 1.7) - G(np.random.default_rng(8).standard_normal((n, n)), 4); a /= a.std(); return grad(np.clip(a * 0.5 + 0.35, 0, 1).astype('f4') * 0.030, 140)
def _stipple(n): d1, _, v = worley(n, 118, 9, 0.75); r = 0.34 + 0.16 * v; return grad((np.sqrt(np.clip(1 - (d1 / r) ** 2, 0, 1)) * (0.7 + 0.3 * v)).astype('f4'), 140)
def _brush(n):
    r = np.random.default_rng(10); a = gaussian_filter(r.standard_normal((n, n)), (0.55, 60), mode='wrap'); b = gaussian_filter(r.standard_normal((n, n)), (1.6, 140), mode='wrap'); a = a / a.std() + 0.7 * b / b.std(); return grad((a * 0.0022).astype('f4'), 140)          # lines run along u
MAKE = {'grain': (140, lambda: grad(G(np.random.default_rng(1).standard_normal((1024, 1024)), 0.75).astype('f4') * 0.012, 140)), 'cast': (90, lambda: grad(fbm(1024, 1.7, 2, 6) * 0.10, 90)), 'phosphate': (140, lambda: _phosphate(1024)), 'polymer': (140, lambda: _polymer(1024)), 'stipple': (140, lambda: _stipple(1024)), 'brush': (140, lambda: _brush(1024)),
        'soft': (520, lambda: fbm(512, 3.0, 11)[..., None]), 'blotch': (210, lambda: fbm(1024, 1.9, 12, 2)[..., None]), 'fine': (110, lambda: fbm(1024, 1.0, 13, 8)[..., None]), 'scratch': (290, lambda: _scratch(2048, 14)), 'prints': (270, lambda: _prints(2048, 270, 15)[..., None]), 'wood': (300, _wood), 'rust': (150, _rust), 'peel': (120, lambda: grad(G(fbm(1024, 0.6, 16, 10, 120), 2.0) * 0.05, 120))}
_mem = {}
def tile(name):
    """(array rows x columns x channels, edge length in mm)"""
    if name not in _mem:
        f = f'{CACHE}/{name}.npy'
        if not os.path.exists(f): os.makedirs(CACHE, exist_ok=True); a = np.ascontiguousarray(MAKE[name][1](), 'f4'); t = f'{f}.{os.getpid()}.npy'; np.save(t, a); os.replace(t, f)
        _mem[name] = (np.load(f), MAKE[name][0])
    return _mem[name]
