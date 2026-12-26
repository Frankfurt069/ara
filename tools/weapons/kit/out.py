"""Writes the texture set in all sizes: tex/<set>/<4k|2k|1k>/{color,normal,orm}[.finish].webp"""
import os, time
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
LABEL = {4096: '4k', 2048: '2k', 1024: '1k'}
def srgb(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) * 0.25
def write(m, j, finish, res, on, R, ts, t0, normals=True):
    from scipy.ndimage import distance_transform_edt
    mask = np.zeros(res * res, bool); mask[on] = True; mask = mask.reshape(res, res); near = distance_transform_edt(~mask, return_distances=False, return_indices=True); src = np.zeros(res * res, 'i4'); src[on] = np.arange(len(on)); src = src.reshape(res, res)[near[0], near[1]]; print(f'borders filled, {time.time() - t0:.0f} s', flush=True)
    col = R['col'][src]; nrm = ts[src]; orm = np.stack([np.clip(R['ao'], 0, 1), np.clip(R['rough'], 0.06, 1), np.clip(R['metal'], 0, 1)], 1)[src]; tail = '' if finish == 'werk' else f'.{finish}'; base = f'{j["out"]}/tex/{j["set"]}'; size = res; jobs = []; total = [0]
    def save(a, f, q): a = (np.clip(a, 0, 1) * 255 + 0.5 + (_dither(a.shape[0]) if q == 88 else 0)).clip(0, 255).astype('u1'); os.makedirs(os.path.dirname(f), exist_ok=True); Image.fromarray(a).save(f + '.tmp', 'WEBP', quality=q, method=3, use_sharp_yuv=q >= 88); os.replace(f + '.tmp', f); total[0] += os.path.getsize(f)
    with ThreadPoolExecutor(4) as ex:
        while size >= 1024 or size == res:
            d = f'{base}/{LABEL.get(size, size)}'; ex_c, ex_n, ex_o = col, nrm, orm; L = np.linalg.norm(ex_n, axis=2, keepdims=True)
            jobs.append(ex.submit(lambda c=ex_c, d=d: save(srgb(c), f'{d}/color{tail}.webp', 88))); normals and jobs.append(ex.submit(lambda n=ex_n, L=L, d=d: save(n / L * 0.5 + 0.5, f'{d}/normal{tail}.webp', 92)))
            if size < 4096: jobs.append(ex.submit(lambda o=ex_o, d=d: save(o, f'{d}/orm{tail}.webp', 85)))
            if size // 2 < 1024: break
            col, nrm, orm = half(col), half(nrm), half(orm); l2 = np.clip(np.linalg.norm(nrm, axis=2), 0.7, 1); r2 = orm[..., 1] ** 2; k = np.clip((1 - l2) / l2, 0, 0.25); orm[..., 1] = np.sqrt(np.clip(np.sqrt(r2 * r2 + k * 0.5 * (l2 < 0.9995)), 0, 1))    # detail lost in the smaller normal map returns as roughness
            if size == 4096: jobs.append(ex.submit(lambda o=orm: save(o, f'{base}/4k/orm{tail}.webp', 85)))
            size //= 2
        for x in jobs: x.result()
    print(f'{finish}: {total[0] / 1e6:.1f} MB in {base}, {time.time() - t0:.0f} s')
def _dither(n): r = np.random.default_rng(n).random((256, 256, 1)) - 0.5; return np.tile(r, (n // 256 + 1, n // 256 + 1, 1))[:n, :n] * 0.8
