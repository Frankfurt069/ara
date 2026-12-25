"""Builds public/vista/air/{shade,clouds}.webp from one CC0 sky photo.  Usage: build.py <kloofendal_48d_partly_cloudy_puresky.hdr (4k)> <outDir>
shade.webp   512, tiles.  R cloud cover seen from below (the photo projected on a flat cloud deck), G and B noise for haze banks
clouds.webp  1024, atlas. Rows of 256 from the top: two ragged sheets (4:1), then two rows with two cumulus each (2:1). RGB brightness, A cover"""
import sys
import numpy as np
from scipy import ndimage
from PIL import Image


def read_hdr(path):
    b = open(path, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); d = b[i:j].split(); h, w = int(d[1]), int(d[3]); o = j + 1; out = np.empty((h, w, 4), np.uint8)
    for y in range(h):
        o += 4
        for c in range(4):
            row = bytearray()
            while len(row) < w:
                n = b[o]
                if n > 128: row += b[o + 1:o + 2] * (n - 128); o += 2
                else: row += b[o + 1:o + 1 + n]; o += 1 + n
            out[y, :, c] = np.frombuffer(bytes(row), np.uint8)
    return out[..., :3] * np.exp2(out[..., 3].astype(np.float32) - 136)[..., None]


def sample(a, x, y):  # bilinear, wraps in x
    h, w = a.shape[:2]; x = x % w; y = np.clip(y, 0, h - 1.001); x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx, fy = x - x0, y - y0; x1 = (x0 + 1) % w; x0 %= w
    if a.ndim == 3: fx, fy = fx[..., None], fy[..., None]
    return (a[y0, x0] * (1 - fx) + a[y0, x1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x1] * fx) * fy


smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def blur(a, s):  # periodic gaussian
    f = [np.fft.fftfreq(n) for n in a.shape]; g = np.exp(-2 * (np.pi * s) ** 2 * (f[0][:, None] ** 2 + f[1][None] ** 2)); return np.fft.ifft2(np.fft.fft2(a) * g).real


def fbm(n, slope, low, seed):  # periodic noise with a power spectrum, 0..1 by rank so the coverage is known
    r = np.random.default_rng(seed); f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]) * n; g = np.where(f < low, 0, np.maximum(f, 1e-6) ** -slope)
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * g).real; q = np.empty(n * n); q[np.argsort(a, axis=None)] = np.linspace(0, 1, n * n); return q.reshape(n, n)


def main(src, out):
    sky = read_hdr(src); H, W = sky.shape[:2]; k = W / 4096
    cover = 1 - (sky[..., 2] - sky[..., 0]) / (sky[..., 2] + 1e-6); lum = sky @ np.array([.2126, .7152, .0722], np.float32)
    # 1. cloud deck: the photo projected on a plane, whole clouds cut out and laid out again on a tile without seams
    n, m, reach = 512, 1024, 4.2; g = ((np.arange(m) + .5) / m * 2 - 1) * reach; x, z = np.meshgrid(g, g); az, zen = np.arctan2(z, x) / (2 * np.pi) + .5, np.arctan(np.hypot(x, z)) / np.pi
    flat = smooth(.46, .68, sample(cover, az * W, zen * H)); lab, _ = ndimage.label(flat > .08); clouds = []
    for i, (sy, sx) in enumerate(ndimage.find_objects(lab)):
        area = (lab[sy, sx] == i + 1).sum(); edge = sy.start == 0 or sx.start == 0 or sy.stop == m or sx.stop == m
        if area > 900 and not edge: clouds.append(np.pad(flat[sy, sx] * (lab[sy, sx] == i + 1), 3))
    clouds.sort(key=lambda c: -(c > .5).sum()); rng = np.random.default_rng(11); deck = np.zeros((n, n)); print(len(clouds), 'clouds', [c.shape for c in clouds])
    for tries in range(4000):
        if (deck > .5).mean() > .37: break
        big = (deck > .5).mean() < .25; c = clouds[int(rng.integers(3) if big else len(clouds) * rng.random() ** 1.6)]; size = (rng.uniform(170, 270) if big else rng.uniform(25, 90)) / max(c.shape)  # one tile is 6 km: a few big cloud fields, small ones between them
        c = np.pad(c, 2); c = ndimage.rotate(ndimage.zoom(ndimage.gaussian_filter(c, max(0, .45 / size - .45)), size, order=1), rng.uniform(0, 360), order=1).clip(0, 1)
        iy, ix = (np.arange(c.shape[0]) + rng.integers(n)) % n, (np.arange(c.shape[1]) + rng.integers(n)) % n; at = np.ix_(iy, ix)
        if max(c.shape) < n and (deck[at] * (c > .02)).sum() < 30: deck[at] = np.maximum(deck[at], c)
    deck = blur(deck, 2.4)  # about 25 m of half shade, as from clouds 1.5 km up
    shade = np.stack([deck, fbm(n, 1.75, 2, 5), fbm(n, 1.45, 5, 9)], -1); Image.fromarray((shade.clip(0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/shade.webp', lossless=True, quality=100, method=6)
    # 2. cut-outs, [x, y, width, height] in the 4096 photo -> cell of the atlas
    atlas = np.zeros((1024, 1024, 2)); cells = [((0, 0), (20, 70, 2000, 230)), ((0, 256), (2100, 60, 1500, 190)), ((0, 512), (660, 575, 520, 200)), ((512, 512), (1430, 590, 420, 210)), ((0, 768), (3090, 690, 610, 180)), ((512, 768), (1345, 735, 225, 85))]
    for (cx, cy), (sx, sy, sw, sh) in cells:
        w, h = (1024, 256) if cy < 512 else (512, 256); u, v = (np.arange(w) + .5) / w, (np.arange(h) + .5) / h; X, Y = np.meshgrid((sx + u * sw) * k, (sy + v * sh) * k)
        s = max(1, int(sw * k / w)); c = sum(sample(cover, X + i / s * sw * k / w, Y) for i in range(s)) / s; l = sum(sample(lum, X + i / s * sw * k / w, Y) for i in range(s)) / s
        soft = cy < 512; a = smooth(.42, .85 if soft else .66, c); e = .16 if soft else .07; win = lambda t, e: smooth(0, e, t) * smooth(0, e, 1 - t); a = a * win(u, e)[None] * win(v, .3 if soft else .1)[:, None]
        m = a > .3; lo, hi = np.percentile(l[m], [3, 97]); atlas[cy:cy + h, cx:cx + w] = np.stack([(.25 + .75 * (l - lo) / (hi - lo)).clip(.2, 1), a], -1)
    L, A = atlas[..., 0], atlas[..., 1]; L = np.where(A > .02, L, .7); rgba = np.stack([L, L, L, A], -1); Image.fromarray((rgba * 255 + .5).astype(np.uint8)).save(f'{out}/clouds.webp', quality=88, alpha_quality=95, method=6)


main(sys.argv[1], sys.argv[2])
