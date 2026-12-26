"""Texture sets for the open ground of the Salzwerk.  python -I outdoor.py <folder with Poly Haven sets> <work folder>     Writes <work>/<set>/{color,normal,orm}.png for outdoor.mjs.
aggregate (2 m), street (3 m)   Poly Haven scans (CC0), evened out.   salt (0.8 m): own crystals, grown here.   waves (6 m): own height field of a light chop, only the normal is used.
orm: red = occlusion, green = roughness, blue = height."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
SRC, WORK = sys.argv[1:3]; only = sys.argv[3:]; F = np.float32
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4).astype(F)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055).astype(F)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t) + b * t
def save(name, c, n, orm):
    os.makedirs(f'{WORK}/{name}', exist_ok=True)
    for k, a in (('color', srgb(np.clip(c, 0, 1))), ('normal', n * .5 + .5), ('orm', orm)):
        if a is not None: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{WORK}/{name}/{k}.png', compress_level=1)
    print(name, flush=True)
def load(scan, file, size, mode='RGB'):
    f = f'{SRC}/{scan}/{file}.jpg'
    return np.asarray(Image.open(f).convert(mode).resize((size, size), Image.LANCZOS), F) / 255 if os.path.exists(f) else np.ones((size, size), F)
def noise(rng, size, s):
    n = gaussian_filter(rng.standard_normal((size, size)).astype(F), s, mode='wrap'); return n / n.std()
def normals(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * k; n = np.dstack([-dx, -dy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
def scan(name, src, size, target, keep, even=.85):
    c = lin(load(src, 'color', size)); l = c.mean(2); flat = gaussian_filter(l, size / 9, mode='wrap'); c = c * (l.mean() / np.maximum(flat, .01))[..., None] ** even
    grey = c.mean(2, keepdims=True); c = mix(grey, c, keep); c *= target / c.mean(); n = load(src, 'normal', size) * 2 - 1; n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-4)
    save(name, c, n, np.dstack([load(src, 'ao', size, 'L'), load(src, 'rough', size, 'L'), load(src, 'height', size, 'L')]))
def salt(size=2048, metres=.8):  # coarse rock salt: grains of 2 to 11 mm lie close together, every one a broken cube with one tilted facet; some clear, some milky
    rng = np.random.default_rng(11); k = size / (metres * 1000); H = noise(rng, size, 50) * .8; tone = np.full((size, size), .8, F); rough = np.full((size, size), .8, F); yy, xx = np.mgrid[0:size, 0:size].astype(F); warp = [noise(rng, size, s) * a for s, a in ((3, .5), (3, .5), (9, .9), (9, .9))]
    for mm, keep, lift in ((2.4, 1, 0), (4.6, .55, .7), (8.5, .3, 1.8)):
        count = int((metres * 1000 / mm) ** 2 * 1.1); p = rng.uniform(0, size, (count, 2)); tree = cKDTree(p, boxsize=size); at = np.stack([(yy + warp[0] + warp[2]) % size, (xx + warp[1] + warp[3]) % size], -1).reshape(-1, 2) % size
        d, i = tree.query(at, k=2, workers=2); i = i[:, 0].reshape(size, size); gap = (d[:, 1] - d[:, 0]).reshape(size, size).astype(F); q = p[i].astype(F); dy = (yy - q[..., 0] + size / 2) % size - size / 2; dx = (xx - q[..., 1] + size / 2) % size - size / 2; of = lambda lo, hi: rng.uniform(lo, hi, count).astype(F)[i]
        a = of(0, 3.14); u = dx * np.cos(a) + dy * np.sin(a); v = dy * np.cos(a) - dx * np.sin(a); R = mm * .62 * k; box = np.maximum(np.abs(u), np.abs(v) / of(.6, 1)) / R; side = smooth(1.02, .84, box) if keep < 1 else 1; cut = smooth(0, .22 * mm * k, gap); shown = (rng.uniform(size=count) < keep).astype(F)[i]; on = side * cut * shown
        crease = np.abs(u * .7 + v * .4 + of(-.2, .2) * R) / k; h = H * .3 + lift + of(-.35, .35) + (u * of(-.6, .6) + v * of(-.6, .6)) / k * .75 - crease * of(0, .35); H = mix(H if keep < 1 else H * .3 - .9, h, on)
        clear = (rng.uniform(size=count) < .35).astype(F)[i]; t = of(.70, .97) * (1 - .2 * clear); tone = mix(tone if keep < 1 else tone * .8, t, on); rough = mix(rough, mix(.68, .24, clear), on)
    H = gaussian_filter(H, .6, mode='wrap'); low = gaussian_filter(H, 6, mode='wrap'); ao = np.clip(1 - np.clip(low - H, 0, 3) * .42, .3, 1); warm = smooth(.2, 2, noise(rng, size, 90)); c = tone[..., None] * ao[..., None] ** .8 * mix(np.array([1, .995, .98], F), np.array([1, .96, .88], F), warm[..., None] * .7); lo, hi = np.percentile(H, (1, 99))
    save('salt', c, normals(H, k * .62), np.dstack([ao, rough, (H - lo) / (hi - lo)]))
def waves(size=1024):  # sum of small wind waves with a wide spread of directions; tiles
    rng = np.random.default_rng(5); f = np.fft.fftfreq(size, 1 / size); fx, fy = np.meshgrid(f, f); r = np.hypot(fx, fy); r[0, 0] = 1; ang = np.arctan2(fy, fx); amp = np.exp(-(4 / r) ** 2) * r ** -1.9 * (.4 + np.cos(ang - .5) ** 2) * np.exp(-(r / 90) ** 2); h = np.fft.ifft2(np.fft.fft2(rng.standard_normal((size, size))) * amp).real; h /= h.std()
    n = normals((h + .12 * h * np.abs(h)).astype(F) * 7.5, 1); save('waves', np.ones((size, size, 3), F), n, np.ones((size, size, 3), F)); print('slope', np.abs(n[..., 0]).mean())
if not only or 'aggregate' in only: scan('aggregate', 'concrete_floor_01', 2048, .27, .55)
if not only or 'street' in only: scan('street', 'asphalt_02', 2048, .125, .35)
if not only or 'salt' in only: salt()
if not only or 'waves' in only: waves()
