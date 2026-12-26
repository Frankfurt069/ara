"""python -I pack.py <work dir> <out dir>   Drawn frames of blast.c -> blast.a.png, blast.b.png (4096 x 3072, 8 x 6 cells) and blast.c.png (1024 x 768).
Work dir holds ground1, air1, puff1, puff2 as made by run.sh. See ../sheets.js for what the channels mean."""
import sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd
W, OUT = sys.argv[1:3]; C, S, MOTION = 512, 128, .64; COLS, ROWS = 8, 6
cells = [('ground1', i, 0) for i in range(2, 28)] + [('air1', i, 0) for i in range(2, 14)] + [(p, 1, t) for p in ('puff1', 'puff2') for t in range(4)] + [('puff1', 2, 1), ('puff2', 2, 2)]
A, B, M = np.zeros((ROWS * C, COLS * C, 4), np.float32), np.zeros((ROWS * C, COLS * C, 4), np.float32), np.zeros((ROWS * S, COLS * S, 3), np.float32)
def size(a, n): # premultiplied planes, cubic up, area down
    m = a.shape[0]; k = n / m
    if k < 1: a = nd.gaussian_filter(a, (.42 / k, .42 / k, 0))
    x = (np.arange(n) + .5) / k - .5; g = np.meshgrid(x, x, indexing='ij'); return np.stack([nd.map_coordinates(a[..., c], g, order=3 if k > 1 else 1, mode='nearest') for c in range(a.shape[2])], -1)
def spread(v, w, r): # value under the cover, continued outwards, so that no dark rim appears
    out = v / np.maximum(w, 1e-4); have = np.clip(w * 12, 0, 1); far = nd.gaussian_filter(v, (r, r, 0)) / np.maximum(nd.gaussian_filter(w, (r, r, 0)), 1e-5); wide = nd.gaussian_filter(v, (r * 6, r * 6, 0)) / np.maximum(nd.gaussian_filter(w, (r * 6, r * 6, 0)), 1e-6); t = np.clip(nd.gaussian_filter(w, (r, r, 0)) * 60, 0, 1); return out * have + (far * t + wide * (1 - t)) * (1 - have)
for k, (d, f, t) in enumerate(cells):
    a = np.fromfile(f'{W}/{d}/f_{f:04d}_{t}.raw', np.float32); m = int(round((a.size / 11) ** .5)); a = a.reshape(m, m, 11).astype(np.float32); al = np.clip(a[..., 6:7], 0, 1); y, x = divmod(k, COLS)
    if d.startswith('puff'): # round the picture off, centre it on its weight and stretch the contrast of the cover
        cy, cx = [int(round(v)) for v in nd.center_of_mass(al[..., 0])]; a = np.roll(a, (m // 2 - cy, m // 2 - cx), (0, 1)); g = (np.arange(m) + .5) / m * 2 - 1; r = np.hypot(*np.meshgrid(g, g)); e = np.clip((.97 - r) / .22, 0, 1)[..., None]; a[..., 6:8] *= e * e * (3 - 2 * e); al = np.clip(a[..., 6:7], 0, 1)
    if a[..., 7].max() > .02 and not d.startswith('puff'): # fire: no drawn outlines, but torn by soot
        g = np.random.default_rng(900 + k // 26); u = np.zeros((m, m), np.float32); w0 = 0
        for o in (9, 19, 40): u += nd.zoom(g.random((o + 2, o + 2)).astype(np.float32), m / o, order=3)[:m, :m] / o ** .5; w0 += 1 / o ** .5
        u = u / w0; H = a[..., 7]; soft = nd.gaussian_filter(H, m / 90); a[..., 7] = np.clip(np.minimum(soft * 1.1, .35 * H + .75 * soft) * np.clip(1.75 - 1.5 * np.abs(u - .5) * 3.2 * min(1, .35 + k % 26 * .11), .25, 1.1), 0, 1)
    pre = np.concatenate([a[..., :6] * al, al, a[..., 7:8]], -1); b = size(pre, C); w = np.clip(b[..., 6:7], 0, 1); six = np.clip(spread(b[..., :6], w, 3), 0, 1); sl = np.s_[y * C:(y + 1) * C, x * C:(x + 1) * C]
    A[sl] = np.concatenate([six[..., :3], w], -1); B[sl] = np.concatenate([six[..., 3:], np.clip(b[..., 7:8], 0, 1) * (0 if d.startswith('puff') else 1)], -1)
    q = size(np.concatenate([a[..., 8:11] * al, al], -1), S); s = spread(q[..., :3], np.clip(q[..., 3:4], 0, 1), 1.5); s = nd.gaussian_filter(s, (1, 1, 0)); M[y * S:(y + 1) * S, x * S:(x + 1) * S] = np.concatenate([np.clip(128 / 255 + s[..., :2] / MOTION, 0, 1), np.clip(s[..., 2:3], 0, 1)], -1); print(d, f, t, 'cover', round(float(al.max()), 2), 'motion', round(float(np.abs(s[..., :2]).max()), 3), flush=True)
for n, v in (('a', A), ('b', B), ('c', M)): Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/blast.{n}.png', compress_level=2)
