"""Tiles of the inn kitchen, all computed: python3 -I tools/maps/gerbergasse/tiles.py <work folder>
textures/quarry    red-brown floor tiles, 20 cm, worn hollow, dark joints          textures/walltile  glazed cream wall tiles, 15 cm, crazed, some chipped
One picture = 1.2 m, seamless, 1024 px WebP: 850 px per metre."""
import sys, os
import numpy as np
from PIL import Image
work = sys.argv[1]; N = 2048; GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/maps/gerbergasse/textures'); rng = np.random.default_rng(8)
fy = np.fft.fftfreq(N)[:, None] * N; fx = np.fft.rfftfreq(N)[None] * N; R = np.hypot(fx, fy)
def field(freq, width=.6): b = np.exp(-((np.log(np.maximum(R, 1e-6) / freq)) / width) ** 2); b[0, 0] = 0; f = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((N, N))) * b, s=(N, N)); return f / f.std()
blur = lambda h, s: np.fft.irfft2(np.fft.rfft2(h) * np.exp(-2 * (np.pi * s / N) ** 2 * R ** 2), s=(N, N)); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def grid(n, joint, wob, chip, crown):  # distance to the edge of the tile in metres, number per tile
    y, x = np.mgrid[0:N, 0:N] / N * n; x = x + field(9) * wob; y = y + field(9) * wob; i, j = np.floor(x).astype(int) % n, np.floor(y).astype(int) % n; u, v = x % 1, y % 1; size = 1.2 / n
    r = .06; dx, dy = np.minimum(u, 1 - u), np.minimum(v, 1 - v); q = np.where((dx < r) & (dy < r), r - np.hypot(r - dx, r - dy), np.minimum(dx, dy)) * size - joint / 2; q = q - np.clip(field(34) - chip, 0, 9) * .0016
    k = lambda a, b: rng.uniform(a, b, (n, n))[j, i]; return q, k, u, v
def save(name, col, h, ao, rough, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / 2.4 * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N / 2.4 * k; n = np.dstack([-gx, gy, np.ones((N, N))]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    os.makedirs(f'{GAME}/{name}', exist_ok=True); os.makedirs(work, exist_ok=True)
    for f, a, qu in (('color', col, 86), ('normal', n * .5 + .5, 88), ('orm', np.dstack([ao, rough, ao * 0]), 80)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(f'{GAME}/{name}/{f}.webp', quality=qu, method=5)
    return np.hstack([col, n * .5 + .5])[:1024]
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]; C = lambda *c: np.array(c)
q, k, u, v = grid(6, .007, .003, 1.9, 0); on = st(0, .0022, q); tone = k(0, 1); worn = st(-.4, 1.4, field(3)); c = mix(C(.40, .185, .115), C(.52, .275, .17), tone) * k(.86, 1.1)[..., None]; c = c * (1 + .07 * field(60, .5) + .05 * field(200, .5) + .05 * field(14))[..., None]; c = mix(c, C(.50, .36, .27), .35 * worn * st(.0, .05, q)); c = c * (1 - .28 * (1 - st(.0, .012, q)))[..., None]
spot = st(1.7, 2.2, field(26)); c = mix(c, c * .55, spot * .7); c = mix(C(.23, .195, .155) * (1 + .18 * field(90))[..., None], c, on)
h = on * .0028 + blur(on, 9) * .0008 + k(-.0007, .0007) * on + (u - .5) * k(-.004, .004) * .3 * on + field(26) * .00012 + field(190, .4) * .00005 - spot * .0004; a = save('quarry', c, h, .55 + .45 * st(-.002, .006, q), np.where(on > .5, .62 - .17 * worn + .1 * spot, .95), 1)
q, k, u, v = grid(8, .003, .0012, 2.3, 0); on = st(0, .0016, q); chip = st(2.3, 2.5, field(30) + 1.1 * (1 - st(.001, .007, q)) - 2.2 * st(.006, .012, q) + .5 * (k(0, 1) > .8)); c = mix(C(.80, .755, .64), C(.86, .83, .74), k(0, 1)); craze = 1 - st(0, .09, np.abs(field(24, .35))) * 1; craze = craze * (k(0, 1) > .45); c = c * (1 - .10 * craze)[..., None] * (1 + .015 * field(6))[..., None]; grime = st(.6, 0, q / .02 + .25 * field(12)); c = mix(c, C(.52, .44, .32), .30 * grime); c = mix(c, C(.62, .47, .34), chip); c = mix(C(.34, .30, .24) * (1 + .12 * field(90))[..., None], c, on)
h = (on * .0016 + blur(on, 12) * .0009 + k(-.0004, .0004) * on + (v - .5) * k(-.002, .002) * .3 * on + field(8) * .00010) - chip * .0008 - craze * .00002; b = save('walltile', c, h, .6 + .4 * st(-.001, .004, q), np.where(on > .5, .16 + .1 * grime + .6 * chip, .92), 1)
Image.fromarray((np.clip(np.vstack([a, b]), 0, 1) * 255).astype(np.uint8)).resize((1600, 800)).save(f'{work}/tiles.jpg')
