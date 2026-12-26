"""Cloth with folds for the Gerbergasse: python3 -I tools/maps/gerbergasse/cloth.py <folder of rough_linen (Poly Haven, CC0)> <work folder>
Writes <work>/linen/{color,normal,orm}.png in 2048 px for encode.mjs, 1024 px WebP files of the game, and textures/ticking (striped mattress cloth, 1024 px).
The scan gives threads and slubs, the folds are computed: soft valleys that run together, sharp creases where cloth was lying folded. One picture = 1 m, seamless."""
import sys, os
import numpy as np
from PIL import Image
src, work = sys.argv[1:3]; N = 2048; GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/maps/gerbergasse/textures')
rng = np.random.default_rng(21); fy = np.fft.fftfreq(N)[:, None] * N; fx = np.fft.rfftfreq(N)[None] * N
def field(freq, ax=1., ay=1., width=.5):  # seamless noise around `freq` waves per picture, stretched by ax, ay
    r = np.sqrt((fx * ax) ** 2 + (fy * ay) ** 2); band = np.exp(-((np.log(np.maximum(r, 1e-6) / freq)) / width) ** 2); band[0, 0] = 0
    f = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((N, N))) * band, s=(N, N)); return f / f.std()
def warp(h, k):  # bends the folds
    dx, dy = field(2.5) * k, field(2.5) * k; y, x = np.mgrid[0:N, 0:N]; return map_coordinates(h, [y + dy, x + dx], order=1, mode='wrap')
def map_coordinates(h, at, **_):  # seamless, bilinear
    y, x = at; j, i = np.floor(y).astype(int), np.floor(x).astype(int); v, u = y - j, x - i; g = lambda a, b: h[(j + a) % N, (i + b) % N]; return (g(0, 0) * (1 - u) + g(0, 1) * u) * (1 - v) + (g(1, 0) * (1 - u) + g(1, 1) * u) * v
def gaussian_filter(h, s, **_): return np.fft.irfft2(np.fft.rfft2(h) * np.exp(-2 * (np.pi * s / N) ** 2 * (fx ** 2 + fy ** 2)), s=(N, N))
ridge = lambda f, w: np.exp(-np.abs(f) / w)
# height in metres over a picture of one metre
soft = warp(field(3.2, 1.7, .8), 70); h = soft * .0045
for f, st, w, k, d in ((3.5, 3.6, .30, .0070, 120), (6, 4.2, .24, .0036, 90), (11, 4.5, .22, .0016, 50)):  # long folds that mostly run one way, fading in and out
    h = h + warp(ridge(field(f, st, 1.), w), d) * k * np.clip(.35 + .7 * field(2.2), 0, 1.4)
h = h + warp(ridge(field(5, 1., 3.4), .2), 110) * .0030 * np.clip(-.1 + .8 * field(2.4), 0, 1.4) + field(24) * .00016
h = gaussian_filter(h, 2.2, mode='wrap')
def normals(h, k=1.): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / 2 * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N / 2 * k; return gx, gy
load = lambda f: Image.open(f'{src}/{f}.jpg').convert('RGB'); half = lambda im: np.tile(np.asarray(im.resize((N // 2, N // 2), Image.LANCZOS), np.float32) / 255, (2, 2, 1))  # the scan is half a metre wide
c = half(load('color')).mean(-1); c = c / gaussian_filter(c, 60, mode='wrap'); weave = half(load('normal')) * 2 - 1
gx, gy = normals(h, .42); n = np.dstack([-gx + weave[..., 0] * 1.5, gy + weave[..., 1] * 1.5, np.ones((N, N))]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
hollow = np.clip((gaussian_filter(h, 34, mode='wrap') - h) / .0042, -1, 1.6); worn = np.clip(.5 + .5 * field(3.4), 0, 1)
lum = .60 * np.clip((c - 1) * 1.7 + 1, .5, 1.4) * (1 - .07 * np.clip(hollow, 0, 1.6) + .03 * np.clip(-hollow, 0, 1)); stain = np.clip((worn + .1 * field(14) - .7) * .8, 0, .22)[..., None]
col = lum[..., None] * (1 - stain * np.array([.18, .28, .45])); ao = np.clip(1 - .3 * np.clip(hollow, 0, 1.6), .4, 1); rough = np.clip(.92 + (c - 1) * .3, .6, 1)
def save(name, sets, big):
    os.makedirs(f'{work}/{name}', exist_ok=True); os.makedirs(f'{GAME}/{name}', exist_ok=True)
    for k, a in sets.items():
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
        if big: im.save(f'{work}/{name}/{k}.png', compress_level=1)
        im.resize((1024, 1024), Image.LANCZOS).save(f'{GAME}/{name}/{k}.webp', quality={'color': 84, 'normal': 88, 'orm': 76}[k], method=5)
orm = np.dstack([ao, rough, np.zeros_like(ao)]); save('linen', {'color': col, 'normal': n * .5 + .5, 'orm': orm}, True)
# Ticking: blue stripes woven in, in pairs, on raw cotton. The creases are lower because a mattress is stuffed.
u = (np.arange(N)[None] + .5) / N * 12; p = u % 1; band = lambda a, b: np.clip((p - a) / .012, 0, 1) * np.clip((b - p) / .012, 0, 1); s = np.maximum.reduce([band(.10, .34), band(.44, .48) * .9, band(.90, .94) * .9]); s = np.broadcast_to(s, (N, N)) * np.clip((c - 1) * 1.6 + .94, .6, 1)
gx, gy = normals(h, .3); n2 = np.dstack([-gx + weave[..., 0] * 1.6, gy + weave[..., 1] * 1.6, np.ones((N, N))]); n2 /= np.linalg.norm(n2, axis=-1, keepdims=True)
cotton = np.array([.80, .75, .64]) * (lum / .60)[..., None]; blue = np.array([.19, .26, .40]) * (lum / .60)[..., None]; t = cotton * (1 - s[..., None]) + blue * s[..., None]; blot = np.clip((.5 + .5 * field(2.2) + .1 * field(14) - .85) * .7, 0, .25)[..., None]; t = t * (1 - blot * np.array([.3, .45, .7]))
save('ticking', {'color': t, 'normal': n2 * .5 + .5, 'orm': orm}, False)
Image.fromarray((np.clip(np.hstack([col[:900, :900], (n * .5 + .5)[:900, :900], t[:900, :900]]), 0, 1) * 255).astype(np.uint8)).save(f'{work}/preview.jpg')
