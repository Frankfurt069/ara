"""Weather map and steam puffs of the far industry: python3 -I textures.py <polyhaven textures dir> <outDir>
weather.webp  R rust blotches (scan), G rust runs (drops smeared downwards), B fine wear (scan); 1024, tileable
puffs.webp    four cloud puffs marched through noise: R light from the right, G light from above, B light from the left, A density"""
import sys, numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; N = 1024; rng = np.random.default_rng(4)
def scan(name, f='color'): a = np.asarray(Image.open(f'{SRC}/{name}/{f}.jpg').convert('RGB').resize((N, N), Image.LANCZOS), float) / 255; return a
rank = lambda a: (np.argsort(np.argsort(a.ravel())) / a.size).reshape(a.shape)   # flat histogram: a threshold then means a share of the surface
def low(sigma): F = np.fft.rfft2(rng.normal(size=(N, N))); f = np.hypot(np.fft.fftfreq(N)[:, None] * N, np.fft.rfftfreq(N)[None] * N); o = np.fft.irfft2(F * np.exp(-(f / sigma) ** 2) * (f > 0), s=(N, N)); return o / o.std()
rust = scan('rusty_metal_02'); l = rust.mean(-1); r = (rust[..., 0] - rust[..., 2]); r = (r - r.mean()) / r.std(); print('rust mean', rust.mean((0, 1)), 'dark', np.percentile(rust.reshape(-1, 3), 15, 0), 'light', np.percentile(rust.reshape(-1, 3), 85, 0))
R = rank(r * 0.75 + low(9) * 0.8 + low(30) * 0.5)
g = np.zeros((N, N)); src = (rng.random((N, N)) > 0.9988) * rng.random((N, N)); src = np.maximum(src, np.roll(src, 1, 1) * 0.8); acc = np.zeros(N); decay = 0.985 + 0.011 * rng.random(N)
for k in range(3 * N):
    j = k % N; acc = np.maximum(acc * decay, src[j]); acc = acc * 0.985 + 0.0075 * (np.roll(acc, 1) + np.roll(acc, -1)); g[N - 1 - j] = np.maximum(g[N - 1 - j] * 0, acc)
G = np.clip(g / np.percentile(g, 99.3), 0, 1); G = G * (0.75 + 0.25 * rank(l + low(120) * 0.1))
c = scan('concrete_wall_008').mean(-1); B = rank(c - c.mean() + 0.02 * low(200))
# drop the image upside down: v grows upwards in the shader, runs start at the top
Image.fromarray((np.dstack([R, G, B]) * 255).astype('uint8')).save(f'{OUT}/weather.webp', quality=90)
S = 256; n = 96; v = np.zeros((2 * S, 2 * S, 4)); ax = (np.arange(n) + 0.5) / n * 2 - 1; X, Y, Z = np.meshgrid(ax, ax, ax, indexing='ij')
for q in range(4):
    F = np.fft.rfftn(rng.normal(size=(n, n, n))); f = np.sqrt((np.fft.fftfreq(n)[:, None, None] * n) ** 2 + (np.fft.fftfreq(n)[None, :, None] * n) ** 2 + (np.fft.rfftfreq(n)[None, None] * n) ** 2); o = np.fft.irfftn(F * np.where(f > 0.8, 1 / (f + 1e-6) ** 2.6, 0), s=(n, n, n)); o /= o.std(); o2 = np.fft.irfftn(np.fft.rfftn(rng.normal(size=(n, n, n))) * np.where(f > 4, 1 / (f + 1e-6) ** 2.2, 0), s=(n, n, n)); o2 = np.abs(o2 / o2.std())
    d = np.clip((0.66 - np.sqrt(X ** 2 + Y ** 2 + Z ** 2) + 0.17 * o - 0.06 * o2) * 6, 0, 1) * np.clip((0.97 - np.maximum(np.abs(X), np.abs(Y))) * 12, 0, 1); k = 7.0 / n * 2
    lit = lambda axis, rev: np.exp(-2.0 / n * 5.0 * (np.flip(np.cumsum(np.flip(d, axis), axis), axis) if rev else np.cumsum(d, axis)))
    T = np.exp(-k * np.cumsum(d, 2)); w = np.concatenate([1 - T[:, :, :1], T[:, :, :-1] - T[:, :, 1:]], 2); a = w.sum(2); ch = [(w * lit(0, True)).sum(2), (w * lit(1, True)).sum(2), (w * lit(0, False)).sum(2)]
    im = [Image.fromarray((np.clip(x / np.maximum(a, 1e-3) if i < 3 else x, 0, 1) * 255).astype('uint8').T[::-1]).resize((S, S), Image.BICUBIC) for i, x in enumerate([*ch, a])]; v[(q // 2) * S:(q // 2 + 1) * S, (q % 2) * S:(q % 2 + 1) * S] = np.dstack([np.asarray(i) for i in im])
Image.fromarray(v.astype('uint8'), 'RGBA').save(f'{OUT}/puffs.webp', quality=88, exact=True)
