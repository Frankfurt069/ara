"""Micro-surface maps for src/weapons/look. Own work, no source pictures. Tileable, deterministic.
  <venv>/python -I tools/weapons/look/micro_maps.py <repo>/src/weapons/look/maps [preview folder]
grain.webp  512 px = 40 mm   RG normal of blasted, coated metal      BA normal of moulded, textured polymer
marks.webp  1024 px = 160 mm R fingerprints and smears  G hairline scratches  B lengthwise machining streaks (0.5 = none)  A slope of the streaks across u
cloth.webp  512 px = 24 mm   RG normal of woven glove fabric         BA normal of synthetic leather
"""
import sys, os
import numpy as np
from PIL import Image
out = sys.argv[1]; prev = sys.argv[2] if len(sys.argv) > 2 else None
rng = np.random.default_rng(7)

def blur(a, sx, sy=None):
    """Gaussian blur that wraps around (sigma in pixels)."""
    sy = sx if sy is None else sy; h, w = a.shape
    fx, fy = np.fft.fftfreq(w), np.fft.fftfreq(h)
    k = np.exp(-2 * np.pi**2 * ((fx[None, :] * sx)**2 + (fy[:, None] * sy)**2))
    return np.fft.ifft2(np.fft.fft2(a) * k).real
def unit(a): return (a - a.mean()) / (a.std() + 1e-9)
def noise(n, sx, sy=None): return unit(blur(rng.standard_normal((n, n)), sx, sy))
def slopes(h, s):
    """OpenGL normal xy of a height field; +y of the picture row index runs down, so v = -row."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    x, y = -gx * s, gy * s; l = np.sqrt(x * x + y * y + 1); return x / l, y / l
def pack(*c): return np.clip(np.stack(c, -1) * 255 + 0.5, 0, 255).astype(np.uint8)
def save(name, a):
    Image.fromarray(a, 'RGBA').save(os.path.join(out, name), 'WEBP', quality=90, alpha_quality=92, method=6, exact=True)
    print(name, os.path.getsize(os.path.join(out, name)) // 1024, 'KB')
    if prev: 
        for i, c in enumerate('rgba'): Image.fromarray(a[..., i]).save(f'{prev}/{name[:-5]}_{c}.png')

def cells(n, count, seed):
    """Distance to the nearest and second nearest of `count` jittered points, wrapping."""
    r = np.random.default_rng(seed); g = int(round(count**0.5)); s = n / g
    py = ((np.arange(g)[:, None] + r.uniform(.08, .92, (g, g))) * s); px = ((np.arange(g)[None, :] + r.uniform(.08, .92, (g, g))) * s)
    y, x = np.mgrid[0:n, 0:n] + 0.5; cy, cx = (y // s).astype(int), (x // s).astype(int); d1 = np.full((n, n), 1e9); d2 = d1.copy()
    for j in (-2, -1, 0, 1, 2):
        for i in (-2, -1, 0, 1, 2):
            a, b = (cy + j) % g, (cx + i) % g; dx = np.abs(x - px[a, b]); dy = np.abs(y - py[a, b]); dx = np.minimum(dx, n - dx); dy = np.minimum(dy, n - dy); d = np.hypot(dx, dy)
            d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    return d1 / s, d2 / s

# grain: 0.078 mm per pixel
n = 512
blast = 0.55 * noise(n, 1.1) + 0.6 * noise(n, 2.4) + 0.35 * noise(n, 6)
pits = np.clip(0.42 - cells(n, 60**2, 3)[0], 0, 1) * np.clip(noise(n, 9) + .4, 0, 2)     # small craters of the blasting beads
mx, my = slopes(blast * 0.8 - pits * 3.2, 0.55)
d1, d2 = cells(n, 46**2, 11)                                                               # leather-like pebbles, 0.87 mm apart, as on a moulded grip
peb = np.tanh((d2 - d1) * 3.4) * 1.5 + 0.22 * noise(n, 1.4) + 0.3 * noise(n, 5)
px, py = slopes(blur(peb, .7), 1.0)
save('grain.webp', pack(mx * .5 + .5, my * .5 + .5, px * .5 + .5, py * .5 + .5))

# marks: 0.156 mm per pixel
n = 1024; y, x = np.mgrid[0:n, 0:n].astype(np.float64)
prints = np.zeros((n, n))
for i in range(22):
    cx, cy, ang = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(0, 2 * np.pi); a, b = rng.uniform(46, 58), rng.uniform(62, 86)
    dx = (x - cx + n / 2) % n - n / 2; dy = (y - cy + n / 2) % n - n / 2; u = dx * np.cos(ang) + dy * np.sin(ang); v = -dx * np.sin(ang) + dy * np.cos(ang)
    wx, wy = noise(n, 22) * 5, noise(n, 22) * 5; u2, v2 = u + wx, v + wy
    lam = 3.3 if i % 3 else 3.7; whorl = np.hypot(u2, (v2 + 12) * (0.62 if i % 2 else 0.8)); arch = v2 * .9 + 22 * np.exp(-(u2 / 34)**2)
    t = 1 / (1 + np.exp((v2 - 16) / 9)); phase = whorl * t + (arch + 30) * (1 - t); ridge = np.clip(np.cos(2 * np.pi * phase / lam) * .5 + .5, 0, 1)**1.3
    r = np.hypot(u / a, v / b); m = np.clip((1 - r) * 3.2, 0, 1) * np.clip(noise(n, 12) * .45 + .72, 0, 1); drag = rng.uniform(.45, 1)
    prints = np.maximum(prints, m * (ridge * .75 + .2) * drag)
smear = np.clip(noise(n, 90, 14) * .5 + noise(n, 30, 6) * .35 - .25, 0, 1) * .5 + np.clip(noise(n, 26) * .6 + noise(n, 40, 5) * .5 - .55, 0, 1) * .5
smear *= np.clip(.62 + noise(n, 9, .9) * .22 + noise(n, 2.2) * .12, 0, 1.2)                 # wiped streaks and speckle, no clean blobs
grease = np.clip(np.maximum(prints * .95, smear), 0, 1); grease = blur(grease, .55)
def lines(count, lo, hi, width, lean):
    img = np.zeros((n, n))
    for _ in range(count):
        L = rng.uniform(lo, hi); a = rng.normal(0, lean) if rng.random() < .7 else rng.uniform(0, np.pi); k = int(L * 2); t = np.linspace(0, 1, k); bend = rng.normal(0, L * .03)
        px_ = rng.uniform(0, n) + np.cos(a) * L * t - np.sin(a) * bend * np.sin(np.pi * t); py_ = rng.uniform(0, n) + np.sin(a) * L * t + np.cos(a) * bend * np.sin(np.pi * t)
        s = np.sin(np.pi * t)**.5 * rng.uniform(.25, 1); ix, iy = np.floor(px_).astype(int), np.floor(py_).astype(int); fx, fy = px_ - ix, py_ - iy
        for ox, oy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)): np.maximum.at(img, ((iy + oy) % n, (ix + ox) % n), s * w)
    return blur(img, width) * (1 + width * 2)
scratch = np.clip(lines(420, 8, 60, .35, .5) + lines(60, 60, 260, .5, .35) * .9, 0, 1)
streak = noise(n, 150, .55) * .55 + noise(n, 60, 1.6) * .4 + noise(n, 260, 5) * .35; streak = unit(streak); tilt = -(np.roll(streak, -1, 0) - np.roll(streak, 1, 0)) / 2
save('marks.webp', pack(grease, scratch, np.clip(streak * .16 + .5, 0, 1), np.clip(-tilt * .3 + .5, 0, 1)))

# cloth: 0.047 mm per pixel, 24 threads across
n = 512; y, x = np.mgrid[0:n, 0:n].astype(np.float64); p = n / 24; jx, jy = noise(n, 3, 30) * .9, noise(n, 30, 3) * .9
fu, fv = ((x + jx) / p) % 1, ((y + jy) / p) % 1; iu, iv = np.floor((x + jx) / p).astype(int), np.floor((y + jy) / p).astype(int); over = ((iu + iv) % 2) == 0
warp = np.sqrt(np.clip(1 - (2 * fu - 1)**2, 0, 1)) * (.82 + .18 * np.sin(np.pi * fv)); weft = np.sqrt(np.clip(1 - (2 * fv - 1)**2, 0, 1)) * (.82 + .18 * np.sin(np.pi * fu))
twist = np.where(over, np.sin(2 * np.pi * ((y + (fu - .5) * p * 1.2) / (p / 4))), np.sin(2 * np.pi * ((x + (fv - .5) * p * 1.2) / (p / 4)))) * .1
hc = np.where(over, warp * 1.25, weft) + twist + noise(n, 1.0) * .1; cx_, cy_ = slopes(blur(hc, .8), 3.0)
d1, d2 = cells(n, 22**2, 23); e1, e2 = cells(n, 48**2, 29); hl = np.tanh((d2 - d1) * 4) * 1.6 + np.tanh((e2 - e1) * 3) * .45 + noise(n, 1.2) * .08; lx, ly = slopes(blur(hl, .8), 1.7)
save('cloth.webp', pack(cx_ * .5 + .5, cy_ * .5 + .5, lx * .5 + .5, ly * .5 + .5))
