"""Texture sets of the Salzwerk.  python -I textures.py <folder with Poly Haven sets> <work folder>     Writes <work>/<set>/{color,normal,orm}.png for encode.mjs.
lino, parquet, checker   Poly Haven scans (CC0), evened out and brought to the colours of this house.   wallpaper, ceiling   own drawings, 1.06 m and 1.25 m wide, made here.
orm: red = occlusion, green = roughness, blue = height (by which layers break into each other)."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
SRC, WORK = sys.argv[1:3]; F = np.float32
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4).astype(F)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055).astype(F)
hexlin = lambda h: lin(np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F))
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t) + b * t
def save(name, c, n, orm):
    os.makedirs(f'{WORK}/{name}', exist_ok=True)
    for k, a in (('color', srgb(np.clip(c, 0, 1))), ('normal', n * .5 + .5), ('orm', orm)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{WORK}/{name}/{k}.png', compress_level=1)
    print(name, c.shape[0], flush=True)
def load(scan, file, size, mode='RGB'):
    f = f'{SRC}/{scan}/{file}.jpg'
    return np.asarray(Image.open(f).convert(mode).resize((size, size), Image.LANCZOS), F) / 255 if os.path.exists(f) else np.ones((size, size), F)
def noise(rng, size, s):
    n = gaussian_filter(rng.standard_normal((size, size)).astype(F), s, mode='wrap'); return n / n.std()
def normals(h, k):  # h in millimetres, k = pixels per millimetre, v up
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * k; n = np.dstack([-dx, -dy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
def scan(name, src, size, tone, keep=1.0):
    c = lin(load(src, 'color', size)); l = c.mean(2); flat = gaussian_filter(l, size / 7, mode='wrap'); c = c * (l.mean() / np.maximum(flat, .02))[..., None] ** .75
    grey = c.mean(2, keepdims=True); c = mix(grey, c, keep) * tone; n = load(src, 'normal', size) * 2 - 1; n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-4)
    save(name, c, n, np.dstack([load(src, 'ao', size, 'L'), load(src, 'rough', size, 'L'), load(src, 'height', size, 'L')]))
scan('lino', 'old_linoleum_flooring_01', 2048, np.array([.62, .60, .58], F), .72)
scan('parquet', 'herringbone_parquet', 2048, np.array([.80, .74, .68], F), .9)
scan('checker', 'metal_plate', 1024, np.array([2.6, 2.65, 2.7], F), .12)

def wallpaper(size=1024):  # two strips of 53 cm: rounded lozenges in ochre and olive on yellowed paper, as hung in 1974; seams, yellowing, water stains
    rng = np.random.default_rng(4); v, u = np.mgrid[0:size, 0:size].astype(F) / size; k = 6; x, y = (u * k) % 1 - .5, (v * k) % 1 - .5; x2, y2 = (u * k + .5) % 1 - .5, (v * k + .5) % 1 - .5; aa = k / size
    ring = lambda a, b, r, w: 1 - smooth(w - aa, w + aa, np.abs((np.abs(a) ** 1.6 * 1.5 + np.abs(b) ** 1.6) ** (1 / 1.6) - r)); fill = lambda a, b, r: 1 - smooth(r - aa, r + aa, (np.abs(a) ** 1.6 * 1.5 + np.abs(b) ** 1.6) ** (1 / 1.6))
    c = np.broadcast_to(hexlin('d9cba6'), (size, size, 3)).copy(); ink = 1 - .25 * smooth(.2, 1.8, noise(rng, size, 1.3))
    for m, h in ((ring(x, y, .40, .035), 'b98a42'), (fill(x, y, .27), '9a8f5a'), (fill(x, y, .15), 'd2a85c'), (ring(x2, y2, .22, .03), 'a8743a'), (fill(x2, y2, .10), '7d7a4c')): c = mix(c, hexlin(h), (m * ink * .8)[..., None])
    seam = np.minimum(np.abs((u * 2) % 1), 1 - (u * 2) % 1) * size / 2; c *= 1 - .4 * (1 - smooth(.3, 2.2, seam))[..., None]; age = noise(rng, size, 70) * .6 + noise(rng, size, 18) * .4
    c = mix(c, c * np.array([.72, .58, .38], F), (smooth(-.4, 2.2, age) * .75)[..., None]); c *= (1 + .03 * noise(rng, size, .8))[..., None]; h = noise(rng, size, 2.2) * .012 + noise(rng, size, .9) * .008 - .15 * (1 - smooth(0, 3, seam))
    save('wallpaper', c, normals(h, size / 1060), np.dstack([1 - .3 * (1 - smooth(0, 5, seam)), .82 + .05 * noise(rng, size, 3), .5 + .16 * age]))
def ceiling(size=1024):  # 2 x 2 mineral fibre panels of 62.5 cm: worm holes and pin holes, each panel turned; the metal rails are real geometry
    rng = np.random.default_rng(9); q = size // 2; C = np.zeros((size, size, 3), F); H = np.zeros((size, size), F); O = np.ones((size, size), F)
    for j in range(2):
        for i in range(2):
            a = noise(rng, q, (1.1, 4.5)[::1] if (i + j) % 2 else (4.5, 1.1)); worm = smooth(1.55, 1.95, a); pin = np.zeros((q, q), F); p = rng.integers(3, q - 3, (900, 2)); pin[p[:, 0], p[:, 1]] = 1; d = distance_transform_edt(pin == 0); pin = 1 - smooth(.8, 1.7, d); hole = np.maximum(worm, pin)
            yy, xx = np.mgrid[0:q, 0:q]; edge = np.minimum(np.minimum(xx, q - 1 - xx), np.minimum(yy, q - 1 - yy)) / q * 625; s = np.s_[j * q:(j + 1) * q, i * q:(i + 1) * q]; tone = 1 + rng.uniform(-.05, .02); base = hexlin('d8d4c6') * tone
            C[s] = base * (1 - .72 * hole)[..., None] * (1 + .02 * noise(rng, q, .7))[..., None]; H[s] = -1.6 * hole + noise(rng, q, 1.2) * .05; O[s] = (1 - .6 * hole) * mix(.6, 1, smooth(0, 14, edge))
    stain = noise(rng, size, 42) + .25 * noise(rng, size, 9); ring = np.exp(-((stain - 2.3) / .12) ** 2) + .45 * smooth(2.3, 2.6, stain); C = mix(C, C * np.array([.62, .45, .26], F), np.clip(ring, 0, 1)[..., None] * .8)
    save('ceiling', C, normals(H, size / 1250), np.dstack([O, np.full_like(O, .93), .5 + H * .2]))
wallpaper(); ceiling()
